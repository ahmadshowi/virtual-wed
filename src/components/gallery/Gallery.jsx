import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Text, useTexture } from '@react-three/drei'
import { photos } from '../../data/photos'
import { corridorPanels, ceilingAt } from '../../data/museumLayout'
import PhotoFrame from './PhotoFrame'
import { FONT_DISPLAY, FONT_BODY } from './galleryShared'

// Thumbnail mulai diunduh sejak halaman dibuka (bersamaan dengan model), sehingga
// foto di dinding sudah siap saat intro / tiket selesai
useTexture.preload(photos.map((p) => p.thumb || p.src))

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
      {corridorPanels.map((p) => (
        <Easel key={p.id} panel={p} />
      ))}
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

/** Papan kaca buram yang menggantung dari langit-langit, tepinya bercahaya */
const glassMats = {}
function getGlassMats() {
  if (!glassMats.glass) {
    glassMats.glass = new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.15, transparent: true, opacity: 0.72, emissive: '#ffe9cc', emissiveIntensity: 0.35 })
    glassMats.edge = new THREE.MeshBasicMaterial({ color: '#ffd9a6', toneMapped: false })
    glassMats.wire = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.5, metalness: 0.6 })
    glassMats.box = new THREE.BoxGeometry(1, 1, 1)
  }
  return glassMats
}
function Easel({ panel }) {
  const m = getGlassMats()
  const top = 3.2
  const cy = 1.45
  const h = 1.05
  return (
    <group position={[panel.x, 0, panel.z]} rotation-y={panel.ry}>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} geometry={m.box} material={m.wire} position={[x, (top + cy + h / 2) / 2, 0]} scale={[0.006, top - cy - h / 2, 0.006]} />
      ))}
      <mesh geometry={m.box} material={m.glass} position-y={cy} scale={[0.92, h, 0.02]} />
      {[
        [0, h / 2, 0.92, 0.012],
        [0, -h / 2, 0.92, 0.012],
        [-0.46, 0, 0.012, h],
        [0.46, 0, 0.012, h],
      ].map(([x, yy, w, hh], i) => (
        <mesh key={i} geometry={m.box} material={m.edge} position={[x, cy + yy, 0]} scale={[w, hh, 0.024]} />
      ))}
      <group position={[0, cy, 0.014]}>
        <Text font={FONT_DISPLAY} fontSize={0.095} maxWidth={0.78} lineHeight={1.1} color="#2b241c" anchorX="center" anchorY="bottom" textAlign="center" position-y={0.25}>
          {panel.title}
        </Text>
        <Text font={FONT_BODY} fontSize={0.037} lineHeight={1.55} maxWidth={0.76} color="#3d342b" anchorX="center" anchorY="top" textAlign="center" position-y={0.17}>
          {panel.lines.join('\n')}
        </Text>
      </group>
    </group>
  )
}
