import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useStore } from '../store'
import { getAmbience } from '../lib/ambience'
import { getQuality } from '../lib/quality'
import { playerState } from '../lib/playerState'
import { radialTexture } from '../lib/geometry'
import { WALL_HEIGHT } from '../data/museumLayout'

const BOX = 14 // partikel hanya hidup di kotak sekitar pemain (meter) — murah & selalu terlihat

/**
 * Partikel suasana: debu cahaya keemasan (senja) atau kunang-kunang (malam).
 * Satu draw call (Points); posisi dibungkus di sekitar pemain sehingga jumlahnya kecil.
 */
export default function AmbientParticles() {
  const ambience = getAmbience(useStore((s) => s.settings.ambience))
  const quality = useStore((s) => s.settings.quality)
  const kind = ambience.particles
  if (!kind) return null
  const count = getQuality(quality).spotlights === 0 ? 70 : 150
  return <Particles key={kind + count} kind={kind} count={count} />
}

function Particles({ kind, count }) {
  const fireflies = kind === 'fireflies'
  const { geo, mat, seed } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      seed.set([Math.random() * BOX, Math.random(), Math.random() * BOX, Math.random()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const m = new THREE.PointsMaterial({
      map: radialTexture({ inner: fireflies ? 'rgba(230,255,150,1)' : 'rgba(255,214,150,1)', outer: 'rgba(255,200,120,0)' }),
      size: fireflies ? 0.14 : 0.06,
      transparent: true,
      opacity: fireflies ? 0.95 : 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { geo: g, mat: m, seed }
  }, [count, fireflies])
  useEffect(
    () => () => {
      geo.dispose()
      mat.map.dispose()
      mat.dispose()
    },
    [geo, mat],
  )

  const ref = useRef()
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const p = playerState.position
    const arr = geo.attributes.position.array
    const ox = p.x - BOX / 2
    const oz = p.z - BOX / 2
    for (let i = 0; i < count; i++) {
      const sx = seed[i * 4]
      const sy = seed[i * 4 + 1]
      const sz = seed[i * 4 + 2]
      const sw = seed[i * 4 + 3]
      // gerak pelan berkelok + dibungkus agar tetap di sekitar pemain
      const dx = Math.sin(t * (0.15 + sw * 0.2) + sw * 10) * 0.8 + t * (fireflies ? 0.05 : 0.12)
      const dz = Math.cos(t * (0.12 + sw * 0.18) + sw * 7) * 0.8
      const x = ox + ((((sx + dx - p.x) % BOX) + BOX) % BOX)
      const z = oz + ((((sz + dz - p.z) % BOX) + BOX) % BOX)
      const y = fireflies ? 0.4 + sy * 2.2 + Math.sin(t * 0.8 + sw * 20) * 0.25 : 0.3 + ((sy * (WALL_HEIGHT - 0.5) + t * 0.08 * (0.5 + sw)) % (WALL_HEIGHT - 0.5))
      arr[i * 3] = x
      arr[i * 3 + 1] = y
      arr[i * 3 + 2] = z
    }
    geo.attributes.position.needsUpdate = true
    // kunang-kunang berkedip bersama-sama secara lembut
    if (fireflies) mat.opacity = 0.65 + Math.sin(t * 2.2) * 0.3
  })

  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />
}
