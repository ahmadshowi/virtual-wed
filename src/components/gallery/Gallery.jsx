import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { photos3d as allPhotos } from '../../data/photos'
import { ceilingAt } from '../../data/museumLayout'
import PhotoFrame from './PhotoFrame'

// Thumbnail mulai diunduh sejak halaman dibuka (bersamaan dengan model), sehingga
// foto di dinding sudah siap saat intro / tiket selesai
useTexture.preload(allPhotos.map((p) => p.thumb || p.src))
// Foto di lorong dicetak di kain gantung (museum/Banners.jsx), bukan bingkai
const photos = allPhotos.filter((p) => !p.banner)

/**
 * Seluruh galeri: bingkai foto (dari data/photos.js), armatur lampu sorot di plafon
 * (instanced: 1 draw call untuk semua), dan panel teks dinding.
 */
export default function Gallery() {
  return (
    <group>
      {photos.map((p) => (
        <PhotoFrame key={p.id} photo={p} />
      ))}
      <CeilingFixtures />
    </group>
  )
}

/** Armatur lampu track di plafon, diarahkan ke setiap foto */
function CeilingFixtures() {
  const housing = useRef()
  const lens = useRef()
  const track = useRef()

  const { geos, mats } = useMemo(
    () => ({
      geos: {
        housing: new THREE.CylinderGeometry(0.055, 0.065, 0.2, 20).rotateX(Math.PI / 2),
        lens: new THREE.CircleGeometry(0.05, 20),
        track: new THREE.BoxGeometry(1.4, 0.035, 0.04),
      },
      mats: {
        housing: new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.4, metalness: 0.6 }),
        lens: new THREE.MeshBasicMaterial({ color: '#fff3df', toneMapped: false }),
      },
    }),
    [],
  )

  useEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(1, 1, 1)
    const obj = new THREE.Object3D()
    photos.forEach((p, i) => {
      const n = new THREE.Vector3(Math.sin(p.rotationY), 0, Math.cos(p.rotationY))
      const center = new THREE.Vector3(...p.position)
      const pos = center.clone().addScaledVector(n, 1.5)
      pos.y = ceilingAt(center.z) - 0.4
      // Rumah lampu menghadap foto (sumbu -Z lokal mengarah ke target)
      obj.position.copy(pos)
      obj.lookAt(center)
      obj.updateMatrix()
      housing.current.setMatrixAt(i, obj.matrix)
      // Lensa di ujung depan rumah lampu
      const fwd = center.clone().sub(pos).normalize()
      const lensObj = new THREE.Object3D()
      lensObj.position.copy(pos).addScaledVector(fwd, 0.101)
      lensObj.lookAt(pos.clone().addScaledVector(fwd, 2))
      lensObj.updateMatrix()
      lens.current.setMatrixAt(i, lensObj.matrix)
      // Rel lampu menempel di plafon, sejajar dinding
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rotationY)
      m.compose(new THREE.Vector3(pos.x, ceilingAt(center.z) - 0.03, pos.z), q, s)
      track.current.setMatrixAt(i, m)
    })
    ;[housing, lens, track].forEach((r) => {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    })
  }, [])

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
    },
    [geos, mats],
  )

  return (
    <group>
      <instancedMesh ref={housing} args={[geos.housing, mats.housing, photos.length]} />
      <instancedMesh ref={lens} args={[geos.lens, mats.lens, photos.length]} />
      <instancedMesh ref={track} args={[geos.track, mats.housing, photos.length]} />
      {/* Batang penggantung kecil dari rel ke rumah lampu */}
      {photos.map((p) => {
        const n = [Math.sin(p.rotationY), Math.cos(p.rotationY)]
        return (
          <mesh
            key={p.id}
            position={[p.position[0] + n[0] * 1.5, ceilingAt(p.position[2]) - 0.2, p.position[2] + n[1] * 1.5]}
            material={mats.housing}
          >
            <cylinderGeometry args={[0.012, 0.012, 0.32, 6]} />
          </mesh>
        )
      })}
    </group>
  )
}
