import { store } from '../store'
import { weddingLayout, corridorPanels } from '../data/museumLayout'
import { exhibition } from '../data/exhibition'
import { wedding } from '../data/wedding'

/** Objek yang bisa dipakai tamu (jaraknya dicek Player tiap 0.12 detik) */
export const interactables = [
  { id: 'couple', x: weddingLayout.stage.x, z: weddingLayout.photoSpot.z, reach: weddingLayout.photoSpot.reach },
  ...corridorPanels.map((p) => ({ id: `papan-${p.id}`, x: p.x + Math.sin(p.ry) * 0.6, z: p.z + Math.cos(p.ry) * 0.6, reach: 1.3, title: p.title })),
]
const byId = Object.fromEntries(interactables.map((it) => [it.id, it]))

/** Tulisan tombol untuk objek terdekat */
export function promptFor(id) {
  if (!id) return null
  if (id === 'couple') return { action: 'Foto bareng', title: coupleNames }
  return { action: 'Baca lengkap', title: byId[id]?.title ?? '' }
}

let greetIndex = 0
export const coupleNames = exhibition.people.map((p) => p.name).join(' & ')

export function interact(id) {
  if (id.startsWith('papan-')) {
    document.exitPointerLock?.()
    store.set({ infoOpen: true })
    return
  }
  if (id !== 'couple') return
  // Berdiri di samping mempelai, lalu buka kamera
  document.exitPointerLock?.()
  const body = wedding.greetings[greetIndex++ % wedding.greetings.length]
  store.set((s) => ({ toast: { title: coupleNames, body, n: (s.toast?.n ?? 0) + 1 }, couplePose: s.couplePose + 1, booth: true, boothPhoto: null, guide: null }))
}
