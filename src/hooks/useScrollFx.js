import { useEffect } from 'react'

/**
 * Satu loop untuk semua efek gulir. Menulis variabel CSS:
 *   --v    kecepatan gulir halus (-1..1) di wadah
 *   --p    0..1 selama elemen [data-p] melintasi layar
 *   --pin  0..1 selama bagian [data-pin] menempel
 */
export function useScrollFx(scroller, deps) {
  useEffect(() => {
    const box = scroller.current
    if (!box || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box?.querySelectorAll('[data-p]').forEach((e) => e.style.setProperty('--p', 0.5))
      return
    }
    let frame = 0
    let last = box.scrollTop
    let lastTime = 0
    let v = 0
    const clamp = (x) => Math.max(0, Math.min(1, x))
    const tick = (now) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.1, (now - (lastTime || now - 16)) / 1000)
      lastTime = now
      const y = box.scrollTop
      const raw = Math.max(-1, Math.min(1, (y - last) / Math.max(dt, 0.008) / 2600))
      last = y
      v += (raw - v) * (1 - Math.exp(-7 * dt))
      box.style.setProperty('--v', v.toFixed(4))
      const vh = box.clientHeight
      box.querySelectorAll('[data-p], [data-pin]').forEach((e) => {
        const r = e.getBoundingClientRect()
        if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return
        if (e.hasAttribute('data-p')) e.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(4))
        if (e.hasAttribute('data-pin')) e.style.setProperty('--pin', clamp(-r.top / Math.max(1, r.height - vh)).toFixed(4))
      })
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
