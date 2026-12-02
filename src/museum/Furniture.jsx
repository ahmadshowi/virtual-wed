import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { benches, planters } from '../data/museumLayout'
import { radialTexture } from '../lib/geometry'

/**
 * Furnitur & dekorasi: bangku tamu dan pot tanaman.
 * Material dibuat sekali dan dipakai ulang; tiap jenis objek berbagi geometri.
 * Di bawah setiap objek ada "bayangan kontak" statis (tekstur gradien) —
 * jauh lebih murah daripada bayangan real-time.
 */
export default function Furniture() {
  const mats = useMemo(
    () => ({
      leather: new THREE.MeshStandardMaterial({ color: '#ddd2c0', roughness: 0.95 }),
      steel: new THREE.MeshStandardMaterial({ color: '#4b3728', roughness: 0.62 }),
      pot: new THREE.MeshStandardMaterial({ color: '#9b8875', roughness: 0.85 }),
      shadow: new THREE.MeshBasicMaterial({
        map: radialTexture({ inner: 'rgba(0,0,0,0.6)', outer: 'rgba(0,0,0,0)' }),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    [],
  )

  const geos = useMemo(() => {
    // Bangku: dudukan empuk + dua kaki rangka baja
    const cushion = new RoundedBoxGeometry(1, 0.12, 0.55, 3, 0.04) // diskalakan per panjang
    const leg = mergeGeometries([
      new THREE.BoxGeometry(0.04, 0.4, 0.5).translate(0, 0.2, 0),
      new THREE.BoxGeometry(0.06, 0.03, 0.5).translate(0, 0.39, 0),
    ])
    const pot = new THREE.CylinderGeometry(0.3, 0.24, 0.7, 40, 1)
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    return { cushion, leg, pot, plane }
  }, [])

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => {
        m.map?.dispose()
        m.dispose()
      })
    },
    [geos, mats],
  )

  return (
    <group>
      {benches.map((b) => (
        <group key={b.id} position={[b.x, 0, b.z]} rotation-y={b.rotY}>
          <mesh geometry={geos.cushion} material={mats.leather} position-y={0.47} scale-x={b.length} castShadow receiveShadow />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={geos.leg} material={mats.steel} position-x={s * (b.length / 2 - 0.18)} castShadow />
          ))}
          <mesh geometry={geos.plane} material={mats.shadow} position-y={0.004} scale={[b.length + 0.9, 1, 1.2]} />
        </group>
      ))}

      {planters.map((p) => (
        <group key={p.id} position={[p.x, 0, p.z]}>
          <mesh geometry={geos.plane} material={mats.shadow} position-y={0.004} scale={1.1} />
        </group>
      ))}
    </group>
  )
}
