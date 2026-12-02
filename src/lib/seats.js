import * as THREE from 'three'
import { benches } from '../data/museumLayout'
import { isSpotTaken } from './net'

/**
 * Titik duduk di bangku (dipakai pemain & pasangan).
 * Dudukan bangku ±0.55 m dalamnya (lihat Furniture.jsx); karakter duduk menghadap keluar
 * dari sisi bangku tempat ia berdiri.
 */
export const SEAT_HALF_DEPTH = 0.275
export const SEAT_REACH = 0.8 // jarak maksimum dari tepi bangku untuk bisa duduk
export const SEAT_TIME = 0.45 // durasi transisi duduk/berdiri (detik)
const SEAT_IN = 0.05 // pinggul sedikit di depan garis tengah dudukan
const STAND_OUT = SEAT_HALF_DEPTH + 0.39 // titik berdiri: tepi bangku + radius kapsul + jeda
const PARTNER_GAP = 0.72 // jarak antar-pinggul saat duduk berdua

/** Titik duduk pada bangku `bench`, sisi `side` (±1), posisi sepanjang bangku `sx` */
export function seatOn(bench, side, sx) {
  const c = Math.cos(bench.rotY)
  const sn = Math.sin(bench.rotY)
  const toWorld = (z) => new THREE.Vector3(bench.x + sx * c + z * sn, 0, bench.z - sx * sn + z * c)
  return {
    bench,
    side,
    sx,
    key: `${bench.id}:${side}`,
    seatPos: toWorld(side * SEAT_IN),
    standPos: toWorld(side * STAND_OUT),
    // model menghadap -Z pada rotasi 0 → arah hadap = normal sisi bangku
    seatFacing: Math.atan2(-side * sn, -side * c),
  }
}

/** Bangku terdekat yang bisa diduduki dari posisi `pos`, atau null */
export function findSeat(pos) {
  let best = null
  let bestEdge = Infinity
  for (const b of benches) {
    const c = Math.cos(b.rotY)
    const sn = Math.sin(b.rotY)
    const dx = pos.x - b.x
    const dz = pos.z - b.z
    const lx = dx * c - dz * sn // sepanjang bangku
    const lz = dx * sn + dz * c // melintang bangku
    if (Math.abs(lx) > b.length / 2 + 0.1) continue
    const edge = Math.abs(lz) - SEAT_HALF_DEPTH
    if (edge > SEAT_REACH || edge > bestEdge) continue
    const lim = b.length / 2 - 0.35
    const seat = seatOn(b, Math.sign(lz) || 1, THREE.MathUtils.clamp(lx, -lim, lim))
    if (isSpotTaken(seat.seatPos)) continue // sudah diduduki pemain lain
    best = seat
    bestEdge = edge
  }
  return best
}

/** Dudukan di sebelah `seat` untuk pasangan (pada bangku & sisi yang sama) */
export function seatBeside(seat) {
  const lim = seat.bench.length / 2 - 0.35
  const sx = seat.sx + PARTNER_GAP <= lim ? seat.sx + PARTNER_GAP : seat.sx - PARTNER_GAP
  return seatOn(seat.bench, seat.side, THREE.MathUtils.clamp(sx, -lim, lim))
}

const smoothstep = (t) => t * t * (3 - 2 * t)

/**
 * Satu langkah transisi duduk/berdiri. `s` = state karakter ({ pos, facing, sit }).
 * sit.mode: 'in' (menuju dudukan) → 'seated' → 'out' (berdiri) → s.sit = null.
 */
export function stepSit(s, dt) {
  const sit = s.sit
  sit.t = Math.min(1, sit.t + dt / SEAT_TIME)
  const e = smoothstep(sit.t)
  if (sit.mode === 'in') {
    s.pos.lerpVectors(sit.from, sit.seatPos, e)
    const diff = Math.atan2(Math.sin(sit.seatFacing - sit.f0), Math.cos(sit.seatFacing - sit.f0))
    s.facing = sit.f0 + diff * e
    if (sit.t >= 1) sit.mode = 'seated'
  } else if (sit.mode === 'out') {
    s.pos.lerpVectors(sit.from, sit.standPos, e)
    if (sit.t >= 1) s.sit = null
  }
}

export const sitStart = (s, seat) => ({ mode: 'in', t: 0, from: s.pos.clone(), f0: s.facing, ...seat })
export const sitEnd = (s) => ({ ...s.sit, mode: 'out', t: 0, from: s.pos.clone(), f0: s.facing })
