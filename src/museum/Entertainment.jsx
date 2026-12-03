import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Clone, Text, useGLTF } from '@react-three/drei'
import Character from '../components/character/Character'
import { FONT_DISPLAY, FONT_BODY } from '../components/gallery/galleryShared'
import { entertainment as E } from '../data/museumLayout'
import { characters, exhibition } from '../data/exhibition'
import { playerState } from '../lib/playerState'
import { watchWishes } from '../lib/guests'

/**
 * Setelah lorong:
 *   kanan (+X) — meja penerima tamu (buku tamu, kotak tanda kasih) + papan ucapan bergulir
 *   kiri  (-X) — panggung band: penyanyi, gitaris, pemain keyboard, drummer
 */
export default function Entertainment() {
  return (
    <>
      <GuestDesk />
      <WishBoard />
      <BandStage />
      {E.signs.map((sg) => (
        <RoomSign key={sg.id} sign={sg} />
      ))}
    </>
  )
}

// Penampilan: [kulit, rambut, atasan, bawahan, kacamata(1 = lepas), tutup kepala] (lihat data/looks.js)
const LOOKS = {
  usherF: [1, 0, 4, 2, 0, 1],
  usherM: [2, 1, 4, 7, 1, 1],
  singer: [2, 0, 7, 7, 0, 1],
  guitar: [3, 1, 6, 7, 1, 0],
  keys: [1, 2, 2, 4, 0, 0],
  drums: [4, 1, 7, 7, 1, 0],
}
const BPM = 96
const BEAT = (BPM / 60) * Math.PI * 2
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _v = new THREE.Vector3()
const _yaw = new THREE.Euler()

/** Putar tulang sedikit di atas animasi yang sedang jalan (dipanggil sesudah mixer) */
function nudge(bone, x, y, z) {
  if (!bone) return
  const d = bone.userData
  // Tulang yang tidak diatur animasi (mis. kepala saat duduk) masih memegang nilai frame lalu:
  // kembalikan ke pose dasar dulu supaya putaran tidak menumpuk
  if (d.nudged && bone.quaternion.equals(d.nudged)) bone.quaternion.copy(d.base)
  else (d.base ??= new THREE.Quaternion()).copy(bone.quaternion)
  bone.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z)))
  ;(d.nudged ??= new THREE.Quaternion()).copy(bone.quaternion)
}

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _d = new THREE.Vector3()
const _t = new THREE.Vector3()
const _qd = new THREE.Quaternion()
const _qw = new THREE.Quaternion()
const _qp = new THREE.Quaternion()
const _qf = new THREE.Quaternion()

/** Putar `bone` agar arahnya ke `child` menunjuk `dir` (dunia, ternormalisasi) — tak bergantung sumbu tulang */
function aim(bone, child, dir) {
  bone.getWorldPosition(_a)
  child.getWorldPosition(_b)
  _d.subVectors(_b, _a).normalize()
  _qd.setFromUnitVectors(_d, dir)
  bone.getWorldQuaternion(_qw).premultiply(_qd)
  bone.parent.getWorldQuaternion(_qp).invert()
  bone.quaternion.copy(_qp.multiply(_qw))
  bone.updateMatrixWorld(true)
}

/** Atur lengan atas & bawah ke arah tertentu, ditulis di bingkai orang (grup induk `wrap`) */
function arm(wrap, upper, fore, hand, up, low) {
  if (!upper || !fore || !hand) return
  wrap.parent.getWorldQuaternion(_qf)
  aim(upper, fore, _t.set(...up).normalize().applyQuaternion(_qf))
  aim(fore, hand, _t.set(...low).normalize().applyQuaternion(_qf))
}

/**
 * Orang yang diam di tempat. `act` menambahkan gerak kecil per peran di atas animasi dasar.
 * Model menghadap -Z pada rotasi 0 → diputar agar menghadap +Z lokal grup ini.
 */
function Person({ kind, look, position, turn = 0, sit = false, act, children }) {
  const wrap = useRef()
  const anim = useRef()
  const bones = useRef(null)
  useEffect(() => {
    if (sit) anim.current?.play('Sit', 1)
  }, [sit])
  useFrame(({ clock }) => {
    if (!act || !wrap.current) return
    if (!bones.current) {
      const b = {}
      wrap.current.traverse((o) => o.isBone && (b[o.name] = o))
      if (!b.Head) return
      bones.current = b
    }
    act(bones.current, clock.elapsedTime, wrap.current)
  })
  return (
    <group position={position} rotation-y={turn}>
      <group ref={wrap} rotation-y={Math.PI}>
        <Character ref={anim} url={characters[kind].url} look={look} />
      </group>
      {children}
    </group>
  )
}

