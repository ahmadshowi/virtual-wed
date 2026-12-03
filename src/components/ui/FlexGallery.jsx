import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

const STEP_MS = 3400
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Galeri flex: foto berjajar sebagai bilah, yang aktif melebar. Berganti sendiri selama terlihat,
 * mengikuti kursor di laptop, bisa digeser kiri/kanan di HP. Foto aktif yang diketuk melebar jadi layar penuh
 * lewat View Transitions (tanpa dukungan browser: langsung tampil).
 */
export default function FlexGallery({ items }) {
  const [active, setActive] = useState(0)
  const [full, setFull] = useState(null)
  const [paused, setPaused] = useState(false)
  const [shown, setShown] = useState(false)
  const box = useRef()
  const swipe = useRef(null)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setShown(e.isIntersecting), { threshold: 0.35 })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!shown || paused || full !== null || still()) return
    const id = setTimeout(() => setActive((a) => (a + 1) % items.length), STEP_MS)
    return () => clearTimeout(id)
  }, [active, shown, paused, full, items.length])

  // Pindah lewat transisi tampilan bila didukung
  const morph = (fn) => (document.startViewTransition && !still() ? document.startViewTransition(() => flushSync(fn)) : fn())
  const open = (i) => morph(() => setFull(i))
  const close = () => morph(() => setFull(null))

  useEffect(() => {
    if (full === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') setFull((f) => (f + 1) % items.length)
      if (e.key === 'ArrowLeft') setFull((f) => (f - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full])

  const go = (d) => setActive((a) => (a + d + items.length) % items.length)

  return (
    <div
      ref={box}
      className={`flexg ${shown ? 'is-in' : ''}`}
      style={{ '--n': items.length, '--ms': `${STEP_MS}ms` }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = swipe.current
        swipe.current = null
        if (!s) return
        const dx = e.clientX - s.x
        const dy = e.clientY - s.y
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="flexg__row" role="list">
        {items.map((p, i) => (
          <button
            key={p.id}
            role="listitem"
            className={`flexg__item ${i === active ? 'is-active' : ''}`}
            style={{ '--i': i, viewTransitionName: full === i ? 'none' : i === active ? 'foto-aktif' : 'none' }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
            onClick={() => (i === active ? open(i) : setActive(i))}
            aria-label={i === active ? `Buka foto: ${p.title}` : `Tampilkan foto: ${p.title}`}
          >
            <img src={p.src} alt="" loading="lazy" draggable="false" />
            <span className="flexg__no">{String(i + 1).padStart(2, '0')}</span>
            <span className="flexg__title">{p.title}</span>
          </button>
        ))}
      </div>
      <div className="flexg__bar" aria-hidden="true">
        <i key={`${active}-${paused}-${shown}`} className={shown && !paused && full === null ? 'is-running' : ''} />
      </div>
      {full !== null && (
        <div className="flexg__full" role="dialog" aria-modal="true" aria-label={items[full].title} onClick={close}>
          <img src={items[full].src} alt={items[full].title} style={{ viewTransitionName: 'foto-aktif' }} />
          <p>{items[full].title}</p>
        </div>
      )}
    </div>
  )
}
