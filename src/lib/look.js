import * as THREE from 'three'
import { SKINS, HAIRS, CLOTHES } from '../data/looks'
import { sleeves } from './weddingAttire'

const averages = new Map() // tekstur → warna rata-rata (linear)
/** Rata-rata warna tekstur; untuk kulit hanya piksel sewarna kulit (riasan & area kosong diabaikan) */
function averageColor(texture, skinOnly) {
  if (averages.has(texture)) return averages.get(texture)
  const N = 32
  const c = document.createElement('canvas')
  c.width = c.height = N
  const ctx = c.getContext('2d')
  ctx.drawImage(texture.image, 0, 0, N, N)
  const d = ctx.getImageData(0, 0, N, N).data
  const sum = [0, 0, 0]
  let n = 0
  for (let i = 0; i < d.length; i += 4) {
    if (skinOnly && !(d[i] > d[i + 1] && d[i + 1] > d[i + 2] && d[i] > 60)) continue
    for (let k = 0; k < 3; k++) sum[k] += d[i + k]
    n++
  }
  if (!n) return new THREE.Color(0.5, 0.5, 0.5)
  const color = new THREE.Color().setRGB(sum[0] / n / 255, sum[1] / n / 255, sum[2] / n / 255, THREE.SRGBColorSpace)
  averages.set(texture, color)
  return color
}

const clamp = THREE.MathUtils.clamp

/** Geser warna tekstur menuju `hex` tanpa menghilangkan detailnya */
function shift(material, hex, skinOnly = false) {
  const to = new THREE.Color(hex)
  if (!material.map) return material.color.copy(to)
  const avg = averageColor(material.map, skinOnly)
  const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  const base = clamp(lum(to) / Math.max(0.01, lum(avg)), 0.15, 3)
  // Rona boleh bergeser secukupnya saja agar tidak jadi kehijauan / kebiruan
  const k = (a, b) => clamp(a / Math.max(0.01, b), base * 0.8, base * 1.25)
  return material.color.setRGB(k(to.r, avg.r), k(to.g, avg.g), k(to.b, avg.b))
}

/**
 * Terapkan penampilan pada salinan model. `head` = tutup kepala yang sudah disiapkan
 * makeHeadwear (masih di pose dasar). Mengembalikan fungsi pembatal.
 */
export function wearLook(scene, look, headwear) {
  const [skin, hair, top, bottom, glasses, head] = look
  const undo = []
  const swap = (o, change) => {
    const before = o.material
    o.material = before.clone()
    change(o.material)
    undo.push(() => {
      o.material.dispose()
      o.material = before
    })
  }
  const plain = (hex) => (m) => {
    m.map = null
    m.metalness = 0
    m.metalnessMap = null
    m.roughnessMap = null
    m.roughness = 0.85
    m.color.set(hex)
  }
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.headwear) return
    const name = o.material.name
    if (skin && /^Wolf3D_(Skin|Body)$/.test(name)) swap(o, (m) => shift(m, SKINS[skin], true))
    else if (hair && name === 'Wolf3D_Hair') swap(o, (m) => shift(m, HAIRS[hair]))
    else if (top && name === 'Wolf3D_Outfit_Top') swap(o, plain(CLOTHES[top]))
    else if (bottom && name === 'Wolf3D_Outfit_Bottom') swap(o, plain(CLOTHES[bottom]))
    if ((name === 'Wolf3D_Glasses' && glasses) || (name === 'Wolf3D_Hair' && head && headwear.hidesHair)) {
      o.visible = false
      undo.push(() => (o.visible = true))
    }
  })
  headwear.meshes.forEach((m) => (m.visible = !!head))
  headwear.hood?.color.set(CLOTHES[bottom] || '#d9cdb8')
  headwear.cover?.color.set(CLOTHES[top] || '#4d3440')
  return () => undo.reverse().forEach((f) => f())
}

/** Siapkan peci / hijab pada salinan model di pose dasar (disembunyikan sampai dipakai) */
export function makeHeadwear(scene) {
  scene.updateMatrixWorld(true)
  let hairMesh = null
  const headMesh = findHead(scene)
  scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === 'Wolf3D_Hair') hairMesh = o
  })
  const male = !!scene.getObjectByName('Wolf3D_Glasses') || !!findMaterial(scene, 'Wolf3D_Outfit_Bottom')
  return male ? makePeci(scene, headMesh, hairMesh) : makeHijab(scene, headMesh)
}

const findMaterial = (scene, name) => {
  let found = null
  scene.traverse((o) => o.isMesh && o.material.name === name && (found = o))
  return found
}
function worldBox(mesh) {
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld))
  return box
}
const topOf = (mesh) => worldBox(mesh).max.y

