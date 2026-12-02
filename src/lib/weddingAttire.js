import * as THREE from 'three'
import { blossomGeometry, leafGeometry } from './flora'
import { findHead, hijabCloth } from './look'

/**
 * Baju pengantin dibuat dari kode lalu dipasang ke kerangka karakter (model menghadap -Z).
 * Dipanggil pada salinan model yang masih di pose dasar, sebelum animasi berjalan.
 * Mengembalikan daftar geometri & material untuk dibuang saat karakter dilepas.
 */
export function wearAttire(scene, kind, colors) {
  scene.updateMatrixWorld(true)
  const trash = []
  const keep = (x) => (trash.push(x), x)
  const bone = (name) => scene.getObjectByName(name)
  const at = (name) => bone(name).getWorldPosition(new THREE.Vector3())
  const fabric = (color, extra) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide, ...extra }))
  /** Pasang mesh (dalam koordinat model) ke sebuah tulang */
  const pin = (geo, mat, boneName, pos) => {
    const m = new THREE.Mesh(keep(geo), mat)
    if (pos) m.position.copy(pos)
    m.castShadow = true
    scene.add(m)
    m.updateMatrixWorld(true)
    bone(boneName).attach(m)
    return m
  }
  const ctx = { scene, trash, keep, bone, at, fabric, pin }
  if (kind === 'bride') dressBride(ctx, colors)
  else dressGroom(ctx, colors)
  return trash
}

function dressGroom({ scene, keep, at, fabric, pin }, c) {
  const jacket = fabric(c.main)
  const shirt = fabric('#fbf9f4')
  const satin = fabric('#0c0c10', { roughness: 0.35 })
  sleeves(scene, keep, jacket, 0.014, /^(Left|Right)(Arm|ForeArm)$/)

  const hips = at('Hips')
  const chest = at('Spine2')
  const neck = at('Neck')
  const front = frontSurface(scene, 'Wolf3D_Outfit_Top')
  const top = neck.y - 0.02
  const bottom = chest.y - 0.1
  const half = (y) => 0.006 + 0.07 * ((y - bottom) / (top - bottom))
  // Kemeja (V) lalu kelepak di kedua sisinya
  pin(panel(front, top, bottom, (y) => -half(y), half, 0.008), shirt, 'Spine2')
  for (const k of [-1, 1]) {
    const lapel = (y) => 0.015 + 0.045 * Math.sin(Math.PI * Math.min(1, ((y - bottom) / (top - bottom)) * 0.75 + 0.2))
    pin(panel(front, top, bottom, (y) => k * half(y), (y) => k * (half(y) + lapel(y)), 0.013), satin, 'Spine2')
  }
  // Dasi kupu-kupu
  const tieZ = front(0, top - 0.03) - 0.025
  for (const k of [-1, 1]) {
    const cone = new THREE.ConeGeometry(0.028, 0.055, 12).rotateZ((k * Math.PI) / 2).scale(1, 1, 0.5)
    pin(cone, satin, 'Spine2', new THREE.Vector3(k * 0.026, top - 0.03, tieZ))
  }
  // Bunga di dada kiri
  const fx = -0.085
  const fy = chest.y + 0.05
  const rose = pin(blossomGeometry(), fabric('#f6f1e6'), 'Spine2', new THREE.Vector3(fx, fy, front(fx, fy) - 0.018))
  rose.scale.setScalar(0.024)
  rose.rotateX(-Math.PI / 2)
  // Ujung jas: menutup pinggang sampai pinggul, terbuka sedikit di depan
  const gap = 0.35
  const hem = new THREE.LatheGeometry(
    [new THREE.Vector2(0.165, 0.14), new THREE.Vector2(0.178, 0.04), new THREE.Vector2(0.19, -0.06), new THREE.Vector2(0.2, -0.15)],
    40,
    Math.PI + gap / 2,
    Math.PI * 2 - gap,
  ).scale(1, 1, 0.82)
  pin(hem, jacket, 'Hips', new THREE.Vector3(hips.x, hips.y, hips.z))
}

