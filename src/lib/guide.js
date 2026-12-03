import { store } from '../store'
import { corridorPanels, weddingLayout, entertainment } from '../data/museumLayout'

/** Mode dipandu: tamu diantar berhenti di tiap panel lorong, lalu ke mempelai */
export const stops = [
  ...corridorPanels.map((p) => ({
    x: 0,
    z: p.z + 3.1,
    title: p.title,
    lines: p.lines,
  })),
  {
    x: 0.9,
    z: entertainment.desk.z,
    title: 'Buku tamu & hiburan',
    lines: ['Di kanan, meja penerima tamu: konfirmasi kehadiran dan tulis ucapan. Ucapan terbaru tampil di papan.', 'Di kiri, panggung hiburan.'],
  },
  { x: 0, z: weddingLayout.photoSpot.z + 1.2, title: 'Pelaminan', lines: ['Maju sedikit untuk menyapa dan berfoto bersama mempelai.', 'Memory Lane di kiri berisi foto perjalanan kami, Dine In di kanan tempat bersantap.'] },
]

export const startGuide = () => store.set((s) => ({ guide: { i: 0, arrived: false }, spawnRequest: s.spawnRequest + 1, seated: false, booth: false }))
export const stopGuide = () => store.set({ guide: null })
export function nextStop() {
  const { guide } = store.get()
  if (!guide) return
  store.set({ guide: guide.i + 1 < stops.length ? { i: guide.i + 1, arrived: false } : null })
}
export const arriveStop = () => store.set((s) => ({ guide: s.guide && { ...s.guide, arrived: true } }))
