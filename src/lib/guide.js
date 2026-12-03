import { store } from '../store'
import { corridorPanels, weddingLayout } from '../data/museumLayout'

/** Mode dipandu: tamu diantar berhenti di tiap panel lorong, lalu ke mempelai */
export const stops = [
  ...corridorPanels.map((p) => ({
    x: 0,
    z: p.z + 3.1,
    title: p.title,
    lines: p.lines,
    // Kamera agak jauh di depan tulisan lampu agar terbaca utuh
    focus: { pos: [0, 1.45, p.z + 4.3], look: [0, 2.15, p.z] },
  })),
  { x: 0, z: weddingLayout.photoSpot.z + 1.2, title: 'Pelaminan', lines: ['Maju sedikit untuk menyapa dan berfoto bersama mempelai.', 'Ruang kiri berisi foto perjalanan, ruang kanan tempat resepsi.'] },
]

export const startGuide = () => store.set((s) => ({ guide: { i: 0, arrived: false }, spawnRequest: s.spawnRequest + 1, seated: false, booth: false }))
export const stopGuide = () => store.set({ guide: null })
export function nextStop() {
  const { guide } = store.get()
  if (!guide) return
  store.set({ guide: guide.i + 1 < stops.length ? { i: guide.i + 1, arrived: false } : null })
}
export const arriveStop = () => store.set((s) => ({ guide: s.guide && { ...s.guide, arrived: true } }))