/** Kepala menoleh ke tamu yang mendekat (dibatasi, lembut) */
function lookAtPlayer(state) {
  return (b, t, wrap) => {
    wrap.getWorldPosition(_v)
    const dx = playerState.position.x - _v.x
    const dz = playerState.position.z - _v.z
    const near = dx * dx + dz * dz < 36
    // sudut pemain relatif arah hadap orang ini (bidang XZ)
    const yaw = _yaw.setFromQuaternion(wrap.getWorldQuaternion(_q), 'YXZ').y
    let want = near ? Math.atan2(-dx, -dz) - yaw : 0
    want = Math.atan2(Math.sin(want), Math.cos(want))
    want = Math.max(-0.7, Math.min(0.7, want))
    state.yaw += (want - state.yaw) * 0.06
    nudge(b.Neck, 0, state.yaw * 0.4, 0)
    nudge(b.Head, Math.sin(t * 0.7) * 0.02, state.yaw * 0.6, 0)
  }
}

/* ------------------------------------------------------------------ */
/* Meja penerima tamu                                                  */
/* ------------------------------------------------------------------ */

const VASE = '/models/props/ceramic_vase_01.glb'

/** Rok meja berlipit (hanya sisi depan yang terlihat tamu) */
function pleatGeometry(w, h, pleats = 34) {
  const g = new THREE.PlaneGeometry(w, h, pleats * 6, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(Math.sin((p.getX(i) / w) * Math.PI * pleats)) * 0.018)
  g.computeVertexNormals()
  return g
}

function GuestDesk() {
  const d = E.desk
  const vase = useGLTF(VASE)
  const mats = useMemo(
    () => ({
      cloth: new THREE.MeshStandardMaterial({ color: '#efe7da', roughness: 0.95, side: THREE.DoubleSide }),
      top: new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.25 }),
      brass: new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 0.85, roughness: 0.32 }),
      wood: new THREE.MeshStandardMaterial({ color: '#5a3d27', roughness: 0.55 }),
      cover: new THREE.MeshStandardMaterial({ color: '#3d4030', roughness: 0.7 }),
      page: new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.9 }),
    }),
    [],
  )
  const pleats = useMemo(() => pleatGeometry(d.w, d.h - 0.06), [d])
  useEffect(() => () => [...Object.values(mats), pleats].forEach((x) => x.dispose()), [mats, pleats])
  const heads = useMemo(() => [{ yaw: 0 }, { yaw: 0 }], [])
  const acts = useMemo(() => heads.map(lookAtPlayer), [heads])

  // model meja menghadap +Z lokal → diputar menghadap -X (ke karpet)
  return (
    <group position={[d.x, 0, d.z]} rotation-y={-Math.PI / 2}>
      {/* badan meja + rok berlipit */}
      <mesh position={[0, (d.h - 0.06) / 2, 0]} material={mats.cloth}>
        <boxGeometry args={[d.w - 0.02, d.h - 0.06, d.d - 0.04]} />
      </mesh>
      <mesh geometry={pleats} position={[0, (d.h - 0.06) / 2, d.d / 2 - 0.01]} material={mats.cloth} />
      <mesh position={[0, d.h - 0.025, 0]} material={mats.top} castShadow receiveShadow>
        <boxGeometry args={[d.w + 0.06, 0.05, d.d + 0.06]} />
      </mesh>
      <mesh position={[0, d.h - 0.1, d.d / 2 + 0.012]} material={mats.brass}>
        <boxGeometry args={[d.w, 0.025, 0.01]} />
      </mesh>
      <Text font={FONT_DISPLAY} fontSize={0.13} letterSpacing={0.06} color="#8a6a3a" position={[0, 0.58, d.d / 2 + 0.035]} anchorX="center" anchorY="middle">
        BUKU TAMU
      </Text>
      <Text font={FONT_BODY} fontSize={0.045} letterSpacing={0.12} color="#8a7a5f" position={[0, 0.44, d.d / 2 + 0.035]} anchorX="center" anchorY="middle">
        {exhibition.people.map((p) => p.name.toUpperCase()).join('  ·  ')}
      </Text>

      {/* buku tamu terbuka + pena */}
      <group position={[0.3, d.h, 0.1]} rotation-y={0.12}>
        <mesh position={[0, 0.006, 0]} material={mats.cover}>
          <boxGeometry args={[0.6, 0.012, 0.4]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.145, 0.022, 0]} rotation-z={-s * 0.05} material={mats.page}>
            <boxGeometry args={[0.28, 0.02, 0.37]} />
          </mesh>
        ))}
        <mesh position={[0.2, 0.04, 0.05]} rotation={[Math.PI / 2, 0, 0.7]} material={mats.brass}>
          <cylinderGeometry args={[0.006, 0.006, 0.16, 8]} />
        </mesh>
        <BookPages />
      </group>

      {/* kotak tanda kasih */}
      <group position={[-0.72, d.h, -0.02]}>
        <mesh position={[0, 0.15, 0]} material={mats.wood} castShadow>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
        </mesh>
        <mesh position={[0, 0.302, 0]} material={mats.brass}>
          <boxGeometry args={[0.34, 0.008, 0.34]} />
        </mesh>
        <mesh position={[0, 0.308, 0]}>
          <boxGeometry args={[0.16, 0.006, 0.02]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        <Text font={FONT_BODY} fontSize={0.032} letterSpacing={0.08} color="#d8b77a" position={[0, 0.15, 0.162]} anchorX="center" anchorY="middle">
          TANDA KASIH
        </Text>
      </group>

      {/* vas bunga */}
      <Clone object={vase.scene} position={[-0.22, d.h, -0.16]} scale={0.75} />

      {/* penerima tamu */}
      <Person kind="female" look={LOOKS.usherF} position={[-0.55, 0, -0.72]} act={acts[0]} />
      <Person kind="male" look={LOOKS.usherM} position={[0.6, 0, -0.72]} act={acts[1]} />
    </group>
  )
}
useGLTF.preload(VASE)

