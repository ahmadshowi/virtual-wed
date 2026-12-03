import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import Character, { makeBlobTexture } from './Character'
import { keys, stick, consumeMouse } from '../../lib/input'
import { resolveCircle, raycastColliders } from '../../lib/collision'
import { playerState } from '../../lib/playerState'
import { photos3d as photos } from '../../data/photos'
import { spawn, weddingLayout, ceilingAt } from '../../data/museumLayout'
import { findSeat, stepSit, sitStart, sitEnd } from '../../lib/seats'
import { emoteById } from '../../lib/emotes'
import { interactables } from '../../lib/interactions'
import { stops, arriveStop, stopGuide } from '../../lib/guide'
import { WALK_SPEED, RUN_SPEED, ACCEL, TURN_SPEED, playLocomotion, turnTowards } from '../../lib/locomotion'
import { store, canControl, useStore } from '../../store'
import { getQuality } from '../../lib/quality'
import { exhibition, characterUrlFor } from '../../data/exhibition'
import ReadySignal from '../../museum/ReadySignal'

// ---- Parameter gerak (meter, detik)
const RADIUS = 0.34 // radius kapsul collision

// ---- Parameter kamera
const HEAD_HEIGHT = 1.55
const SHOULDER = 0.32 // offset ke kanan (over-the-shoulder)
const DIST_MIN = 1.4
const DIST_MAX = 5.0
const PITCH_MIN = -0.35
const PITCH_MAX = 1.05
const MOUSE_SPEED = 0.0024
const FOV_LANDSCAPE = 55
const FOV_PORTRAIT = 72 // layar HP tegak: perlebar pandangan agar ruangan tidak terasa sempit

// ---- Interaksi
const INTERACT_DIST = 2.8

// ---- Duduk
const HEAD_HEIGHT_SEATED = 1.1

const _v = new THREE.Vector3()
const _dir = new THREE.Vector3()
const _origin = new THREE.Vector3()
const _desired = new THREE.Vector3()
const _look = new THREE.Vector3()
const _cine = new THREE.Vector3()
const _menuLook = new THREE.Vector3()

/** Titik masuk disebar sedikit agar pemain yang datang bersamaan tidak bertumpuk */
function spawnPos(v) {
  return v.set(spawn.x + (Math.random() - 0.5) * 1.8, 0, spawn.z - Math.random() * 1.2)
}

function stopEmote(s) {
  s.emote = null
  playerState.emote = null
}

function resetToSpawn(s) {
  s.sit = null
  stopEmote(s)
  spawnPos(s.pos)
  s.vel.set(0, 0, 0)
  s.facing = s.yaw = spawn.yaw
  s.pitch = 0.28
}

/**
 * Pemain: gerak WASD relatif kamera, collision, animasi, kamera orang ketiga,
 * dan deteksi foto terdekat. Seluruhnya berjalan di useFrame
 * (tanpa setState per frame).
 */
