import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Clone, Text, useGLTF } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import Character, { makeBlobTexture } from '../components/character/Character'
import { FONT_DISPLAY, FONT_BODY } from '../components/gallery/galleryShared'
import { radialTexture } from '../lib/geometry'
import { leafGeometry, blossomGeometry, LEAF_COLORS, BLOSSOM_COLORS, seeded } from '../lib/flora'
import { weddingLayout as L, planters, WALL_HEIGHT } from '../data/museumLayout'
import { exhibition, characterUrlFor } from '../data/exhibition'
import { wedding, longDate } from '../data/wedding'

/** Dekorasi: pelaminan & mempelai, karpet, lilin, dedaunan, dan meja resepsi */
export default function Wedding() {
  const shared = useMemo(
    () => ({
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 40),
      plane: new THREE.PlaneGeometry(1, 1),
      linen: new THREE.MeshStandardMaterial({ color: '#e4dac9', roughness: 0.95 }),
      cloth: new THREE.MeshStandardMaterial({ color: '#efe8dc', roughness: 0.95, side: THREE.DoubleSide }),
      walnut: new THREE.MeshStandardMaterial({ color: '#4b3728', roughness: 0.62 }),
      clay: new THREE.MeshStandardMaterial({ color: '#9b8875', roughness: 0.95 }),
      icing: new THREE.MeshStandardMaterial({ color: '#f5f0e6', roughness: 0.7 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(shared).forEach((v) => v.dispose()), [shared])

  return (
    <group>
      <mesh geometry={shared.plane} material={shared.linen} rotation-x={-Math.PI / 2} position={[0, 0.003, (L.aisle.z0 + L.aisle.z1) / 2]} scale={[L.aisle.w, L.aisle.z1 - L.aisle.z0, 1]} receiveShadow />
      <Stage shared={shared} />
      <Reception shared={shared} />
      <Candles shared={shared} />
      <Greenery shared={shared} />
      <Suspense fallback={null}>
        <Props />
      </Suspense>
      <Suspense fallback={null}>
        {exhibition.people.map((p, i) => (
          <Host key={p.id} person={p} x={i === 0 ? -0.46 : 0.46} turn={i === 0 ? -0.16 : 0.16} />
        ))}
      </Suspense>
    </group>
  )
}

function Stage({ shared }) {
  const s = L.stage
  const back = s.z - s.d / 2 + 0.08
  const slats = useMemo(() => {
    const parts = []
    for (let x = -s.w / 2 + 0.1; x <= s.w / 2 - 0.05; x += 0.16) parts.push(new THREE.BoxGeometry(0.06, WALL_HEIGHT - 0.9, 0.05).translate(x, (WALL_HEIGHT - 0.9) / 2, 0))
    const g = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return g
  }, [s.w])
  useEffect(() => () => slats.dispose(), [slats])
  return (
    <group position-x={s.x}>
      <mesh geometry={shared.box} material={shared.linen} position={[0, s.h / 2 - 0.02, s.z]} scale={[s.w, s.h - 0.04, s.d]} receiveShadow />
      <mesh geometry={shared.box} material={shared.walnut} position={[0, s.h - 0.015, s.z]} scale={[s.w + 0.03, 0.04, s.d + 0.03]} receiveShadow />
      <mesh geometry={slats} material={shared.walnut} position-z={back} />
      <mesh geometry={shared.box} material={shared.cloth} position={[0, 1.95, back + 0.1]} scale={[3.5, 3.3, 0.06]} />
      <Text font={FONT_DISPLAY} fontSize={0.27} color="#3d4030" anchorX="center" anchorY="middle" position={[0, 3.08, back + 0.15]}>
        {exhibition.people.map((p) => p.name).join(' & ')}
      </Text>
      <Text font={FONT_BODY} fontSize={0.082} color="#6f6b58" anchorX="center" anchorY="middle" position={[0, 2.82, back + 0.15]}>
        {longDate(wedding.events[0].start)}
      </Text>
    </group>
  )
}

function Reception({ shared }) {
  const cloth = useMemo(() => {
    const r = L.tableRadius
    const g = new THREE.LatheGeometry([new THREE.Vector2(0, 0.75), new THREE.Vector2(r - 0.02, 0.75), new THREE.Vector2(r, 0.73), new THREE.Vector2(r + 0.03, 0.4), new THREE.Vector2(r + 0.08, 0.02)], 72)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = Math.max(0, 0.73 - p.getY(i)) * 0.11
      const f = 1 + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 14) * k
      p.setX(i, p.getX(i) * f)
      p.setZ(i, p.getZ(i) * f)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const chair = useMemo(() => {
    const parts = [new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.45, 0), new THREE.BoxGeometry(0.42, 0.06, 0.03).translate(0, 0.86, 0.2), new THREE.BoxGeometry(0.42, 0.05, 0.03).translate(0, 0.68, 0.2)]
    for (const [x, z, h] of [[-0.18, -0.18, 0.45], [0.18, -0.18, 0.45], [-0.18, 0.2, 0.9], [0.18, 0.2, 0.9]]) parts.push(new THREE.BoxGeometry(0.035, h, 0.035).translate(x, h / 2, z))
    const g = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return g
  }, [])
  useEffect(
    () => () => {
      cloth.dispose()
      chair.dispose()
    },
    [cloth, chair],
  )
  const c = L.cake
  return (
    <group>
      {L.tables.map((t) => (
        <group key={t.id} position={[t.x, 0, t.z]}>
          <mesh geometry={cloth} material={shared.cloth} castShadow receiveShadow />
          {[0, 1, 2, 3].map((i) => (
            <group key={i} rotation-y={(i * Math.PI) / 2 + 0.5}>
              <mesh geometry={chair} material={shared.walnut} position-z={L.tableRadius + 0.32} castShadow />
            </group>
          ))}
        </group>
      ))}
      <group position={[c.x, 0, c.z]}>
        <mesh geometry={cloth} material={shared.cloth} scale={[0.75, 1.06, 0.75]} castShadow receiveShadow />
        {[
          [0.24, 0.9, 0.2],
          [0.18, 1.09, 0.18],
          [0.12, 1.26, 0.16],
        ].map(([r, y, h]) => (
          <mesh key={y} geometry={shared.cyl} material={shared.icing} position-y={y} scale={[r, h, r]} castShadow />
        ))}
      </group>
    </group>
  )
}

/** Lilin dalam gelas: badan, gelas, dan nyala masing-masing satu draw call */
function Candles({ shared }) {
  const wax = useRef()
  const glass = useRef()
  const flame = useRef()
  const spots = useMemo(() => {
    const rnd = seeded(5)
    const list = []
    const group = (x, y, z, n, spread) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd()
        const d = n === 1 ? 0 : spread
        list.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.1 + rnd() * 0.16])
      }
    }
    L.lanterns.forEach(([x, z]) => group(x, 0.07, z, 1, 0))
    L.tables.forEach((t) => group(t.x, 0.75, t.z, 2, 0.32))
    for (const k of [-1, 1]) group(k * 2.7, L.stage.h, L.stage.z + 0.9, 4, 0.2)
    return list
  }, [])
  const mats = useMemo(
    () => ({
      wax: new THREE.MeshStandardMaterial({ color: '#efe4cd', roughness: 0.7, emissive: '#ffb265', emissiveIntensity: 0.18 }),
      glass: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
      flame: new THREE.MeshBasicMaterial({ color: '#ffd79a', toneMapped: false }),
      glow: new THREE.PointsMaterial({ map: radialTexture({ inner: 'rgba(255,190,110,1)', outer: 'rgba(255,170,90,0)' }), size: 0.62, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    }),
    [],
  )
  const geos = useMemo(
    () => ({
      glass: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true),
      flame: new THREE.SphereGeometry(1, 8, 8).scale(0.008, 0.02, 0.008),
      glow: new THREE.BufferGeometry().setFromPoints(spots.map(([x, y, z, h]) => new THREE.Vector3(x, y + h + 0.03, z))),
    }),
    [spots],
  )
  useEffect(
    () => () => {
      mats.glow.map.dispose()
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(geos).forEach((g) => g.dispose())
    },
    [mats, geos],
  )
  useEffect(() => {
    const o = new THREE.Object3D()
    const put = (ref, i, y, sx, sy) => {
      o.position.set(spots[i][0], y, spots[i][2])
      o.scale.set(sx, sy, sx)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    }
    spots.forEach(([, y, , h], i) => {
      put(wax, i, y + h / 2, 0.032, h)
      put(glass, i, y + (h + 0.12) / 2, 0.055, h + 0.12)
      put(flame, i, y + h + 0.025, 1, 1)
    })
    for (const r of [wax, glass, flame]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [spots])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    mats.glow.opacity = 0.33 + Math.sin(t * 2.3) * 0.02 + Math.sin(t * 5.1) * 0.015
  })
  return (
    <group>
      <instancedMesh ref={wax} args={[shared.cyl, mats.wax, spots.length]} />
      <instancedMesh ref={flame} args={[geos.flame, mats.flame, spots.length]} />
      <instancedMesh ref={glass} args={[geos.glass, mats.glass, spots.length]} />
      <points geometry={geos.glow} material={mats.glow} frustumCulled={false} />
    </group>
  )
}