/** Isi buku tamu di meja: daftar nama di kiri, ucapan terbaru di kanan (terbaca saat tamu berdiri di depan meja) */
function BookPages() {
  const [list, setList] = useState([])
  useEffect(() => watchWishes(setList), [])
  const latest = list[0]
  const ink = '#3a3226'
  // teks rebah di halaman, bagian atas tulisan menjauhi tamu
  return (
    <group position-y={0.034} rotation-x={-Math.PI / 2}>
      <Text font={FONT_DISPLAY} fontSize={0.026} color={ink} position={[-0.145, 0.15, 0]} anchorX="center" anchorY="top">
        Buku Tamu
      </Text>
      <Text font={FONT_BODY} fontSize={0.0145} lineHeight={1.7} maxWidth={0.22} color={ink} position={[-0.25, 0.1, 0]} anchorX="left" anchorY="top">
        {list.length ? list.slice(0, 7).map((w, i) => `${i + 1}. ${clip(w.name, 26)}`).join('\n') : 'Belum ada tamu yang menulis.'}
      </Text>
      {latest && (
        <>
          <Text font={FONT_DISPLAY} fontSize={0.0165} lineHeight={1.45} maxWidth={0.22} color={ink} position={[0.035, 0.15, 0]} anchorX="left" anchorY="top">
            {`“${clip(latest.message.replace(/\s+/g, ' '), 150)}”`}
          </Text>
          <Text font={FONT_BODY} fontSize={0.0135} color="#8a6a3a" position={[0.255, -0.15, 0]} anchorX="right" anchorY="bottom">
            {`— ${clip(latest.name, 28)}`}
          </Text>
        </>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Papan ucapan: 5 ucapan terbaru, bergulir bila lebih                 */
/* ------------------------------------------------------------------ */

const VISIBLE = 5
const SLOTS = VISIBLE + 1
const SLOT = 0.3
const HOLD = 4.5 // detik diam sebelum bergeser
const MOVE = 0.9
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

function WishBoard() {
  const b = E.board
  const [list, setList] = useState([])
  useEffect(() => watchWishes(setList), [])
  const wishes = list.slice(0, 15)
  const n = wishes.length
  const scroll = n > VISIBLE
  const [head, setHead] = useState(0)
  const headRef = useRef(0)
  const timer = useRef(0)
  const slots = useRef([])
  const top = b.h / 2 - 0.46
  const bottom = top - (VISIBLE - 1) * SLOT

  useFrame((_, dt) => {
    let off = 0
    if (scroll) {
      timer.current += Math.min(dt, 0.1)
      if (timer.current > HOLD) {
        const k = Math.min(1, (timer.current - HOLD) / MOVE)
        off = SLOT * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)
        if (k >= 1) {
          timer.current = 0
          off = 0
          headRef.current++
          setHead(headRef.current)
        }
      }
    }
    slots.current.forEach((g, s) => {
      if (!g) return
      const p = scroll ? (((s - headRef.current) % SLOTS) + SLOTS) % SLOTS : s
      const y = top - p * SLOT + off
      g.position.y = y
      const o = !scroll && s >= n ? 0 : (1 - THREE.MathUtils.smoothstep(y, top + 0.01, top + SLOT)) * THREE.MathUtils.smoothstep(y, bottom - SLOT, bottom - 0.01)
      g.visible = o > 0.01
      g.children.forEach((t) => (t.fillOpacity = o))
    })
  })

  const content = (s) => {
    if (!n) return null
    const p = scroll ? (((s - head) % SLOTS) + SLOTS) % SLOTS : s
    return scroll ? wishes[(head + p) % n] : wishes[s]
  }

  return (
    <group position={[b.x, b.y, b.z]} rotation-y={-Math.PI / 2}>
      <mesh position-z={-0.03}>
        <boxGeometry args={[b.w + 0.1, b.h + 0.1, 0.04]} />
        <meshStandardMaterial color="#b08d57" metalness={0.85} roughness={0.35} />
      </mesh>
      <mesh position-z={-0.005}>
        <planeGeometry args={[b.w, b.h]} />
        <meshStandardMaterial color="#1f1d1a" roughness={0.9} emissive="#1f1d1a" emissiveIntensity={0.4} />
      </mesh>
      <Text font={FONT_DISPLAY} fontSize={0.15} color="#e3c891" position={[0, b.h / 2 - 0.2, 0.01]} anchorX="center" anchorY="middle">
        Ucapan &amp; doa
      </Text>
      <mesh position={[0, b.h / 2 - 0.34, 0.006]}>
        <planeGeometry args={[0.5, 0.006]} />
        <meshBasicMaterial color="#b08d57" toneMapped={false} />
      </mesh>
      {n === 0 && (
        <Text font={FONT_BODY} fontSize={0.08} maxWidth={b.w - 0.5} lineHeight={1.4} textAlign="center" color="#d9d1c3" position={[0, -0.05, 0.01]} anchorX="center" anchorY="middle">
          Belum ada ucapan.{'\n'}Jadilah yang pertama menulis di buku tamu.
        </Text>
      )}
      {n > 0 &&
        Array.from({ length: SLOTS }, (_, s) => {
          const w = content(s)
          return (
            <group key={s} ref={(g) => (slots.current[s] = g)} position-z={0.01}>
              <Text font={FONT_BODY} fontSize={0.072} maxWidth={b.w - 0.36} lineHeight={1.3} color="#f3ece0" position={[-(b.w - 0.36) / 2, 0, 0]} anchorX="left" anchorY="top">
                {w ? `“${clip(w.message.replace(/\s+/g, ' '), 92)}”` : ' '}
              </Text>
              <Text font={FONT_BODY} fontSize={0.05} letterSpacing={0.04} color="#d0ad6c" position={[-(b.w - 0.36) / 2, -0.205, 0]} anchorX="left" anchorY="top">
                {w ? `— ${w.name}` : ' '}
              </Text>
            </group>
          )
        })}
      <Text font={FONT_BODY} fontSize={0.045} letterSpacing={0.1} color="#8f8676" position={[0, -b.h / 2 + 0.1, 0.01]} anchorX="center" anchorY="middle">
        TULIS UCAPANMU DI MEJA PENERIMA TAMU
      </Text>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Panggung band                                                       */
/* ------------------------------------------------------------------ */

const LED_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
// Layar LED titik-titik: gelombang hangat + equalizer di bawah, mengikuti tempo
const LED_FRAG = `
uniform float time;
varying vec2 vUv;
void main() {
  vec2 grid = vec2(128.0, 80.0);
  vec2 g = vUv * grid;
  vec2 id = floor(g) / grid;
  float led = smoothstep(0.46, 0.2, length(fract(g) - 0.5));
  float w = 0.5 + 0.5 * sin(id.x * 7.0 + time * 0.6 + sin(id.y * 5.0 - time * 0.4) * 1.6);
  vec3 base = mix(vec3(0.22, 0.05, 0.08), vec3(0.85, 0.42, 0.22), w * w) * (0.25 + 0.35 * id.y);
  float col = floor(id.x * 32.0);
  float beat = pow(0.5 + 0.5 * cos(time * ${BEAT.toFixed(4)}), 6.0);
  float h = 0.08 + 0.2 * (0.5 + 0.5 * sin(time * 2.3 + col * 1.7)) * (0.6 + 0.4 * sin(time * 1.1 + col * 0.9)) + 0.12 * beat * (0.5 + 0.5 * sin(col * 2.3));
  float bar = step(id.y, h) * step(0.15, fract(id.x * 32.0)) ;
  vec3 c = base + bar * mix(vec3(1.0, 0.72, 0.45), vec3(1.0, 0.92, 0.8), id.y / max(h, 0.01));
  gl_FragColor = vec4(c * led, 1.0);
}
`

const BEAM_COLORS = ['#ffb36b', '#ff8a7a', '#ffd8a0', '#ff9fb2']

function BandStage() {
  const s = E.band
  const led = useRef()
  const beams = useRef([])
  const mats = useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.45 }),
      skirt: new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.95 }),
      metal: new THREE.MeshStandardMaterial({ color: '#2a2a2c', metalness: 0.7, roughness: 0.35 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 1, roughness: 0.18 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a25a', metalness: 1, roughness: 0.25 }),
      shell: new THREE.MeshStandardMaterial({ color: '#5c1626', roughness: 0.3, metalness: 0.2 }),
      head: new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.8 }),
      amp: new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8 }),
      grille: new THREE.MeshStandardMaterial({ color: '#3a3630', roughness: 1 }),
      wood: new THREE.MeshStandardMaterial({ color: '#7a3a1c', roughness: 0.35 }),
      neck: new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.6 }),
      edge: new THREE.MeshBasicMaterial({ color: '#ffcf96', toneMapped: false }),
      ledMat: new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: LED_VERT, fragmentShader: LED_FRAG, toneMapped: false }),
    }),
    [],
  )
  const beamMats = useMemo(
    () => BEAM_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })),
    [],
  )
  useEffect(() => () => [...Object.values(mats), ...beamMats].forEach((m) => m.dispose()), [mats, beamMats])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    mats.ledMat.uniforms.time.value = t
    beamMats.forEach((m, i) => (m.opacity = 0.045 + 0.035 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.6))))
    beams.current.forEach((b, i) => b && (b.rotation.z = Math.sin(t * 0.35 + i * 1.3) * 0.18))
  })

  // Gerak para pemain, mengikuti ketukan. Arah lengan ditulis di bingkai orang itu:
  // +Z = depan, +Y = atas, +X = kiri orang itu (kanannya = -X)
  const acts = useMemo(
    () => ({
      sing: (b, t, w) => {
        nudge(b.Spine, 0, 0, Math.sin(t * BEAT * 0.5) * 0.035)
        nudge(b.Head, -0.06 + Math.sin(t * BEAT) * 0.035, Math.sin(t * 0.4) * 0.12, Math.sin(t * BEAT * 0.25) * 0.05)
        arm(w, b.RightArm, b.RightForeArm, b.RightHand, [-0.05, -0.85, 0.5], [0.45, 0.8, 0.3])
        arm(w, b.LeftArm, b.LeftForeArm, b.LeftHand, [0.12, -0.95, 0.15], [0.2, -0.5 + Math.sin(t * BEAT * 0.5) * 0.15, 0.85])
      },
      guitar: (b, t, w) => {
        nudge(b.Head, 0.15 + Math.max(0, Math.sin(t * BEAT)) * 0.08, 0.2, 0)
        arm(w, b.RightArm, b.RightForeArm, b.RightHand, [-0.2, -0.9, 0.3], [0.6, -0.3 + Math.sin(t * BEAT * 2) * 0.35, 0.6])
        arm(w, b.LeftArm, b.LeftForeArm, b.LeftHand, [0.35, -0.9, 0.25], [0.75, 0.15, 0.6])
      },
      keys: (b, t, w) => {
        nudge(b.Head, 0.25 + Math.sin(t * BEAT) * 0.05, 0, 0)
        arm(w, b.RightArm, b.RightForeArm, b.RightHand, [-0.12, -0.8, 0.5], [0.12, -0.3 + Math.max(0, Math.sin(t * BEAT * 2)) * 0.12, 0.95])
        arm(w, b.LeftArm, b.LeftForeArm, b.LeftHand, [0.12, -0.8, 0.5], [-0.12, -0.3 + Math.max(0, Math.sin(t * BEAT * 2 + 2)) * 0.12, 0.95])
      },
      drums: (b, t, w) => {
        nudge(b.Head, Math.max(0, Math.sin(t * BEAT)) * 0.12, 0, 0)
        const r = Math.max(0, Math.sin(t * BEAT * 2))
        const l = Math.max(0, Math.sin(t * BEAT + Math.PI))
        arm(w, b.RightArm, b.RightForeArm, b.RightHand, [-0.3, -0.8, 0.45], [-0.1, -0.35 + r * 0.7, 0.9])
        arm(w, b.LeftArm, b.LeftForeArm, b.LeftHand, [0.3, -0.8, 0.45], [-0.05, -0.35 + l * 0.7, 0.9])
      },
    }),
    [],
  )

  const H = s.h
  // grup panggung: +Z lokal = depan panggung (menghadap +X dunia); lebar lokal X = s.d
  return (
    <group position={[s.x, 0, s.z]} rotation-y={Math.PI / 2}>
      {/* lantai panggung */}
      <mesh position-y={H / 2} material={mats.skirt} receiveShadow>
        <boxGeometry args={[s.d, H, s.w]} />
      </mesh>
      <mesh position-y={H + 0.005} material={mats.floor} receiveShadow>
        <boxGeometry args={[s.d + 0.04, 0.01, s.w + 0.04]} />
      </mesh>
      {/* garis cahaya di tepi depan */}
      <mesh position={[0, H - 0.04, s.w / 2 + 0.021]} material={mats.edge}>
        <boxGeometry args={[s.d, 0.015, 0.004]} />
      </mesh>

      {/* layar LED di belakang */}
      <mesh position={[0, 0.18, -s.w / 2 - 0.12]} material={mats.metal}>
        <boxGeometry args={[s.d - 0.1, 0.36, 0.1]} />
      </mesh>
      <mesh position={[0, 2.35, -s.w / 2 - 0.16]} material={mats.metal}>
        <boxGeometry args={[3.9, 2.5, 0.06]} />
      </mesh>
      <mesh ref={led} position={[0, 2.35, -s.w / 2 - 0.125]} material={mats.ledMat}>
        <planeGeometry args={[3.76, 2.36]} />
      </mesh>

      {/* rangka lampu di atas depan panggung + sorot */}
      <mesh position={[0, 3.75, s.w / 2 - 0.25]} rotation-z={Math.PI / 2} material={mats.metal}>
        <cylinderGeometry args={[0.035, 0.035, s.d + 0.2, 10]} />
      </mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((x, i) => (
        <group key={x} position={[x, 3.68, s.w / 2 - 0.25]}>
          <mesh rotation-x={0.5} material={mats.amp}>
            <cylinderGeometry args={[0.09, 0.07, 0.22, 14]} />
          </mesh>
          <group ref={(g) => (beams.current[i] = g)} rotation-x={0.42}>
            <mesh position-y={-1.55} material={beamMats[i]}>
              <cylinderGeometry args={[0.08, 0.62, 3.1, 20, 1, true]} />
            </mesh>
          </group>
        </group>
      ))}
      <pointLight position={[0, 3.1, 0.6]} color="#ffc89a" intensity={7} distance={7} decay={2} />

      {/* penyanyi + stand mikrofon */}
      <Person kind="female" look={LOOKS.singer} position={[0, H, 0.75]} act={acts.sing}>
        <mesh position={[0, 0.008, 0.38]} material={mats.metal}>
          <cylinderGeometry args={[0.13, 0.14, 0.016, 20]} />
        </mesh>
        <mesh position={[0, 0.72, 0.38]} material={mats.chrome}>
          <cylinderGeometry args={[0.011, 0.011, 1.44, 8]} />
        </mesh>
        <mesh position={[0, 1.45, 0.3]} rotation-x={-1.0} material={mats.chrome}>
          <cylinderGeometry args={[0.009, 0.009, 0.2, 8]} />
        </mesh>
        <mesh position={[0, 1.52, 0.22]} material={mats.metal}>
          <sphereGeometry args={[0.028, 12, 10]} />
        </mesh>
      </Person>

      {/* gitaris + gitar + ampli */}
      <Person kind="male" look={LOOKS.guitar} position={[1.3, H, 0.3]} turn={-0.4} act={acts.guitar}>
        <group position={[-0.04, 1.0, 0.17]} rotation-z={0.42}>
          <mesh rotation-x={Math.PI / 2} position={[-0.06, 0, 0]} scale={[1, 1, 1.15]} material={mats.wood}>
            <cylinderGeometry args={[0.17, 0.17, 0.07, 28]} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} position={[0.12, 0, 0]} material={mats.wood}>
            <cylinderGeometry args={[0.13, 0.13, 0.07, 24]} />
          </mesh>
          <mesh position={[0.48, 0, 0.02]} material={mats.neck}>
            <boxGeometry args={[0.52, 0.05, 0.025]} />
          </mesh>
          <mesh position={[0.78, 0, 0.02]} material={mats.neck}>
            <boxGeometry args={[0.12, 0.07, 0.02]} />
          </mesh>
          <mesh position={[0.06, 0, 0.037]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.045, 0.045, 0.002, 20]} />
            <meshBasicMaterial color="#120d0a" />
          </mesh>
        </group>
      </Person>
      <group position={[1.55, H, -0.75]} rotation-y={-0.3}>
        <mesh position-y={0.3} material={mats.amp} castShadow>
          <boxGeometry args={[0.6, 0.6, 0.32]} />
        </mesh>
        <mesh position={[0, 0.27, 0.161]} material={mats.grille}>
          <planeGeometry args={[0.52, 0.44]} />
        </mesh>
      </group>

      {/* pemain keyboard */}
      <Person kind="male" look={LOOKS.keys} position={[-1.35, H, -0.1]} turn={0.45} act={acts.keys}>
        <group position={[0, 0, 0.45]}>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[0, 0.42, 0]} rotation-z={k * 0.5} material={mats.metal}>
              <boxGeometry args={[0.03, 0.95, 0.03]} />
            </mesh>
          ))}
          <mesh position={[0, 0.88, 0]} material={mats.amp} castShadow>
            <boxGeometry args={[1.05, 0.07, 0.32]} />
          </mesh>
          <mesh position={[0, 0.916, 0.04]}>
            <boxGeometry args={[0.95, 0.012, 0.14]} />
            <meshStandardMaterial color="#f2efe8" roughness={0.4} />
          </mesh>
        </group>
      </Person>

      {/* drummer duduk + set drum */}
      <Person kind="male" look={LOOKS.drums} position={[0.2, H, -1.0]} sit act={acts.drums}>
        <mesh position={[0, 0.22, 0]} material={mats.metal}>
          <cylinderGeometry args={[0.03, 0.12, 0.44, 10]} />
        </mesh>
        <mesh position={[0, 0.455, 0]} material={mats.amp}>
          <cylinderGeometry args={[0.18, 0.18, 0.05, 20]} />
        </mesh>
        <Drums mats={mats} />
      </Person>

      {/* monitor di tepi depan */}
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, H + 0.13, s.w / 2 - 0.3]} rotation-x={-0.55} material={mats.amp} castShadow>
          <boxGeometry args={[0.55, 0.26, 0.34]} />
        </mesh>
      ))}
    </group>
  )
}