export default function Player() {
  const root = useRef()
  const model = useRef()
  const animRef = useRef()
  const blob = useRef()
  const camera = useThree((s) => s.camera)
  const portrait = useThree((s) => s.size.height > s.size.width)
  const quality = getQuality(useStore((s) => s.settings.quality))
  const person = useStore((s) => s.settings.person)
  const characterUrl = characterUrlFor(person)
  const look = useStore((s) => s.settings.look)

  const blobTex = useMemo(() => makeBlobTexture(), [])
  useEffect(() => () => blobTex.dispose(), [blobTex])

  // State internal (tidak memicu render)
  const st = useRef({
    pos: spawnPos(new THREE.Vector3()),
    vel: new THREE.Vector3(),
    facing: spawn.yaw,
    yaw: spawn.yaw, // arah kamera
    pitch: 0.28,
    dist: 3.4,
    distCurrent: 3.4,
    proximityTimer: 0,
    roomTimer: 0,
    blend: 0, // 0 = kamera sinematik (menu), 1 = kamera mengikuti
    cineFrom: new THREE.Vector3(),
    cineLook: new THREE.Vector3(),
    wasPlaying: false,
    t: 0,
    /** null | { mode: 'in' | 'seated' | 'out', t, from, f0, seatPos, standPos, seatFacing } */
    sit: null,
    head: HEAD_HEIGHT,
    /** null | { id, t, def } — emote yang sedang diputar */
    emote: null,
    boothBlend: 0,
    menuCam: new THREE.Vector3(),
    menuInit: false,
    emoteReq: 0,
    coupleReq: store.get().couplePose,
    spawnReq: store.get().spawnRequest,
    focus: { pos: new THREE.Vector3(), look: new THREE.Vector3(), on: false },
    emoteSerial: 0,
  })

  // Data foto untuk deteksi jarak
  const anchors = useMemo(
    () =>
      photos.map((p) => ({
        id: p.id,
        // Foto besar bisa dinikmati dari lebih jauh
        reach: INTERACT_DIST + Math.max(0, Math.max(...p.size) - 1.6) * 0.6,
        x: p.position[0],
        z: p.position[2],
        nx: Math.sin(p.rotationY),
        nz: Math.cos(p.rotationY),
      })),
    [],
  )

  useEffect(() => {
    camera.fov = portrait ? FOV_PORTRAIT : FOV_LANDSCAPE
    camera.updateProjectionMatrix()
  }, [camera, portrait])

  // Hook debug (hanya mode dev): window.__player.set(x, z, yaw)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__player = {
      set(x, z, yaw) {
        st.current.pos.set(x, 0, z)
        if (yaw !== undefined) st.current.yaw = st.current.facing = yaw
      },
      get: () => ({ x: st.current.pos.x, z: st.current.pos.z, yaw: st.current.yaw, facing: st.current.facing, blend: st.current.blend }),
      look(yaw, pitch) {
        st.current.yaw = yaw
        if (pitch !== undefined) st.current.pitch = pitch
      },
    }
    return () => delete window.__player
  }, [])

  // Kamera kembali ke mode sinematik saat kembali ke menu
  useEffect(
    () =>
      store.subscribe(() => {
        const { phase } = store.get()
        if (phase === 'menu' && st.current.blend !== 0) {
          // Kembali ke menu = kembali ke pintu masuk
          st.current.blend = 0
          resetToSpawn(st.current)
        }
      }),
    [],
  )

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20) // cegah lompatan besar saat tab lag
    const s = st.current
    s.t += dt
    const { phase } = store.get()
    const playing = phase === 'playing'
    const control = canControl()
    const settings = store.get().settings

    // ------------------------------------------------ kamera: input mouse
    const m = consumeMouse()
    if (control) {
      const sens = MOUSE_SPEED * settings.sensitivity
      s.yaw -= m.dx * sens
      s.pitch += m.dy * sens * (settings.invertY ? -1 : 1)
      s.pitch = THREE.MathUtils.clamp(s.pitch, PITCH_MIN, PITCH_MAX)
      s.dist = THREE.MathUtils.clamp(s.dist + m.wheel * 0.35, DIST_MIN, DIST_MAX)
    }

    // Arah kamera di bidang XZ
    const fx = -Math.sin(s.yaw)
    const fz = -Math.cos(s.yaw)
    const rx = Math.cos(s.yaw)
    const rz = -Math.sin(s.yaw)

    // ------------------------------------------------ gerak karakter
    let ix = 0
    let iz = 0
    // Joystick didorong sampai tepi = berlari
    const stickLen = Math.hypot(stick.x, stick.y)
    if (control) {
      const f = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0) + stick.y
      const r = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x
      ix = fx * f + rx * r
      iz = fz * f + rz * r
      const len = Math.hypot(ix, iz)
      if (len > 0.05) {
        ix /= len
        iz /= len
      } else {
        ix = iz = 0
      }
    }
    let moving = ix !== 0 || iz !== 0

    // ------------------------------------------------ mode dipandu
    if (store.get().spawnRequest !== s.spawnReq) {
      s.spawnReq = store.get().spawnRequest
      resetToSpawn(s)
    }
    const guide = playing ? store.get().guide : null
    const stop = guide ? stops[guide.i] : null
    let guidedRun = false
    if (stop && control) {
      if (moving) stopGuide() // menyentuh kontrol = ambil alih
      else if (!guide.arrived) {
        const dx = stop.x - s.pos.x
        const dz = stop.z - s.pos.z
        const d = Math.hypot(dx, dz)
        if (d < 0.15) arriveStop()
        else {
          ix = dx / d
          iz = dz / d
          moving = true
          guidedRun = d > 7
          s.yaw = turnTowards(s.yaw, 0, 3, dt)
          s.pitch += (0.2 - s.pitch) * (1 - Math.exp(-3 * dt))
        }
      }
    }

    // ------------------------------------------------ duduk di bangku
    const wantSeat = playing && store.get().seated
    if (wantSeat && !s.sit) {
      const seat = findSeat(s.pos)
      if (seat) {
        s.sit = sitStart(s, seat)
        stopEmote(s)
      } else store.set({ seated: false })
    } else if (s.sit && s.sit.mode !== 'out' && (!wantSeat || moving)) {
      // Bergerak saat duduk = berdiri
      if (wantSeat) store.set({ seated: false })
      s.sit = sitEnd(s)
    }
    // Transisi duduk/berdiri: geser halus ke titik duduk/berdiri, tanpa collision
    if (s.sit) {
      s.vel.set(0, 0, 0)
      stepSit(s, dt)
    }
    playerState.seat = s.sit && s.sit.mode !== 'out' ? s.sit : null

    // ------------------------------------------------ emote (gerakan ekspresi)
    const req = store.get().emoteRequest
    if (req && req.n !== s.emoteReq) {
      s.emoteReq = req.n
      const def = emoteById[req.id]
      if (s.emote?.id === req.id) stopEmote(s) // pilih lagi = berhenti
      else if (playing && def && !s.sit) {
        s.emote = { id: req.id, t: 0, def }
        playerState.emote = { name: req.id, id: ++s.emoteSerial }
      }
    }
    if (s.emote) {
      const e = s.emote
      e.t += dt
      const over = e.def.duration > 0 && e.t > e.def.duration
      if (moving || !playing || over) stopEmote(s)
    }

    // ------------------------------------------------ foto bareng mempelai
    const pose = store.get().couplePose
    if (pose !== s.coupleReq) {
      s.coupleReq = pose
      // Di samping, bukan di tengah, supaya tidak menutupi mempelai
      s.pos.set((s.pos.x < 0 ? -1 : 1) * (1 + Math.random() * 0.2), 0, weddingLayout.photoSpot.z)
      s.vel.set(0, 0, 0)
      s.facing = Math.PI // menghadap tamu (+Z)
    }

    const running = moving && (guidedRun || keys.run || stickLen > 0.92)
    const targetSpeed = moving && !s.sit ? (running ? RUN_SPEED : WALK_SPEED) : 0
    const k = 1 - Math.exp(-ACCEL * dt)
    if (!s.sit) {
      s.vel.x += (ix * targetSpeed - s.vel.x) * k
      s.vel.z += (iz * targetSpeed - s.vel.z) * k
    }
    const speed = Math.hypot(s.vel.x, s.vel.z)

    // Integrasi dengan sub-step agar tidak menembus dinding tipis saat berlari
    const steps = s.sit ? 0 : Math.ceil((speed * dt) / 0.1) || 1
    for (let i = 0; i < steps; i++) {
      s.pos.x += (s.vel.x * dt) / steps
      s.pos.z += (s.vel.z * dt) / steps
      resolveCircle(s.pos, RADIUS)
    }
    // Rotasi karakter halus menuju arah gerak (model menghadap -Z pada rotasi 0)
    if (speed > 0.15) s.facing = turnTowards(s.facing, Math.atan2(-s.vel.x, -s.vel.z), TURN_SPEED, dt)

    root.current.position.copy(s.pos)
    model.current.rotation.y = s.facing
    if (blob.current) blob.current.position.set(s.pos.x, 0.006, s.pos.z)

    // Animasi berdasarkan kecepatan aktual
    const anim = animRef.current
    if (anim) {
      if (s.sit && s.sit.mode !== 'out') anim.play('Sit', 1)
      else if (s.emote) anim.play(s.emote.id, 1)
      else playLocomotion(anim, speed)
    }

    playerState.position.copy(s.pos)
    playerState.speed = speed
    playerState.facing = s.facing
    playerState.viewDir.set(fx, 0, fz)

    // ------------------------------------------------ kamera orang ketiga
    // Saat duduk kamera ikut turun mengikuti tinggi kepala
    const headTarget = s.sit && s.sit.mode !== 'out' ? HEAD_HEIGHT_SEATED : HEAD_HEIGHT
    s.head += (headTarget - s.head) * (1 - Math.exp(-5 * dt))
    _origin.set(s.pos.x, s.head, s.pos.z)
    const cp = Math.cos(s.pitch)
    _desired.set(
      _origin.x - fx * s.dist * cp + rx * SHOULDER,
      _origin.y + Math.sin(s.pitch) * s.dist,
      _origin.z - fz * s.dist * cp + rz * SHOULDER,
    )
    // Collision kamera: raycast dari kepala ke posisi kamera yang diinginkan
    _dir.subVectors(_desired, _origin)
    const want = _dir.length()
    _dir.divideScalar(want)
    let allowed = raycastColliders(_origin, _dir, want)
    // Plafon & lantai
    const ceiling = Math.min(ceilingAt(_origin.z), ceilingAt(_desired.z))
    if (_dir.y > 1e-4) allowed = Math.min(allowed, (ceiling - 0.25 - _origin.y) / _dir.y)
    if (_dir.y < -1e-4) allowed = Math.min(allowed, (0.25 - _origin.y) / _dir.y)
    allowed = Math.max(0.3, allowed)
    // Mendekat seketika (hindari tembus dinding), menjauh perlahan (halus)
    if (allowed < s.distCurrent) s.distCurrent = allowed
    else s.distCurrent += (allowed - s.distCurrent) * (1 - Math.exp(-4 * dt))
    _v.copy(_origin).addScaledVector(_dir, s.distCurrent)
    _look.set(s.pos.x + rx * SHOULDER * 0.6, s.head - 0.05, s.pos.z + rz * SHOULDER * 0.6)

    // Sembunyikan karakter bila kamera terlalu dekat (mis. terjepit di sudut)
    model.current.visible = s.distCurrent > 0.55

    if (!playing) {
      // Kamera menu: membingkai karakter dari depan dengan gerakan "handheld" yang sangat pelan.
      //  - layar lebar: tiket di kiri → karakter di sisi kanan layar
      //  - HP tegak: tiket di bawah → karakter (berdua: keduanya) di tengah bagian atas layar
      s.menuT = phase === 'menu' ? (s.menuT ?? 0) + dt : 0
      const sway = Math.min(1, s.menuT / 2.5)
      const drift = Math.sin(s.menuT * 0.21) * 0.12 * sway
      const bob = Math.sin(s.menuT * 0.17) * 0.04 * sway
      if (portrait) {
        const midX = s.pos.x
        _cine.set(midX + drift * 0.5, 1.5 + bob, s.pos.z - 3.9)
        _menuLook.set(midX, -0.35, s.pos.z)
      } else {
        // (kamera menghadap +Z, jadi sisi kanan layar = arah -X)
        _cine.set(s.pos.x + 0.45 + drift, 1.45 + bob, s.pos.z - 4.4)
        _menuLook.set(s.pos.x + 1.7, 1.2, s.pos.z)
      }
      // Bergerak halus ke pose menu (dari akhir intro, dari dalam museum, atau saat HP diputar)
      if (!s.menuInit) {
        s.menuCam.copy(camera.position)
        s.menuInit = true
      }
      const k = 1 - Math.exp(-3 * dt)
      s.menuCam.lerp(_cine, k)
      s.cineLook.lerp(_menuLook, k)
      camera.position.copy(s.menuCam)
      camera.lookAt(s.cineLook)
      s.cineFrom.copy(s.menuCam)
      s.blend = 0
    } else {
      s.menuInit = false
      // Transisi halus dari kamera menu hanya bila jalurnya tidak menembus dinding
      if (s.blend === 0 && (Math.abs(s.pos.x) > 5.5 || s.cineFrom.distanceTo(_v) > 14)) s.blend = 1
      if (s.blend < 1) {
        s.blend = Math.min(1, s.blend + dt / 1.4)
        const e = s.blend * s.blend * (3 - 2 * s.blend)
        camera.position.lerpVectors(s.cineFrom, _v, e)
        _desired.lerpVectors(s.cineLook, _look, e)
        camera.lookAt(_desired)
      } else {
        // Kamera fokus: photo booth (depan karakter) atau panel lorong saat dipandu
        const { booth } = store.get()
        const panel = guide?.arrived && stop.focus
        const focusing = booth || !!panel
        s.boothBlend += ((focusing ? 1 : 0) - s.boothBlend) * (1 - Math.exp(-(panel ? 2.6 : 4) * dt))
        if (panel) {
          s.focus.pos.fromArray(panel.pos)
          s.focus.look.fromArray(panel.look)
        } else if (booth) {
          const withCouple = Math.abs(s.pos.z - weddingLayout.photoSpot.z) < 0.05 && Math.abs(s.facing - Math.PI) < 0.05
          s.focus.look.set(withCouple ? s.pos.x / 2 : s.pos.x, 0.95, s.pos.z)
          _dir.set(-Math.sin(s.facing), 0.2, -Math.cos(s.facing)).normalize()
          const want = withCouple ? 3.2 : 2.5
          s.focus.pos.copy(s.focus.look).addScaledVector(_dir, Math.max(0.8, raycastColliders(s.focus.look, _dir, want)))
        }
        if (s.boothBlend > 0.001) {
          model.current.visible = !panel && model.current.visible
          camera.position.lerpVectors(_v, s.focus.pos, s.boothBlend)
          _desired.lerpVectors(_look, s.focus.look, s.boothBlend)
          camera.lookAt(_desired)
        } else {
          camera.position.copy(_v)
          camera.lookAt(_look)
        }
      }
    }

    // ------------------------------------------------ deteksi foto terdekat
    s.proximityTimer -= dt
    if (s.proximityTimer <= 0) {
      s.proximityTimer = 0.12
      let best = null
      let bestD = Infinity
      if (playing) {
        for (const a of anchors) {
          const dx = s.pos.x - a.x
          const dz = s.pos.z - a.z
          const d = Math.hypot(dx, dz)
          if (d > a.reach || d > bestD) continue
          // Harus berdiri di depan foto…
          const front = (dx * a.nx + dz * a.nz) / (d || 1)
          if (front < 0.35) continue
          // …dan kamera kurang lebih menghadap foto
          const facing = -(fx * a.nx + fz * a.nz)
          if (facing < 0.1) continue
          best = a.id
          bestD = d
        }
      }
      if (store.get().nearbyPhotoId !== best) store.set({ nearbyPhotoId: best })

      const seatKey = playing && !s.sit ? (findSeat(s.pos)?.key ?? null) : null
      if (store.get().nearbySeat !== seatKey) store.set({ nearbySeat: seatKey })

      // Objek tantangan terdekat (amplop, kios kuis, papan puzzle, peti)
      let thing = null
      let thingD = Infinity
      if (playing && !s.sit) {
        for (const it of interactables) {
          const d = Math.hypot(s.pos.x - it.x, s.pos.z - it.z)
          if (d < it.reach && d < thingD) {
            thing = it.id
            thingD = d
          }
        }
      }
      if (store.get().nearbyThing !== thing) store.set({ nearbyThing: thing })
    }

    // Nama ruangan untuk HUD
    s.roomTimer -= dt
    if (s.roomTimer <= 0) {
      s.roomTimer = 0.4
      const R = exhibition.rooms
      const roomKey = s.pos.z > 12 ? 'lorong' : s.pos.x < -6 ? 'west' : s.pos.x > 6 ? 'east' : 'hall'
      if (store.get().roomKey !== roomKey) store.set({ room: R[roomKey], roomKey })
    }
  })

  return (
    <>
      <group ref={root}>
        <group ref={model}>
          <Suspense fallback={null}>
            <Character key={characterUrl} url={characterUrl} look={look} ref={animRef} />
            <ReadySignal />
          </Suspense>
        </group>
      </group>
      {!quality.shadows && (
        <mesh ref={blob} rotation-x={-Math.PI / 2} renderOrder={1}>
          <planeGeometry args={[1.1, 1.1]} />
          <meshBasicMaterial map={blobTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </>
  )
}