/** Semua daun satu draw call, semua bunga satu draw call */
function Greenery({ shared }) {
  const leaves = useRef()
  const blooms = useRef()
  const { leafSpots, bloomSpots } = useMemo(() => {
    const rnd = seeded(23)
    const leafSpots = []
    const bloomSpots = []
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const dir = new THREE.Vector3()
    const random = () => dir.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize()
    const leaf = (x, y, z, bias, size) => {
      random().add(bias).normalize()
      q.setFromUnitVectors(up, dir)
      leafSpots.push({ p: [x, y, z], q: q.clone(), s: size * (0.7 + rnd() * 0.6) })
    }
    const bloom = (x, y, z, face, size) => {
      random().multiplyScalar(0.5).add(face).normalize()
      q.setFromUnitVectors(up, dir)
      bloomSpots.push({ p: [x, y, z], q: q.clone(), s: size * (0.75 + rnd() * 0.5) })
    }
    const front = new THREE.Vector3(0, 0.25, 1)
    const cluster = (x, y, z, r, nLeaf, nBloom, size = 0.17) => {
      for (let i = 0; i < nLeaf + nBloom; i++) {
        random().multiplyScalar(r * Math.cbrt(rnd()))
        const [dx, dy, dz] = [dir.x, dir.y * 0.8, dir.z]
        if (i < nLeaf) leaf(x + dx, y + dy, z + dz, new THREE.Vector3(dx, dy, dz).multiplyScalar(3 / r), size)
        else bloom(x + dx * 1.05, y + dy * 1.05, z + Math.abs(dz) * 0.6 + r * 0.45, front, 0.055)
      }
    }
    // Rangkaian tak simetris: naik di kiri panel, melintang, lalu menipis
    const s = L.stage
    const z = s.z - s.d / 2 + 0.3
    const path = new THREE.CatmullRomCurve3([[-2.3, 0.45], [-1.95, 1.3], [-1.85, 2.4], [-1.5, 3.4], [-0.4, 3.72], [0.9, 3.62], [1.55, 3.45]].map(([x, y]) => new THREE.Vector3(s.x + x, y, z)))
    for (let i = 0; i <= 46; i++) {
      const t = i / 46
      const p = path.getPointAt(t)
      const thick = 0.3 * (1 - t * 0.72)
      cluster(p.x, p.y, p.z, thick, Math.round(24 * (1 - t * 0.6)), i % 2 === 0 ? Math.round(5 * (1 - t * 0.75)) : 0)
    }
    cluster(s.x + 2.15, 0.55, z + 0.25, 0.36, 80, 9)
    cluster(s.x - 2.35, 0.5, z + 0.5, 0.42, 110, 14)
    L.aislePosts.forEach((p) => cluster(p.x, 0.62, p.z, 0.2, 46, 6, 0.13))
    L.tables.forEach((t) => cluster(t.x, 1.06, t.z, 0.17, 40, 6, 0.12))
    cluster(L.cake.x + 0.1, 1.37, L.cake.z, 0.09, 16, 4, 0.08)
    // Pohon zaitun dalam pot
    planters.forEach((p) => {
      cluster(p.x, 1.9, p.z, 0.5, 230, 0, 0.13)
      cluster(p.x + 0.15, 2.25, p.z - 0.05, 0.36, 120, 0, 0.12)
    })
    return { leafSpots, bloomSpots }
  }, [])
  const res = useMemo(
    () => ({
      leaf: leafGeometry(),
      bloom: blossomGeometry(),
      leafMat: new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }),
      bloomMat: new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }),
    }),
    [],
  )
  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res])
  useEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    const fill = (ref, spots, colors) => {
      spots.forEach((s, i) => {
        o.position.set(...s.p)
        o.quaternion.copy(s.q)
        o.scale.setScalar(s.s)
        o.updateMatrix()
        ref.current.setMatrixAt(i, o.matrix)
        ref.current.setColorAt(i, c.set(colors[i % colors.length]))
      })
      ref.current.instanceMatrix.needsUpdate = true
      ref.current.instanceColor.needsUpdate = true
      ref.current.computeBoundingSphere()
    }
    fill(leaves, leafSpots, LEAF_COLORS)
    fill(blooms, bloomSpots, BLOSSOM_COLORS)
  }, [leafSpots, bloomSpots])
  return (
    <group>
      <instancedMesh ref={leaves} args={[res.leaf, res.leafMat, leafSpots.length]} />
      <instancedMesh ref={blooms} args={[res.bloom, res.bloomMat, bloomSpots.length]} />
      {planters.map((p) => (
        <mesh key={p.id} geometry={shared.cyl} material={shared.walnut} position={[p.x, 1.3, p.z]} scale={[0.035, 1.1, 0.035]} />
      ))}
    </group>
  )
}

