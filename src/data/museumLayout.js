/**
 * Denah museum (satuan: meter, sumbu Y ke atas).
 *
 *   z = -12  ┌───────────────┬───────────────┬───────────────┐
 *            │  GALERI BARAT │   AULA UTAMA  │  GALERI TIMUR │
 *            │               │               │               │
 *            │      ║        ⌐   (lorong)    ⌐        ║      │
 *            │      ║                                 ║      │
 *            │      ║        ⌙               ⌙        ║      │
 *            │               │     spawn     │               │
 *   z = +12  └───────────────┴───────────────┴───────────────┘
 *         x = -18          x = -6          x = 6           x = 18
 *
 * Dinding didefinisikan sebagai kotak (pusat x,z + lebar w di sumbu X + dalam d di sumbu Z).
 * Kotak yang sama dipakai untuk render DAN collision, sehingga keduanya selalu cocok.
 */

import { exhibition } from './exhibition.js'
import { wedding, longDate, timeRange } from './wedding.js'

export const WALL_HEIGHT = 4.6
export const WALL_T = 0.3
/** Lorong masuk: dari titik datang (z 28) ke aula (z 12) */
export const CORRIDOR = { minX: -2, maxX: 2, minZ: 12, maxZ: 28, height: 3.2 }
export const ceilingAt = (z) => (z > 11.8 ? CORRIDOR.height : WALL_HEIGHT)
export const HALL = { minX: -18, maxX: 18, minZ: -12, maxZ: 12 }

const T = WALL_T
export const walls = [
  // Dinding luar
  { id: 'north', x: 0, z: -12, w: 36 + T, d: T },
  // Dinding selatan berlubang di tengah: pintu dari lorong masuk
  { id: 'south-w', x: -9.875, z: 12, w: 16.55, d: T },
  { id: 'south-e', x: 9.875, z: 12, w: 16.55, d: T },
  { id: 'south-top', x: 0, z: 12, w: 3.2, d: T, y0: CORRIDOR.height, height: WALL_HEIGHT - CORRIDOR.height },
  { id: 'lorong-w', x: -2.15, z: 20, w: T, d: 16, height: CORRIDOR.height },
  { id: 'lorong-e', x: 2.15, z: 20, w: T, d: 16, height: CORRIDOR.height },
  { id: 'lorong-ujung', x: 0, z: 28.15, w: 4.6, d: T, height: CORRIDOR.height },
  { id: 'west', x: -18, z: 0, w: T, d: 24 },
  { id: 'east', x: 18, z: 0, w: T, d: 24 },
  // Sekat dengan pintu selebar 4 m (z -2..2)
  { id: 'part-w-n', x: -6, z: -7, w: T, d: 10 },
  { id: 'part-w-s', x: -6, z: 7, w: T, d: 10 },
  { id: 'part-e-n', x: 6, z: -7, w: T, d: 10 },
  { id: 'part-e-s', x: 6, z: 7, w: T, d: 10 },
  // Dinding pamer berdiri bebas di tengah galeri samping
  { id: 'free-w', x: -12, z: 0, w: 0.4, d: 6, height: 3.4 },
  { id: 'free-e', x: 12, z: 0, w: 0.4, d: 6, height: 3.4 },
]

/** Zona lantai: material berbeda per ruangan */
export const floors = [
  { id: 'hall', material: 'marble', minX: -6, maxX: 6, minZ: -12, maxZ: 12 },
  { id: 'lorong', material: 'marble', minX: -2, maxX: 2, minZ: 12, maxZ: 28 },
  { id: 'west', material: 'oak', minX: -18, maxX: -6, minZ: -12, maxZ: 12 },
  { id: 'east', material: 'oak', minX: 6, maxX: 18, minZ: -12, maxZ: 12 },
]

/** Bangku (collider kotak) */
export const benches = [
  // Kursi tamu: tiga baris di kiri-kanan karpet, menghadap pelaminan
  ...[-6.4, -5, -3.6].flatMap((z, i) => [-1, 1].map((s) => ({ id: `bench-tamu-${i}-${s}`, x: s * 2.6, z, rotY: 0, length: 2.6 }))),
  { id: 'bench-west', x: -8.9, z: 0, rotY: Math.PI / 2, length: 2.2 },
  { id: 'bench-east', x: 8.9, z: 0, rotY: Math.PI / 2, length: 2.2 },
]


/** Tanaman pot di sudut (collider lingkaran disederhanakan jadi kotak) */
export const planters = [
  { id: 'plant-1', x: -16.9, z: -10.9 },
  { id: 'plant-2', x: 16.9, z: -10.9 },
  { id: 'plant-3', x: 5.2, z: 11.0 },
  { id: 'plant-4', x: -5.2, z: 11.0 },
]

/**
 * Lampu titik non-bayangan, satu per ruangan (cahaya pengisi hangat).
 * Jumlah lampu sengaja dibatasi: setiap lampu menambah biaya per piksel.
 */
