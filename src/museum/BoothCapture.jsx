import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { store } from '../store'
import { exhibition } from '../data/exhibition'

/**
 * Jepretan photo booth: render satu frame lalu salin kanvas WebGL ke kartu foto
 * bergaya polaroid (judul, nama, tanggal). Hasil disimpan ke store.boothPhoto.
 */
export default function BoothCapture() {
  const { gl, scene, camera } = useThree()

  useEffect(() => {
    let last = store.get().boothShot
    return store.subscribe(() => {
      const { boothShot } = store.get()
      if (boothShot === last) return
      last = boothShot
      // Render & baca di task yang sama → buffer gambar masih utuh tanpa preserveDrawingBuffer
      gl.render(scene, camera)
      const src = gl.domElement
      const card = composeCard(src)
      store.set({ boothPhoto: card })
    })
  }, [gl, scene, camera])

  return null
}

function composeCard(src) {
  // Potong ke rasio 4:5 dari tengah, maks. 1080 px lebar
  const ratio = 4 / 5
  let sw = src.width
  let sh = src.height
  if (sw / sh > ratio) sw = sh * ratio
  else sh = sw / ratio
  const sx = (src.width - sw) / 2
  const sy = (src.height - sh) / 2
  const W = Math.min(1080, Math.round(sw))
  const H = Math.round(W / ratio)
  const pad = Math.round(W * 0.05)
  const foot = Math.round(W * 0.2)

  const c = document.createElement('canvas')
  c.width = W + pad * 2
  c.height = H + pad + foot
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f6f2ea'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(src, sx, sy, sw, sh, pad, pad, W, H)

  const names = exhibition.people.map((p) => p.name).join(' & ')
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
  ctx.fillStyle = '#1e1b17'
  ctx.textAlign = 'center'
  ctx.font = `600 ${Math.round(W * 0.07)}px "Cormorant Garamond", serif`
  ctx.fillText(exhibition.title, c.width / 2, H + pad + foot * 0.45)
  ctx.fillStyle = '#5d564d'
  ctx.font = `400 ${Math.round(W * 0.026)}px "DM Mono", monospace`
  ctx.fillText(`${names.toUpperCase()} · ${date.toUpperCase()}`, c.width / 2, H + pad + foot * 0.72)
  return c.toDataURL('image/jpeg', 0.9)
}
