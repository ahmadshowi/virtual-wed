import { photos } from '../data/photos'

/**
 * Unduh foto resolusi penuh diam-diam di latar belakang (satu per satu, prioritas rendah)
 * setelah museum siap, supaya modal foto langsung tampil tanpa menunggu.
 */
let started = false
export function preloadFullPhotos(delayMs = 2500) {
  if (started) return
  started = true
  const queue = photos.map((p) => p.src).filter((src, i, a) => src && a.indexOf(src) === i)
  const next = () => {
    const src = queue.shift()
    if (!src) return
    const img = new Image()
    img.fetchPriority = 'low'
    img.decoding = 'async'
    img.onload = img.onerror = () => setTimeout(next, 150)
    img.src = src
  }
  setTimeout(next, delayMs)
}
