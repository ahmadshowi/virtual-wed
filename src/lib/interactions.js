import { store } from '../store'
import { weddingLayout, entertainment } from '../data/museumLayout'
import { exhibition } from '../data/exhibition'
import { wedding } from '../data/wedding'

/** Objek yang bisa dipakai tamu (jaraknya dicek Player tiap 0.12 detik) */
export const interactables = [
  { id: 'couple', x: weddingLayout.stage.x, z: weddingLayout.photoSpot.z, reach: weddingLayout.photoSpot.reach },
  { id: 'bukutamu', x: entertainment.desk.x - 1.05, z: entertainment.desk.z, reach: 1.5 },
]
const byId = Object.fromEntries(interactables.map((it) => [it.id, it]))

/** Tulisan tombol untuk objek terdekat */
export function promptFor(id) {
  if (!id) return null
  if (id === 'couple') return { action: 'Foto bareng', title: coupleNames }
  if (id === 'bukutamu') return { action: 'Isi buku tamu', title: 'Penerima tamu' }
  return null
}

let greetIndex = 0
export const coupleNames = exhibition.people.map((p) => p.name).join(' & ')

export function interact(id) {
  if (id === 'bukutamu') {
    document.exitPointerLock?.()
    store.set({ rsvpOpen: true, guide: null })
    return
  }
  if (id !== 'couple') return
  // Berdiri di samping mempelai, lalu buka kamera
  document.exitPointerLock?.()
  const body = wedding.greetings[greetIndex++ % wedding.greetings.length]
  store.set((s) => ({ toast: { title: coupleNames, body, n: (s.toast?.n ?? 0) + 1 }, couplePose: s.couplePose + 1, booth: true, boothPhoto: null, guide: null }))
}
