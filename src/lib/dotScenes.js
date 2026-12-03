import { TOTAL, FIRST, dateOf } from './days'

/** Bentuk-bentuk yang disusun titik: posisi, ukuran, dan warna untuk TOTAL titik */
export const INK = [0.36, 0.05, 0.13]
export const ACCENT = [0.91, 0.34, 0.11]
const BLUSH = [0.98, 0.85, 0.81]
const NIGHT = [0.1, 0.02, 0.04]
const DISPLAY = '"Young Serif"'

const blank = (box) => ({ cx: box ? box.x + box.w / 2 : 0, cy: box ? box.y + box.h / 2 : 0, flat: !box, pos: new Float32Array(TOTAL * 2), size: new Float32Array(TOTAL), col: new Float32Array(TOTAL * 3) })
function put(sc, i, x, y, size, color) {
  sc.pos[i * 2] = x
  sc.pos[i * 2 + 1] = y
  sc.size[i] = size
  sc.col.set(color, i * 3)
}

/** Foto: kisi sebanyak jumlah hari, warna diambil dari gambar */
export function portrait(img, crop, box, relief = 0) {
  const sc = blank(relief ? box : null)
  if (relief) sc.z = new Float32Array(TOTAL)
  const ratio = box.h > 0 ? box.w / box.h : 1
  const cols = Math.max(1, Math.ceil(Math.sqrt(TOTAL * ratio)))
  const rows = Math.ceil(TOTAL / cols)
  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const ctx = c.getContext('2d', { willReadFrequently: true })
  let sw = crop.w * img.naturalWidth
  let sh = sw / ratio
  if (sh > img.naturalHeight) {
    sh = img.naturalHeight
    sw = sh * ratio
  }
  const sx = Math.max(0, Math.min(img.naturalWidth - sw, crop.x * img.naturalWidth - sw / 2))
  const sy = Math.max(0, Math.min(img.naturalHeight - sh, crop.y * img.naturalHeight - sh / 2))
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows)
  const d = ctx.getImageData(0, 0, cols, rows).data
  const px = box.w / cols
  const py = box.h / rows
  for (let i = 0; i < TOTAL; i++) {
    const cx = i % cols
    const cy = Math.floor(i / cols)
    const k = (cy * cols + cx) * 4
    put(sc, i, box.x + (cx + 0.5) * px, box.y + (cy + 0.5) * py, Math.min(px, py) * 0.95, [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255])
    // Bagian terang menonjol ke depan
    if (relief) sc.z[i] = -((d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) / 255 - 0.45) * relief
  }
  return sc
}

/** Kalender: satu blok 7 × 53 per tahun, terisi sesuai progres gulir */
export function calendarGeometry(box) {
  const firstYear = new Date(FIRST).getUTCFullYear()
  const years = dateOf(TOTAL - 1).getUTCFullYear() - firstYear + 1
  const pitch = Math.min(box.w / 54, box.h / (years * 8.4))
  return { firstYear, years, pitch, x: box.x + (box.w - pitch * 53) / 2, y: box.y + (box.h - pitch * years * 8.4) / 2 }
}
export function calendar(box) {
  const sc = blank(box)
  const g = calendarGeometry(box)
  for (let i = 0; i < TOTAL; i++) {
    const d = dateOf(i)
    const y = d.getUTCFullYear()
    const jan1 = new Date(Date.UTC(y, 0, 1))
    const day = Math.round((d - jan1) / 86400000) + ((jan1.getUTCDay() + 6) % 7) // pekan mulai Senin
    const edge = i === 0 || i === TOTAL - 1
    put(sc, i, g.x + Math.floor(day / 7) * g.pitch, g.y + ((y - g.firstYear) * 8.4 + (day % 7)) * g.pitch, g.pitch * (edge ? 1.6 : 0.78), edge ? ACCENT : INK)
  }
  sc.fills = true
  return sc
}

