import { store } from '../store'
import { corridorPanels, weddingLayout } from '../data/museumLayout'

/** Mode dipandu: tamu diantar berhenti di tiap panel lorong, lalu ke mempelai */
export const stops = [
  ...corridorPanels.map((p) => {
    const nx = Math.sin(p.ry)
    const nz = Math.cos(p.ry)
    return {
      x: p.x + nx * 1.25,
      z: p.z + nz * 1.25,
      title: p.title,
      lines: p.lines,
      // Kamera tepat di depan papan
      focus: { pos: [p.x + nx * 1.6, 1.52, p.z + nz * 1.6], look: [p.x, 1.45, p.z] },
    }
  }),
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