function dressBride({ scene, keep, bone, at, fabric, pin }, c) {
  const gown = fabric(c.main, { roughness: 0.6 })
  const lace = fabric(c.main, { roughness: 0.9 })
  sleeves(scene, keep, lace, 0.008, /^(Left|Right)(Arm|ForeArm)$/)

  const hips = at('Hips')
  // Rok panjang: pinggang pas, mengembang ke lantai
  const h = hips.y - 0.02
  const profile = [
    [0.13, 0.13],
    [0.17, 0.03],
    [0.22, -0.14],
    [0.31, -0.45],
    [0.42, -0.78],
    [0.52, -h],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const skirt = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(24), 96)
  const pos = skirt.attributes.position
  for (let i = 0; i < pos.count; i++) {
    // Lipatan kain makin dalam ke bawah, ekor sedikit memanjang ke belakang (+Z)
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const k = THREE.MathUtils.clamp((0.1 - pos.getY(i)) / h, 0, 1)
    const fold = 1 + Math.sin(Math.atan2(x, z) * 16) * 0.05 * k
    pos.setX(i, x * fold)
    pos.setZ(i, z * fold * (z > 0 ? 1 + 0.45 * k * k : 1))
  }
  skirt.computeVertexNormals()
  pin(skirt, gown, 'Hips', hips)
  pin(new THREE.TorusGeometry(0.16, 0.011, 10, 48).rotateX(Math.PI / 2).scale(1, 1, 0.95), fabric('#e9dfcc', { roughness: 0.5 }), 'Hips', new THREE.Vector3(hips.x, hips.y + 0.11, hips.z))

  // Hijab, lalu kerudung tipis di belakangnya dan seuntai mutiara
  const cloth = hijabCloth(scene, findHead(scene), fabric(c.main, { roughness: 0.85 }), keep)
  cloth.meshes.forEach((m) => (m.visible = true))
  scene.traverse((o) => {
    if (o.isMesh && o.material.name === 'Wolf3D_Hair') o.visible = false
  })
  const top = cloth.center.y + cloth.radius.y
  const veilLen = top - hips.y + 0.35
  const veil = new THREE.LatheGeometry(
    new THREE.SplineCurve(
      [
        [0.02, 0.02],
        [0.1, -0.02],
        [0.145, -0.13],
        [0.24, -0.34],
        [0.28, -0.6],
        [0.36, -veilLen],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(24),
    64,
    -Math.PI * 0.52,
    Math.PI * 1.04,
  )
  const vp = veil.attributes.position
  for (let i = 0; i < vp.count; i++) {
    const k = THREE.MathUtils.clamp(-vp.getY(i) / veilLen, 0, 1)
    const f = 1 + Math.sin(Math.atan2(vp.getX(i), vp.getZ(i)) * 18) * 0.06 * k
    vp.setX(i, vp.getX(i) * f)
    vp.setZ(i, vp.getZ(i) * f)
  }
  veil.computeVertexNormals()
  const veilMesh = pin(veil, fabric('#fffdf8', { transparent: true, opacity: 0.6, depthWrite: false }), 'Neck', new THREE.Vector3(cloth.center.x, top, cloth.center.z + 0.02))
  veilMesh.castShadow = false
  const pearl = fabric('#f6f1e6', { roughness: 0.3 })
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.2
    const k = Math.sqrt(1 - 0.62 * 0.62) * 1.03
    const spot = new THREE.Vector3(cloth.center.x + Math.sin(a) * cloth.radius.x * k, cloth.center.y + cloth.radius.y * 0.62, cloth.center.z - Math.cos(a) * cloth.radius.z * k)
    pin(new THREE.SphereGeometry(0.0075, 12, 10), pearl, 'Head', spot)
  }

  // Buket di tangan kanan (sumbu Y tulang = arah telapak)
  const hand = bone('RightHand')
  const bouquet = new THREE.Group()
  bouquet.position.set(0, 0.1, 0)
  const bloom = keep(blossomGeometry())
  const leaf = keep(leafGeometry())
  const petals = ['#f6f1e6', '#efe6d6'].map((x) => fabric(x))
  const green = fabric('#5f6b48')
  const up = new THREE.Vector3(0, 1, 0)
  const dir = new THREE.Vector3()
  for (let i = 0; i < 20; i++) {
    const y = 1 - (i / 19) * 1.5
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const a = i * 2.4
    dir.set(Math.cos(a) * r, y, Math.sin(a) * r)
    const m = new THREE.Mesh(i % 3 === 2 ? leaf : bloom, i % 3 === 2 ? green : petals[i % 2])
    m.position.copy(dir).multiplyScalar(i % 3 === 2 ? 0.07 : 0.085)
    m.quaternion.setFromUnitVectors(up, dir)
    m.scale.setScalar(i % 3 === 2 ? 0.11 : 0.042)
    bouquet.add(m)
  }
  hand.add(bouquet)
}

/** Lengan panjang: salinan kulit lengan yang digembungkan, ikut bergerak dengan kerangka */
export function sleeves(scene, keep, material, inflate, bones) {
  const skins = []
  const made = []
  scene.traverse((o) => {
    if (o.isSkinnedMesh && /^Wolf3D_(Body|Skin)$/.test(o.material.name)) skins.push(o)
  })
  for (const src of skins) {
    const g = src.geometry
    const { skinIndex, skinWeight, normal, position } = g.attributes
    const inArm = (i) => {
      let best = 0
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k
      return bones.test(src.skeleton.bones[skinIndex.getComponent(i, best)].name)
    }
    const index = g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i)
    const picked = []
    for (let i = 0; i < index.length; i += 3) {
      const tri = index.slice(i, i + 3)
      if (tri.every(inArm)) picked.push(...tri)
    }
    if (!picked.length) continue
    const geo = keep(g.clone())
    geo.setIndex(picked)
    geo.morphAttributes = {}
    const p = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      p[i * 3] = position.getX(i) + normal.getX(i) * inflate
      p[i * 3 + 1] = position.getY(i) + normal.getY(i) * inflate
      p[i * 3 + 2] = position.getZ(i) + normal.getZ(i) * inflate
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const mesh = new THREE.SkinnedMesh(geo, material)
    mesh.position.copy(src.position)
    mesh.quaternion.copy(src.quaternion)
    mesh.scale.copy(src.scale)
    src.parent.add(mesh)
    mesh.updateMatrixWorld(true)
    mesh.bind(src.skeleton, src.bindMatrix)
    made.push(mesh)
  }
  return made
}

