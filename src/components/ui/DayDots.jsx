import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createDots } from '../../lib/dots'
import { buildScenes, themes, calendarGeometry, clock, lettering, photoBox, stageBox, SCENE, ACCENT } from '../../lib/dotScenes'
import { TOTAL, describe } from '../../lib/days'

const load = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/** Kanvas titik di belakang undangan; bentuknya mengikuti gulir wadah `scroller` */
const DayDots = forwardRef(function DayDots({ scroller, cover, gallery, crop, guest, couple, dateText, countdown, onCount, onDay }, ref) {
  const canvas = useRef()
  const api = useRef(null)
  const [years, setYears] = useState(null)
  const [labels, setLabels] = useState(false)
  const [tip, setTip] = useState(null)

  useImperativeHandle(ref, () => ({
    wave: (x, y, power) => api.current?.dots.wave(x, y, power),
    gravity: () => api.current && (api.current.dots.state.gravityUntil = api.current.dots.state.time + 2.6),
    write: (text) => api.current?.write(text),
    stats: () => api.current && { ms: api.current.dots.state.ms, fps: api.current.fps },
  }))

  useEffect(() => {
    const el = canvas.current
    const box = scroller.current
    let dots = null
    try {
      dots = createDots(el, TOTAL)
    } catch {
      /* tanpa WebGL undangan tetap terbaca */
    }
    if (!dots) {
      box.classList.add('no-dots')
      return
    }
    const st = dots.state
    st.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (st.still) st.reveal = TOTAL
    let alive = true
    let frame = 0
    let last = 0
    let started = 0
    let target = 0
    let images = null
    let palette = null
    let second = -1
    let overrideTimer = 0
    let fired = false
    const tools = { dots, fps: 60 }
    api.current = tools

    const measure = () => {
      const vh = box.clientHeight
      const sections = [...box.querySelectorAll('[data-scene]')]
      let p = 0
      sections.forEach((s, i) => {
        const r = s.getBoundingClientRect()
        if (i > 0) {
          // Bentuk berganti selama bagian berikutnya naik dari bawah layar
          const k = (vh * 0.95 - r.top) / (vh * 0.75)
          if (k > 0) p = i - 1 + Math.min(1, k)
        }
        if (i === SCENE.calendar) {
          const span = r.height - vh * 1.15
          st.fill = Math.max(0, Math.min(1, -r.top / Math.max(1, span)))
          onDay(Math.round(st.fill * (TOTAL - 1)))
        }
        const img = s.querySelector('.days__frame img')
        if (img) img.classList.toggle('is-sharp', r.top < vh * 0.06 && r.top > -(r.height - vh * 0.9))
      })
      target = p
      // Kembang api saat nama terakhir tersusun
      const end = p > sections.length - 1.04 && sections.length > 3
      if (end && !fired && !st.still) {
        const w = window.innerWidth
        const h = window.innerHeight
        ;[0, 450, 900, 1500].forEach((ms, k) => setTimeout(() => alive && dots.wave(w * [0.25, 0.72, 0.45, 0.6][k], h * [0.6, 0.55, 0.75, 0.65][k], 42000), 900 + ms))
      }
      fired = end
      setLabels(Math.abs(p - SCENE.calendar) < 0.12)
      setTip(null)
    }

    const tick = (now) => {
      frame = alive && !document.hidden ? requestAnimationFrame(tick) : 0
      const dt = Math.min(0.5, (now - (last || now - 16)) / 1000)
      last = now
      tools.fps += (1 / Math.max(dt, 0.001) - tools.fps) * 0.08
      if (images && st.reveal < TOTAL) {
        started ||= now
        const k = Math.min(1, (now - started) / 2800)
        st.reveal = TOTAL * (1 - Math.pow(1 - k, 2.2))
        onCount(Math.round(st.reveal))
      }
      st.progress = st.still ? Math.round(target) : st.progress + (target - st.progress) * (1 - Math.exp(-10 * dt))
      if (palette) {
        const p = Math.max(0, Math.min(palette.length - 1, st.progress))
        const a = palette[Math.floor(p)]
        const b = palette[Math.min(palette.length - 1, Math.ceil(p))]
        const raw = Math.max(0, Math.min(1, ((p % 1) - 0.25) / 0.5))
        const f = raw * raw * (3 - 2 * raw)
        const mix = (k) => `rgb(${[0, 1, 2].map((q) => Math.round(a[k][q] + (b[k][q] - a[k][q]) * f)).join(' ')})`
        box.style.setProperty('--sheet', mix('bg'))
        box.style.setProperty('--ink-d', mix('ink'))
      }
      const c = countdown()
      if (images && c.second !== second) {
        second = c.second
        if (Math.abs(st.progress - SCENE.clock) < 1.1) dots.setScene(SCENE.clock, clock(c.days, c.time, stageBox(window.innerWidth, window.innerHeight)))
      }
      dots.advance(dt)
    }
    const run = () => {
      last = 0
      if (!frame && alive && !document.hidden) frame = requestAnimationFrame(tick)
    }

    const layout = () => {
      if (!images) return
      const w = window.innerWidth
      const h = window.innerHeight
      // Jendela sempat berukuran nol (tab tersembunyi / sedang diubah): tunggu ukuran sungguhan
      if (w < 60 || h < 60) return
      dots.resize(w, h)
      st.compact = w <= 820
      dots.setScenes(buildScenes({ w, h, hero: images[0], crop, guest, couple, dateText, countdown: countdown(), images: images.slice(1) }))
      const g = calendarGeometry(stageBox(w, h))
      setYears(Array.from({ length: g.years }, (_, i) => ({ year: g.firstYear + i, x: g.x, y: g.y + (i * 8.4 + 3) * g.pitch })))
      box.querySelectorAll('.days__frame img').forEach((img, k) => {
        const b = photoBox(k, w, h)
        Object.assign(img.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
      })
      measure()
    }
    tools.layout = layout
    tools.write = (text) => {
      clearTimeout(overrideTimer)
      st.override = lettering(text.slice(0, 40), stageBox(window.innerWidth, window.innerHeight), ACCENT)
      overrideTimer = setTimeout(() => (st.override = null), 6000)
    }

    Promise.all([load(cover.src), ...gallery.map((p) => load(p.thumb || p.src)), Promise.race([document.fonts.load('80px "Young Serif"', 'Aa0123456789'), new Promise((r) => setTimeout(r, 1500))])])
      .then((all) => {
        if (!alive) return
        images = all.slice(0, -1)
        palette = themes(images.slice(1))
        layout()
        run()
      })
      .catch(() => box.classList.add('no-dots'))

    const onMove = (e) => {
      st.pointer = st.still ? null : [e.clientX, e.clientY]
      st.tiltTo = st.still ? [0, 0] : [(e.clientX / window.innerWidth - 0.5) * 0.7, (e.clientY / window.innerHeight - 0.5) * -0.45]
      if (Math.abs(st.progress - SCENE.calendar) < 0.1) {
        const i = dots.nearest(e.clientX, e.clientY, 10)
        setTip(i < 0 ? null : { text: describe(i), x: e.clientX, y: e.clientY })
      }
    }
    const onDown = (e) => {
      onMove(e)
      if (!st.still && !e.target.closest('button, a, input, label')) dots.wave(e.clientX, e.clientY, 15000)
    }
    const onUp = (e) => {
      if (e.pointerType !== 'touch') return
      st.pointer = null
      st.tiltTo = [0, 0]
    }
    const onLeave = () => {
      st.pointer = null
      st.tiltTo = [0, 0]
      setTip(null)
    }
    const grown = new MutationObserver(() => {
      layout()
      measure()
    })
    grown.observe(box, { childList: true })
    box.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', layout)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    document.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', run)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      clearTimeout(overrideTimer)
      grown.disconnect()
      box.removeEventListener('scroll', measure)
      window.removeEventListener('resize', layout)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', run)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <canvas ref={canvas} className="dots" aria-hidden="true" />
      <div className={`dots__years ${labels ? 'is-on' : ''}`} aria-hidden="true">
        {years?.map((y) => (
          <span key={y.year} style={{ left: y.x, top: y.y }}>
            {y.year}
          </span>
        ))}
      </div>
      {tip && (
        <div className="dots__tip" style={{ left: Math.min(tip.x, window.innerWidth - 250), top: tip.y }}>
          {tip.text}
        </div>
      )}
    </>
  )
})

export default DayDots
