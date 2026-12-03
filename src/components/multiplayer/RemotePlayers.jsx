import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import Character, { makeBlobTexture } from '../character/Character'
import { playLocomotion, turnTowards } from '../../lib/locomotion'
import { emoteById } from '../../lib/emotes'
import { peerStates } from '../../lib/net'
import { speaking } from '../../lib/voice'
import { getQuality } from '../../lib/quality'
import { useStore } from '../../store'
import { characterUrlFor } from '../../data/exhibition'

const FOLLOW = 9 // seberapa cepat mengejar posisi terbaru
const SNAP_DIST = 4 // lebih jauh dari ini = langsung pindah (baru masuk / koneksi pulih)
const TAG_Y = 2.08

/** Semua pemain lain di ruang yang sama */
export default function RemotePlayers() {
  const peers = useStore((s) => s.peers)
  const quality = getQuality(useStore((s) => s.settings.quality))
  const blobTex = useMemo(() => makeBlobTexture(), [])
  useEffect(() => () => blobTex.dispose(), [blobTex])
  // Tamu yang sedang membaca undangan tidak punya karakter
  return peers.filter((p) => p.person !== 'w').map((p) => <RemotePlayer key={p.id} peer={p} blobTex={quality.shadows ? null : blobTex} />)
}

function RemotePlayer({ peer, blobTex }) {
  const root = useRef()
  const model = useRef()
  const animRef = useRef()
  const tag = useMemo(() => makeNameTag(peer.name), [peer.name])
  useEffect(() => () => tag.texture.dispose(), [tag])
  const url = characterUrlFor(peer.person)

  const tagRef = useRef()
  useFrame((state, rawDt) => {
    // Label nama disembunyikan bila tamu itu terlalu dekat dengan kamera
    if (tagRef.current) tagRef.current.visible = state.camera.position.distanceTo(root.current.position) > 2.4
    // Sedang bicara: label membesar sedikit dan berwarna jingga
    if (tagRef.current) {
      const talk = speaking.get(peer.id)
      tagRef.current.material.color.set(talk ? '#ffb27a' : '#ffffff')
      const k = talk ? 1.12 + Math.sin(state.clock.elapsedTime * 14) * 0.03 : 1
      tagRef.current.scale.set(tag.width * k, tag.height * k, 1)
    }
    const dt = Math.min(rawDt, 1 / 20)
    const p = peerStates.get(peer.id)
    root.current.visible = !!p?.target
    if (!p?.target) return
    const [x, z, facing, speed, seated, emote] = p.target
    const pos = root.current.position
    if (!p.pos || Math.hypot(x - pos.x, z - pos.z) > SNAP_DIST) {
      pos.set(x, 0, z)
      p.pos = pos
      model.current.rotation.y = facing
    } else {
      const k = 1 - Math.exp(-FOLLOW * dt)
      pos.x += (x - pos.x) * k
      pos.z += (z - pos.z) * k
      model.current.rotation.y = turnTowards(model.current.rotation.y, facing, FOLLOW, dt)
    }

    const anim = animRef.current
    if (!anim) return
    if (seated) anim.play('Sit', 1)
    else if (emote && emoteById[emote] && speed < 0.3) anim.play(emote, 1)
    else playLocomotion(anim, speed)
  })

  return (
    <group ref={root} visible={false}>
      <group ref={model}>
        <Suspense fallback={null}>
          <Character key={url} url={url} look={peer.look} ref={animRef} />
        </Suspense>
      </group>
      <sprite ref={tagRef} position-y={TAG_Y} scale={[tag.width, tag.height, 1]} renderOrder={2}>
        <spriteMaterial map={tag.texture} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      {blobTex && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.006} renderOrder={1}>
          <planeGeometry args={[1.1, 1.1]} />
          <meshBasicMaterial map={blobTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

/** Label nama: digambar di canvas agar tetap offline dan ringan */
function makeNameTag(name) {
  const H = 64
  const font = '500 34px Inter, system-ui, sans-serif'
  const c = document.createElement('canvas')
  let ctx = c.getContext('2d')
  ctx.font = font
  c.width = Math.ceil(ctx.measureText(name).width) + 48
  c.height = H
  ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(20, 18, 15, 0.72)'
  ctx.beginPath()
  ctx.roundRect(0, 4, c.width, H - 8, (H - 8) / 2)
  ctx.fill()
  ctx.font = font
  ctx.fillStyle = '#f4eee4'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, c.width / 2, H / 2 + 2)
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  const height = 0.2
  return { texture, height, width: (height * c.width) / H }
}