function makePeci(scene, headMesh, hairMesh) {
  const box = worldBox(hairMesh ?? headMesh)
  const size = box.getSize(new THREE.Vector3())
  const mat = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.95 })
  const geo = new THREE.CylinderGeometry(0.93, 1, 1, 40).scale((size.x / 2) * 1.04, 0.095, (size.z / 2) * 1.03)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set((box.min.x + box.max.x) / 2, box.max.y - 0.028, (box.min.z + box.max.z) / 2 + 0.004)
  mesh.rotation.x = 0.1
  attach(scene, mesh, 'Head')
  return { meshes: [mesh], hidesHair: false, dispose: () => (geo.dispose(), mat.dispose()) }
}

/** Kulit kepala = mesh kulit tertinggi */
export function findHead(scene) {
  let head = null
  scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === 'Wolf3D_Skin' && (!head || topOf(o) > topOf(head))) head = o
  })
  return head
}

/** Kain hijab: cangkang halus di sekeliling kepala dengan bukaan wajah, ditambah kain di bahu */
export function hijabCloth(scene, headMesh, hood, keep) {
  const box = worldBox(headMesh)
  const center = box.getCenter(new THREE.Vector3())
  const eyeYs = []
  let teethY = 0
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    if (o.material.name === 'Wolf3D_Eye') eyeYs.push(worldBox(o).getCenter(new THREE.Vector3()).y)
    if (o.material.name === 'Wolf3D_Teeth') teethY = worldBox(o).getCenter(new THREE.Vector3()).y
  })
  const eyeY = (eyeYs[0] + eyeYs[1]) / 2
  const y0 = eyeY - 0.005
  const radius = new THREE.Vector3(0.112, box.max.y - y0 + 0.016, (box.max.z - box.min.z) / 2 + 0.012)
  // Bukaan wajah: elips di depan (-Z), dari dahi sampai dagu
  const faceY = (eyeY + teethY) / 2 + 0.004 - y0
  const ry = (eyeY - teethY) * 1.2
  const rx = 0.068
  const shell = new THREE.SphereGeometry(1, 72, 54)
  const sp = shell.attributes.position
  const open = []
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i) * radius.x
    const y = sp.getY(i) * radius.y
    sp.setXYZ(i, x, y, sp.getZ(i) * radius.z)
    open[i] = sp.getZ(i) < 0 && (x / rx) ** 2 + ((y - faceY) / ry) ** 2 < 1
  }
  const all = shell.index.array
  const picked = []
  for (let i = 0; i < all.length; i += 3) if (!open[all[i]] && !open[all[i + 1]] && !open[all[i + 2]]) picked.push(all[i], all[i + 1], all[i + 2])
  shell.setIndex(picked)
  shell.computeVertexNormals()
  const shellMesh = new THREE.Mesh(keep(shell), hood)
  shellMesh.position.set(center.x, y0, center.z)
  attach(scene, shellMesh, 'Head')

  const neck = scene.getObjectByName('Neck').getWorldPosition(new THREE.Vector3())
  const drapeGeo = new THREE.LatheGeometry(
    new THREE.SplineCurve([[0.09, 0.1], [0.098, 0.05], [0.128, 0], [0.18, -0.06], [0.2, -0.14], [0.2, -0.22]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(18),
    64,
  )
  const dp = drapeGeo.attributes.position
  for (let i = 0; i < dp.count; i++) {
    const k = clamp((0.05 - dp.getY(i)) / 0.3, 0, 1)
    const a = Math.atan2(dp.getX(i), dp.getZ(i))
    const f = 1 + Math.sin(a * 7 + 1) * 0.03 * k + Math.sin(a * 13) * 0.015 * k
    dp.setXYZ(i, dp.getX(i) * f, dp.getY(i), dp.getZ(i) * f * (1 - 0.36 * k))
  }
  drapeGeo.computeVertexNormals()
  const drape = new THREE.Mesh(keep(drapeGeo), hood)
  drape.position.copy(neck)
  attach(scene, drape, 'Spine2')

  return { meshes: [shellMesh, drape], center: new THREE.Vector3(center.x, y0, center.z), radius }
}

/** Hijab tamu: kain kepala beserta lengan & celana panjang */
function makeHijab(scene, headMesh) {
  const hood = new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.95, side: THREE.DoubleSide })
  const cover = new THREE.MeshStandardMaterial({ color: '#4d3440', roughness: 0.9, side: THREE.DoubleSide })
  const trash = [hood, cover]
  const keep = (x) => (trash.push(x), x)
  const { meshes } = hijabCloth(scene, headMesh, hood, keep)
  for (const m of [...sleeves(scene, keep, cover, 0.012, /^(Left|Right)(Arm|ForeArm)$/), ...sleeves(scene, keep, cover, 0.024, /^(Left|Right)(UpLeg|Leg)$/)]) {
    m.userData.headwear = true
    m.visible = false
    m.frustumCulled = false
    meshes.push(m)
  }
  return { meshes, hood, cover, hidesHair: true, dispose: () => trash.forEach((x) => x.dispose()) }
}

function attach(scene, mesh, boneName) {
  mesh.userData.headwear = true
  mesh.visible = false
  mesh.castShadow = true
  scene.add(mesh)
  mesh.updateMatrixWorld(true)
  scene.getObjectByName(boneName).attach(mesh)
}
