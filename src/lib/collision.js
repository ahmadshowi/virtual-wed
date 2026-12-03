import { walls, benches, planters, weddingLayout, entertainment, corridorBanners, WALL_HEIGHT } from '../data/museumLayout.js'

/**
 * Collision ringan tanpa physics engine:
 *  - Semua penghalang adalah kotak sejajar sumbu (AABB).
 *  - Karakter = lingkaran di bidang XZ (kapsul vertikal).
 *  - Kamera = raycast terhadap AABB yang sama.
 * Untuk museum yang terdiri dari dinding lurus, ini cepat dan stabil.
 */

function boxFromCenter(x, z, w, d, h, y0 = 0) {
  return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y0, maxY: y0 + h }
}

export function buildColliders() {
  const list = []
  for (const w of walls) list.push({ ...boxFromCenter(w.x, w.z, w.w, w.d, w.height ?? WALL_HEIGHT, w.y0 ?? 0), kind: 'wall' })
  for (const b of benches) {
    const along = Math.abs(Math.sin(b.rotY)) > 0.5
    const L = b.length + 0.05
    const D = 0.6
    list.push({ ...boxFromCenter(b.x, b.z, along ? D : L, along ? L : D, 0.48), kind: 'furniture' })
  }
  for (const p of planters) list.push({ ...boxFromCenter(p.x, p.z, 0.75, 0.75, 1.6), kind: 'furniture' })
  const { stage, tables, tableRadius, cake } = weddingLayout
  list.push({ ...boxFromCenter(stage.x, stage.z, stage.w, stage.d, stage.h), kind: 'furniture' })
  for (const t of tables) list.push({ ...boxFromCenter(t.x, t.z, tableRadius * 1.8, tableRadius * 1.8, 0.8), kind: 'furniture' })
  list.push({ ...boxFromCenter(cake.x, cake.z, cake.size, cake.size, 1.6), kind: 'furniture' })
  // Meja penerima tamu + ruang di belakangnya (tempat penerima tamu berdiri) sampai dinding
  // Kain lorong: kotak tipis sepanjang kain yang miring
  for (const b of corridorBanners) list.push({ ...boxFromCenter(b.x, b.z, 0.98, 0.42, 3), kind: 'furniture' })
  const { desk, band } = entertainment
  for (const s of entertainment.signs) list.push({ ...boxFromCenter(s.x, s.z, 0.75, 0.75, 1.8), kind: 'furniture' })
  const back = 5.85
  list.push({ ...boxFromCenter((desk.x - desk.d / 2 + back) / 2, desk.z, back - (desk.x - desk.d / 2), desk.w + 0.2, desk.h), kind: 'furniture' })
  list.push({ ...boxFromCenter(band.x, band.z, band.w, band.d, 1.2), kind: 'furniture' })
  return list
}

export const colliders = buildColliders()

/**
 * Dorong lingkaran (x,z,r) keluar dari semua AABB.
 * Mengembalikan posisi terkoreksi (memodifikasi objek `pos`).
 */
export function resolveCircle(pos, r) {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false
    for (const c of colliders) {
      if (c.minY > 2) continue // di atas kepala (ambang pintu)
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX))
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ))
      let dx = pos.x - cx
      let dz = pos.z - cz
      const d2 = dx * dx + dz * dz
      if (d2 >= r * r) continue
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2)
        const push = r - d
        pos.x += (dx / d) * push
        pos.z += (dz / d) * push
      } else {
        // Pusat berada di dalam kotak: keluarkan lewat sisi terdekat
        const left = pos.x - c.minX
        const right = c.maxX - pos.x
        const top = pos.z - c.minZ
        const bottom = c.maxZ - pos.z
        const m = Math.min(left, right, top, bottom)
        if (m === left) pos.x = c.minX - r
        else if (m === right) pos.x = c.maxX + r
        else if (m === top) pos.z = c.minZ - r
        else pos.z = c.maxZ + r
      }
      moved = true
    }
    if (!moved) break
  }
  return pos
}

/**
 * Raycast dari `o` searah `dir` (ternormalisasi) hingga `maxDist`.
 * Mengembalikan jarak tumbukan terdekat (atau maxDist). `pad` memperbesar kotak
 * sedikit agar kamera tidak menempel di permukaan.
 */
export function raycastColliders(o, dir, maxDist, pad = 0.18) {
  let best = maxDist
  for (const c of colliders) {
    if (c.kind !== 'wall') continue
    const t = rayAABB(o, dir, c, pad)
    if (t !== null && t < best) best = t
  }
  return best
}

/** True bila lingkaran radius `r` bisa bergerak lurus dari `a` ke `b` (bidang XZ) tanpa menabrak penghalang */
export function pathClear(a, b, r) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len = Math.hypot(dx, dz)
  if (len < 1e-4) return true
  const o = { x: a.x, y: 0.3, z: a.z }
  const d = { x: dx / len, y: 0, z: dz / len }
  for (const c of colliders) {
    const t = rayAABB(o, d, c, r * 0.9)
    if (t !== null && t < len) return false
  }
  return true
}

function rayAABB(o, d, c, pad) {
  let tmin = 0
  let tmax = Infinity
  const axes = [
    ['x', c.minX - pad, c.maxX + pad],
    ['y', c.minY - pad, c.maxY + pad],
    ['z', c.minZ - pad, c.maxZ + pad],
  ]
  for (const [a, lo, hi] of axes) {
    const oa = o[a]
    const da = d[a]
    if (Math.abs(da) < 1e-8) {
      if (oa < lo || oa > hi) return null
    } else {
      let t1 = (lo - oa) / da
      let t2 = (hi - oa) / da
      if (t1 > t2) [t1, t2] = [t2, t1]
      tmin = Math.max(tmin, t1)
      tmax = Math.min(tmax, t2)
      if (tmin > tmax) return null
    }
  }
  return tmin
}
