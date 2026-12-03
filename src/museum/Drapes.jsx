import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CORRIDOR, WALL_HEIGHT, weddingLayout } from '../data/museumLayout'

/**
 * Kain dekorasi di plafon: lembar kain yang menjuntai di antara dua titik gantung,
 * mengerut di ujung dan berlipat di tengah. Semua lembar digabung jadi satu mesh (1 draw call).
 */
const UP = new THREE.Vector3(0, 1, 0)

/** Satu lembar kain dari `a` ke `b`, turun sedalam `sag` di tengah, selebar `width` */
function swag(a, b, sag, width, folds = 4, seed = 0) {
  const along = 36
  const across = 14
  const A = new THREE.Vector3(...a)
  const B = new THREE.Vector3(...b)
  const dir = B.clone().sub(A)
  const side = new THREE.Vector3().crossVectors(dir, UP).normalize()
  const pos = []
  const uv = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i <= along; i++) {
    const u = i / along
    const bell = Math.sin(Math.PI * u)
    // titik tengah lembar: garis lurus A→B yang melengkung turun (parabola)
    p.copy(A).lerp(B, u)
    p.y -= sag * 4 * u * (1 - u)
    t.copy(dir).setY(dir.y - sag * 4 * (1 - 2 * u)).normalize()
    n.crossVectors(side, t).normalize()
    // Kain mengerut di titik gantung, terbuka lebar di tengah
    const w = width * (0.12 + 0.88 * Math.pow(bell, 0.65))
    for (let j = 0; j <= across; j++) {
      const v = j / across - 0.5
      // Lipatan memanjang (paling dalam di tengah) + tepi bawah kain lebih turun
      const fold = Math.sin(v * Math.PI * 2 * folds + seed) * 0.045 * bell + Math.sin(v * Math.PI * 5.3 + seed * 2.1) * 0.015 * bell
      const belly = (0.25 - v * v) * 0.5 * width * 0.35 * bell
      pos.push(p.x + side.x * v * w + n.x * fold, p.y + side.y * v * w + n.y * fold - belly, p.z + side.z * v * w + n.z * fold)
      uv.push(v + 0.5, u)
    }
  }
  const index = []
  const row = across + 1
  for (let i = 0; i < along; i++)
    for (let j = 0; j < across; j++) {
      const k = i * row + j
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

/** Susunan kain: silang-menyilang di lorong, payung kain di atas pelaminan, menyilang di atas karpet */
function layout() {
  const sheets = []
  let seed = 0
  const add = (a, b, sag, width, folds) => sheets.push(swag(a, b, sag, width, folds, (seed += 1.7)))

  // Lorong: lembar melintang tiap 2 m + silang di antaranya
  const y = CORRIDOR.height - 0.04
  const x = CORRIDOR.maxX - 0.08
  for (let z = CORRIDOR.minZ + 1; z <= CORRIDOR.maxZ - 1; z += 2) {
    add([-x, y, z], [x, y, z], 0.42, 1.0, 4)
    if (z + 2 <= CORRIDOR.maxZ - 1) {
      add([-x, y, z], [x, y, z + 2], 0.3, 0.55, 2)
      add([x, y, z], [-x, y, z + 2], 0.3, 0.55, 2)
    }
  }

  // Aula: payung kain berpusat di atas tamu, menuju dinding & sekat (seperti tenda resepsi)
  const H = WALL_HEIGHT - 0.06
  const hub = [0, H, weddingLayout.stage.z + 4.5]
  const rim = [
    [-5.8, H, -11.8],
    [-3, H, -11.8],
    [0, H, -11.8],
    [3, H, -11.8],
    [5.8, H, -11.8],
    [5.8, H, -8],
    [5.8, H, -4],
    [5.8, H, -0.5],
    [3, H, -0.5],
    [-3, H, -0.5],
    [-5.8, H, -0.5],
    [-5.8, H, -4],
    [-5.8, H, -8],
  ]
  rim.forEach((r) => add(hub, r, 0.75, 1.25, 4))
  // Lengkung antar titik tepi: membentuk lingkar kain di sekeliling payung
  rim.forEach((r, i) => i < rim.length - 1 && add(r, rim[i + 1], 0.55, 0.9, 3))
  add(rim[rim.length - 1], rim[0], 0.55, 0.9, 3)

  // Di atas karpet menuju pelaminan: lembar silang
  for (let z = 1.5; z <= 10.5; z += 3) {
    add([-5.8, H, z - 1.5], [5.8, H, z + 1.5], 0.7, 1.1, 4)
    add([5.8, H, z - 1.5], [-5.8, H, z + 1.5], 0.7, 1.1, 4)
  }

  const merged = mergeGeometries(sheets)
  sheets.forEach((g) => g.dispose())
  merged.computeVertexNormals()
  return { geometry: merged, hub }
}

export default function Drapes() {
  const { geometry, hub } = useMemo(layout, [])
  const cloth = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f6f1e8',
        roughness: 0.92,
        side: THREE.DoubleSide,
        // Kain tipis: sisi bawah tidak pernah gelap pekat
        emissive: '#3a332a',
        emissiveIntensity: 0.35,
      }),
    [],
  )
  const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 0.8, roughness: 0.35 }), [])
  useEffect(
    () => () => {
      geometry.dispose()
      cloth.dispose()
      brass.dispose()
    },
    [geometry, cloth, brass],
  )
  return (
    <group>
      <mesh geometry={geometry} material={cloth} />
      {/* Cincin kuningan tempat kain berkumpul */}
      <mesh position={[hub[0], hub[1] - 0.05, hub[2]]} rotation-x={Math.PI / 2} material={brass}>
        <torusGeometry args={[0.32, 0.035, 10, 40]} />
      </mesh>
    </group>
  )
}