/**
 * Model hasil pindai Poly Haven (CC0): sofa pelaminan, lentera kuningan, vas keramik, pot terakota.
 * Ukuran diatur dari kotak pembatas model, jadi tidak bergantung pada skala aslinya.
 */
const PROPS = {
  sofa: '/models/props/sofa_01.glb',
  lantern: '/models/props/lantern_01.glb',
  vase: '/models/props/ceramic_vase_01.glb',
  pot: '/models/props/planter_pot_clay.glb',
}
Object.values(PROPS).forEach((u) => useGLTF.preload(u))
const glass = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.06, transparent: true, opacity: 0.18, depthWrite: false })

function Props() {
  const s = L.stage
  return (
    <>
      <Prop url={PROPS.sofa} width={2.3} items={[[s.x, s.h, s.z - s.d / 2 + 0.75, 0]]} />
      <Prop url={PROPS.lantern} height={0.46} items={L.lanterns.map(([x, z]) => [x, 0, z, 0.6])} />
      <Prop url={PROPS.vase} height={0.32} items={L.tables.map((t) => [t.x, 0.75, t.z, 0])} />
      <Prop url={PROPS.pot} height={0.42} items={[...L.aislePosts.map((p) => [p.x, 0, p.z, 0]), ...planters.map((p) => [p.x, 0, p.z, 0, 2])]} />
    </>
  )
}