/** Set drum di depan drummer (+Z lokal) */
function Drums({ mats }) {
  const drum = (key, pos, r, h, rot = [0, 0, 0]) => (
    <group key={key} position={pos} rotation={rot}>
      <mesh material={mats.shell} castShadow>
        <cylinderGeometry args={[r, r, h, 28]} />
      </mesh>
      <mesh position-y={h / 2 + 0.002} material={mats.head}>
        <cylinderGeometry args={[r * 0.98, r * 0.98, 0.004, 28]} />
      </mesh>
    </group>
  )
  const cymbal = (key, pos, r, tilt = 0.12) => (
    <group key={key}>
      <mesh position={[pos[0], pos[1] / 2, pos[2]]} material={mats.chrome}>
        <cylinderGeometry args={[0.01, 0.01, pos[1], 6]} />
      </mesh>
      <mesh position={pos} rotation-x={tilt} material={mats.brass}>
        <cylinderGeometry args={[r, r * 0.9, 0.01, 28]} />
      </mesh>
    </group>
  )
  return (
    <group>
      {/* bass drum (berbaring, muka menghadap penonton) */}
      {drum('bass', [0, 0.28, 0.62], 0.27, 0.42, [Math.PI / 2, 0, 0])}
      <Text font={FONT_DISPLAY} fontSize={0.09} color="#5c1626" position={[0, 0.28, 0.845]} anchorX="center" anchorY="middle">
        {exhibition.people.map((p) => p.name[0]).join(' & ')}
      </Text>
      {drum('snare', [-0.28, 0.6, 0.32], 0.17, 0.13, [0.15, 0, 0])}
      {drum('tom', [0.12, 0.7, 0.5], 0.13, 0.16, [0.35, 0, 0])}
      {drum('floor', [0.46, 0.27, 0.25], 0.2, 0.42)}
      {cymbal('hihat', [-0.55, 0.88, 0.3], 0.18, 0)}
      {cymbal('crash', [-0.35, 1.25, 0.68], 0.23, 0.35)}
      {cymbal('ride', [0.6, 1.08, 0.62], 0.26, 0.3)}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Papan nama ruang (easel)                                            */
/* ------------------------------------------------------------------ */

const easelWood = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 0.5 })
const easelBrass = new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 0.85, roughness: 0.3 })
const easelBoard = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.85 })