/** Titik-titik kisi di dalam tulisan; `n` titik pada kanvas W × H */
function inkSpots(lines, n, W, H) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.textBaseline = 'alphabetic'
  ctx.font = `100px ${DISPLAY}`
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width))
  const fs = Math.min((W * 0.97 * 100) / widest, (H * 0.94) / lines.length)
  ctx.font = `${fs}px ${DISPLAY}`
  const block = fs * lines.length
  lines.forEach((l, k) => {
    const m = ctx.measureText(l)
    ctx.fillText(l, (W - m.width) / 2, (H - block) / 2 + fs * (k + 0.78))
  })
  const d = ctx.getImageData(0, 0, W, H).data
  const collect = (p) => {
    const out = []
    for (let x = p / 2; x < W; x += p) for (let y = p / 2; y < H; y += p) if (d[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) out.push([x, y])
    return out
  }
  let lo = 0.8
  let hi = 60
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2
    if (collect(mid).length >= n) lo = mid
    else hi = mid
  }
  const spots = collect(lo)
  return { spots: Array.from({ length: n }, (_, i) => spots[Math.floor((i / n) * spots.length)]), pitch: lo }
}

/** Tulisan apa pun, dibungkus agar muat */
export function lettering(text, box, color, perLine = 11) {
  const words = text.trim().split(/\s+/)
  const lines = ['']
  for (const word of words) {
    const last = lines[lines.length - 1]
    if (last && (last + ' ' + word).length > perLine) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  const W = 800
  const H = Math.round((W * box.h) / box.w)
  const { spots, pitch } = inkSpots(lines, TOTAL, W, H)
  const scale = box.w / W
  const sc = blank(box)
  sc.z = new Float32Array(TOTAL)
  spots.forEach((p, i) => (sc.z[i] = Math.sin(p[0] * 0.012) * 40))
  spots.forEach(([x, y], i) => put(sc, i, box.x + x * scale, box.y + y * scale, Math.max(1.6, pitch * scale * 0.86), color))
  return sc
}

/** Dua cincin tertaut, berputar di ruang */
function rings(box) {
  const sc = blank(box)
  sc.spin = true
  sc.fog = NIGHT
  sc.z = new Float32Array(TOTAL)
  const R = Math.min(box.w * 0.27, box.h * 0.34)
  sc.depth = R * 1.5
  for (let i = 0; i < TOTAL; i++) {
    const first = i % 2 === 0
    const a = ((i * 2.399963) % (Math.PI * 2))
    const b = i * 0.7548 * Math.PI * 2
    const tube = R * 0.1
    const r = R + tube * Math.cos(b)
    const off = first ? -R * 0.56 : R * 0.56
    // Cincin pertama tegak, cincin kedua rebah: saling melewati lubangnya
    const x = r * Math.cos(a) + off
    const u = r * Math.sin(a)
    const v = tube * Math.sin(b)
    const tilt = 0.5
    const [y0, z0] = first ? [u, v] : [v, u]
    put(sc, i, sc.cx + x, sc.cy + y0 * Math.cos(tilt) - z0 * Math.sin(tilt), 3.4, first ? BLUSH : ACCENT)
    sc.z[i] = y0 * Math.sin(tilt) + z0 * Math.cos(tilt)
  }
  return sc
}

/** Jam: tiap digit punya jatah titik tetap, jadi hanya digit yang berubah yang bergerak */
const digits = new Map()
function digit(ch, n) {
  const key = `${ch}:${n}`
  if (!digits.has(key)) digits.set(key, inkSpots([ch], n, 300, 420))
  return digits.get(key)
}
export function clock(dayText, time, box) {
  const sc = blank(box)
  const cells = []
  const topH = box.h * 0.52
  const dw = Math.min(box.w / dayText.length, topH * 0.72)
  ;[...dayText].forEach((ch, k) => cells.push([ch, box.x + (box.w - dw * dayText.length) / 2 + k * dw, box.y, dw, topH, ACCENT]))
  const groups = time.split(':')
  const tw = box.w / 7
  groups.forEach((g, k) => [...g].forEach((ch, q) => cells.push([ch, box.x + k * tw * 2.5 + q * tw, box.y + box.h * 0.6, tw, box.h * 0.34, BLUSH])))
  const per = Math.floor(TOTAL / cells.length)
  for (let i = 0; i < TOTAL; i++) {
    const [ch, x, y, cw, chh, color] = cells[Math.min(cells.length - 1, Math.floor(i / per))]
    const k = Math.min(per, i % per)
    const { spots, pitch } = digit(ch, per)
    const s = Math.min(cw / 300, chh / 420)
    const [px, py] = spots[k % spots.length]
    put(sc, i, x + (cw - 300 * s) / 2 + px * s, y + (chh - 420 * s) / 2 + py * s, Math.max(1.7, pitch * s * 0.9), color)
  }
  return sc
}

/** Pita 7 titik di tepi layar */
function ribbon(w, h) {
  const sc = blank()
  const rows = Math.ceil(TOTAL / 7)
  const gap = Math.min(4, w / 110)
  for (let i = 0; i < TOTAL; i++) put(sc, i, w - 14 - (i % 7) * gap, (Math.floor(i / 7) / rows) * h, gap * 0.55, ACCENT)
  return sc
}

/** Semua hari menyatu menjadi satu titik */
function single(box) {
  const sc = blank()
  for (let i = 0; i < TOTAL; i++) put(sc, i, box.x + box.w / 2, box.y + box.h / 2, i === TOTAL - 1 ? Math.min(230, box.w * 0.5) : 2, BLUSH)
  return sc
}

/** Area gambar: kanan di layar lebar, atas di HP */
export function stageBox(w, h) {
  return w > 820 ? { x: w * 0.46, y: h * 0.1, w: w * 0.47, h: h * 0.8 } : { x: 22, y: 58, w: w - 44, h: h * 0.44 }
}
/** Area tulisan raksasa: selebar layar, di bawah */
const wideBox = (w, h) => (w > 820 ? { x: w * 0.05, y: h * 0.46, w: w * 0.9, h: h * 0.46 } : stageBox(w, h))
/** Bingkai foto galeri (3:4), bergantian kiri dan kanan di layar lebar */
export function photoBox(k, w, h) {
  const ph = w > 820 ? h * 0.84 : Math.min(h * 0.74, (w - 44) / 0.75)
  const pw = ph * 0.75
  const x = w > 820 ? (k % 2 ? w * 0.9 - pw : w * 0.1) : (w - pw) / 2
  return { x, y: (h - ph) / 2, w: pw, h: ph }
}

export function buildScenes({ w, h, hero, crop, guest, couple, dateText, countdown, images }) {
  const box = stageBox(w, h)
  const wide = wideBox(w, h)
  const line = w > 820 ? 18 : 11
  const whole = { x: 0.5, y: 0.5, w: 1 }
  return [
    portrait(hero, crop, box, 170),
    lettering(guest, wide, NIGHT, line),
    calendar(box),
    rings(box),
    lettering(dateText, wide, INK, line),
    clock(countdown.days, countdown.time, box),
    ...images.map((img, k) => portrait(img, whole, photoBox(k, w, h))),
    ribbon(w, h),
    single(box),
    lettering(couple, wide, BLUSH, line),
  ]
}
export const SCENE = { calendar: 2, clock: 5, photos: 6 }

/** Warna latar & tulisan tiap adegan; foto memakai warna dominannya sendiri */
const DARK = { bg: [59, 7, 22], ink: [252, 233, 228] }
const FIRE = { bg: [232, 87, 28], ink: [42, 6, 16] }
const WHITE = { bg: [253, 253, 252], ink: [92, 13, 33] }
export function themes(images) {
  const photo = (img) => {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return { bg: [d[0] * 0.5, d[1] * 0.5, d[2] * 0.5], ink: [252, 240, 236] }
  }
  return [DARK, FIRE, WHITE, { bg: [26, 5, 11], ink: DARK.ink }, { bg: [246, 201, 194], ink: WHITE.ink }, DARK, ...images.map(photo), { bg: [20, 5, 9], ink: DARK.ink }, FIRE, FIRE]
}