export const roomLights = [
  { x: 0, z: 0, intensity: 30 },
  { x: -12, z: 0, intensity: 24 },
  { x: 12, z: 0, intensity: 24 },
  { x: 0, z: 24, intensity: 3.5 },
  { x: 0, z: 16, intensity: 3.5 },
]

/**
 * Info di lorong: lampu-lampu gantung menyusun tulisan pendek (`sign`) saat tamu mendekat.
 * Isi lengkapnya (`title`, `lines`) dibaca lewat tombol "Baca lengkap" dan mode dipandu.
 */
const people = exhibition.people
const clock = (iso) => timeRange({ start: iso, end: iso }).split(' ')[0]
export const corridorPanels = [
  { id: 'salam', z: 24.2, sign: ['Selamat datang'], title: 'Selamat datang', lines: [wedding.opening] },
  { id: 'mempelai', z: 20.6, sign: [people.map((p) => p.name).join(' & ')], title: people.map((p) => p.name).join(' & '), lines: people.flatMap((p) => [wedding.couple[p.id].fullName, wedding.couple[p.id].parents]) },
  ...wedding.events.map((e, i) => ({ id: e.id, z: 17 - i * 3.6, sign: [e.title, clock(e.start)], title: e.title, lines: [longDate(e.start), timeRange(e), e.venue, e.address] })),
]

/** Pernikahan: pelaminan (aula, dinding utara) & resepsi (galeri timur) */
export const weddingLayout = {
  stage: { x: 0, z: -10.5, w: 6.6, d: 2.6, h: 0.3 },
  hostZ: -9.75, // tempat mempelai berdiri
  photoSpot: { z: -8.75, reach: 1.7 }, // tamu berdiri di depan panggung untuk foto bareng
  aisle: { x: 0, w: 1.8, z0: -9.2, z1: 11 },
  aislePosts: [-6.4, -5, -3.6].flatMap((z) => [-1, 1].map((s) => ({ x: s * 1.08, z }))),
  tableRadius: 0.7,
  tables: [
    { id: 'meja-1', x: 12.4, z: 5.2 },
    { id: 'meja-2', x: 15.6, z: 5.6 },
    { id: 'meja-3', x: 15.4, z: -1.2 },
    { id: 'meja-4', x: 8.8, z: 6.6 },
    { id: 'meja-5', x: 9, z: -5.4 },
    { id: 'meja-6', x: 15.2, z: -6 },
  ],
  cake: { x: 11.6, z: -8.6, size: 1.1 },
  // Lentera kuningan (Poly Haven) di tepi lorong dan karpet
  lanterns: [
    ...[-7.9, -2, 1, 4, 7].flatMap((z) => [-1.15, 1.15].map((x) => [x, z])),
  ],
}

/**
 * Lorong: kain tipis menjuntai dari plafon, bergantian kiri-kanan, sedikit menghadap tamu yang datang.
 * Isinya foto (`photo` = id di photos.js, `line` = kutipan) atau tulisan (`kind`).
 */
const banner = (i, rest) => {
  const side = i % 2 ? -1 : 1 // mulai dari kanan
  return { id: `kain-${i}`, x: side * 1.5, z: 24.2 - i * 2.2, rotY: -side * 0.45, side, ...rest }
}
export const BANNER = { w: 1.1, h: 2.85, top: CORRIDOR.height - 0.08 }
export const corridorBanners = [
  { kind: 'welcome' },
  { photo: 'pantai-senja', line: 'Dari sekian banyak hari, kamu yang paling ingin kuulang.' },
  { kind: 'couple' },
  { photo: 'gurun-jingga', line: 'Pelan-pelan, kita jadi rumah.' },
  { kind: 'events' },
  { photo: 'konstelasi', line: 'Dan cerita ini baru dimulai.' },
].map((b, i) => banner(i, b))

/** Setelah lorong: meja penerima tamu di kanan (+X), panggung band di kiri (-X) */
export const entertainment = {
  desk: { x: 4.35, z: 8.4, w: 2.4, d: 0.72, h: 0.96 }, // w sepanjang Z, menghadap -X (ke karpet)
  board: { x: 5.83, z: 8.4, y: 2.8, w: 2.7, h: 2.1 }, // papan ucapan di sekat timur
  band: { x: -4.15, z: 8.4, w: 3.0, d: 4.0, h: 0.38 }, // w sepanjang X, menghadap +X
  // Papan nama ruang di atas easel, di depan pintu galeri kiri & kanan
  signs: [
    { id: 'west', x: -4.7, z: 2.9, rotY: 0.55, arrow: '←', sub: 'Perjalanan kami, dalam foto' },
    { id: 'east', x: 4.7, z: 2.9, rotY: -0.55, arrow: '→', sub: 'Hidangan & meja tamu' },
  ],
}

/** Titik mulai. yaw 0 = menghadap utara (-Z) */
export const spawn = { x: 0, z: 25.6, yaw: 0 }
