import { useEffect, useRef, useState } from 'react'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const GLYPHS = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** Teks teracak yang terbaca dari kiri ke kanan setiap kali masuk layar */
export function Scramble({ children }) {
  const text = String(children)
  const ref = useRef()
  const [shown, setShown] = useState(text)
  useEffect(() => {
    if (still()) return
    let id = 0
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id)
      if (!e.isIntersecting) return
      let k = 0
      id = setInterval(() => {
        k += 0.5
        setShown([...text].map((c, i) => (c === ' ' || i < k ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''))
        if (k > text.length) clearInterval(id)
      }, 30)
    })
    io.observe(ref.current)
    return () => {
      clearInterval(id)
      io.disconnect()
    }
  }, [text])
  return (
    <span ref={ref} className="scramble" aria-label={text}>
      <span aria-hidden="true">{shown}</span>
    </span>
  )
}

/** Angka odometer: tiap digit berputar di rodanya sendiri */
export function Odometer({ value }) {
  const chars = [...value]
  return (
    <span className="odo" aria-label={value}>
      {chars.map((c, i) => (
        // kunci dari kanan: roda satuan tetap roda satuan saat angkanya memanjang
        <span key={chars.length - i} className="odo__cell" aria-hidden="true">
          {/\d/.test(c) ? (
            <span className="odo__wheel" style={{ '--d': c }}>
              {'0123456789'.split('').map((d) => (
                <i key={d}>{d}</i>
              ))}
            </span>
          ) : (
            c
          )}
        </span>
      ))}
    </span>
  )
}

/** Tombol yang tertarik ke kursor */
export function Magnetic({ children, className, ...props }) {
  const move = (e) => {
    if (e.pointerType === 'touch') return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.28}px ${(e.clientY - r.top - r.height / 2) * 0.4}px`
  }
  return (
    <button {...props} className={className} onPointerMove={move} onPointerLeave={(e) => (e.currentTarget.style.translate = '0 0')}>
      {children}
    </button>
  )
}

/** Kartu yang miring dalam 3D mengikuti kursor, dengan kilau yang bergerak */
export function TiltCard({ children, className = '' }) {
  const move = (e) => {
    if (e.pointerType === 'touch') return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    const s = e.currentTarget.firstChild.style
    s.setProperty('--rx', `${(0.5 - y) * 22}deg`)
    s.setProperty('--ry', `${(x - 0.5) * 26}deg`)
    s.setProperty('--gx', `${x * 100}%`)
    s.setProperty('--gy', `${y * 100}%`)
  }
  const leave = (e) => {
    const s = e.currentTarget.firstChild.style
    s.setProperty('--rx', '0deg')
    s.setProperty('--ry', '0deg')
  }
  return (
    <div className={`tilt ${className}`} data-p onPointerMove={move} onPointerLeave={leave}>
      <div className="tilt__face">{children}</div>
    </div>
  )
}

/** Gambar yang terbuka lewat bilah-bilah tegak */
export function Slices({ src, alt, n = 9 }) {
  const ref = useRef()
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.target.classList.toggle('is-in', e.isIntersecting), { threshold: 0.3 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return (
    <div className="bilah" ref={ref} role="img" aria-label={alt} style={{ '--n': n }}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--i': i, backgroundImage: `url(${src})` }} />
      ))}
    </div>
  )
}