function RoomSign({ sign }) {
  const name = exhibition.rooms[sign.id]
  return (
    <group position={[sign.x, 0, sign.z]} rotation-y={sign.rotY}>
      {/* kaki depan & belakang */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.27, 0.86, 0.06]} rotation={[0.1, 0, k * -0.06]} material={easelWood} castShadow>
          <boxGeometry args={[0.035, 1.74, 0.035]} />
        </mesh>
      ))}
      <mesh position={[0, 0.8, -0.2]} rotation-x={-0.25} material={easelWood}>
        <boxGeometry args={[0.035, 1.62, 0.035]} />
      </mesh>
      <mesh position={[0, 0.66, 0.13]} material={easelWood}>
        <boxGeometry args={[0.66, 0.035, 0.07]} />
      </mesh>
      {/* papan */}
      <group position={[0, 1.2, 0.1]} rotation-x={-0.1}>
        <mesh material={easelBrass} castShadow>
          <boxGeometry args={[0.66, 0.86, 0.03]} />
        </mesh>
        <mesh position-z={0.017} material={easelBoard}>
          <planeGeometry args={[0.62, 0.82]} />
        </mesh>
        <Text font={FONT_BODY} fontSize={0.026} letterSpacing={0.2} color="#8a7350" position={[0, 0.25, 0.02]} anchorX="center" anchorY="middle">
          RUANG
        </Text>
        <Text font={FONT_DISPLAY} fontSize={0.1} maxWidth={0.56} textAlign="center" lineHeight={1.05} color="#3a3226" position={[0, 0.08, 0.02]} anchorX="center" anchorY="middle">
          {name}
        </Text>
        <mesh position={[0, -0.06, 0.02]}>
          <planeGeometry args={[0.14, 0.003]} />
          <meshBasicMaterial color="#b08d57" />
        </mesh>
        <Text font={FONT_BODY} fontSize={0.026} maxWidth={0.52} textAlign="center" color="#6b5d4a" position={[0, -0.13, 0.02]} anchorX="center" anchorY="middle">
          {sign.sub}
        </Text>
        <Text font={FONT_DISPLAY} fontSize={0.07} color="#8a7350" position={[0, -0.27, 0.02]} anchorX="center" anchorY="middle">
          {sign.arrow}
        </Text>
      </group>
    </group>
  )
}