/** items: [x, y, z, putaran, skala tambahan] */
function Prop({ url, height, width, items }) {
  const { scene } = useGLTF(url)
  const fit = useMemo(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      // Kaca transmisi butuh render tambahan; cukup kaca transparan biasa
      if (/glass/i.test(o.material.name)) o.material = glass
    })
    const box = new THREE.Box3().setFromObject(scene)
    const size = box.getSize(new THREE.Vector3())
    const k = width ? width / size.x : height / size.y
    return { k, lift: -box.min.y * k }
  }, [scene, height, width])
  return items.map(([x, y, z, ry = 0, extra = 1], i) => (
    <Clone key={i} object={scene} position={[x, y + fit.lift * extra, z]} rotation-y={ry} scale={fit.k * extra} />
  ))
}

/** Mempelai: tampil di pelaminan di semua ruang, bukan pemain */
function Host({ person, x, turn }) {
  const s = L.stage
  const blobTex = useMemo(() => makeBlobTexture(), [])
  useEffect(() => () => blobTex.dispose(), [blobTex])
  return (
    <group position={[s.x + x, s.h, L.hostZ]}>
      {/* model menghadap -Z pada rotasi 0 → diputar menghadap tamu (+Z) */}
      <group rotation-y={Math.PI + turn}>
        <Character url={characterUrlFor(person.id)} tint={wedding.outfits[person.id]} attire={wedding.attire[person.id]} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={blobTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