/** Fungsi (x, y) → z permukaan depan baju pada pose dasar */
function frontSurface(scene, materialName) {
  const pts = []
  const v = new THREE.Vector3()
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || o.material.name !== materialName) return
    for (let i = 0; i < o.geometry.attributes.position.count; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld)
      if (Math.abs(v.x) < 0.25) pts.push(v.clone())
    }
  })
  return (x, y) => {
    let z = 0
    for (let r = 0.025; r < 0.2; r += 0.025) {
      let found = false
      for (const p of pts) {
        if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && (!found || p.z < z)) {
          z = p.z
          found = true
        }
      }
      if (found) return z
    }
    return z
  }
}

/** Panel kain yang mengikuti lengkung dada, antara tepi xa(y) dan xb(y) */
function panel(front, top, bottom, xa, xb, offset, rows = 14, cols = 6) {
  const verts = []
  const index = []
  for (let r = 0; r <= rows; r++) {
    const y = THREE.MathUtils.lerp(top, bottom, r / rows)
    for (let k = 0; k <= cols; k++) {
      const x = THREE.MathUtils.lerp(xa(y), xb(y), k / cols)
      verts.push(x, y, front(x, y) - offset)
      if (r < rows && k < cols) {
        const a = r * (cols + 1) + k
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
