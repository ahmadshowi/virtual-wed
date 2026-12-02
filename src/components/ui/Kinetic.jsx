import { useEffect, useRef } from 'react'

/** Judul yang huruf-hurufnya naik satu per satu saat terlihat */
export default function Kinetic({ as: Tag = 'h2', children, className = '' }) {
  const ref = useRef()
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.target.classList.toggle('is-in', e.isIntersecting), { threshold: 0.35 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  let n = 0
  return (
    <Tag ref={ref} className={`kinetic ${className}`} aria-label={children}>
      {String(children)
        .replace('& ', '&\u00a0')
        .split(' ')
        .map((word, w) => (
          <span key={w} className="kinetic__word" aria-hidden="true">
            {[...word].map((ch, i) => (
              <span key={i} className={ch === '&' ? 'is-accent' : ''} style={{ '--i': n++ }}>
                {ch}
              </span>
            ))}
          </span>
        ))}
    </Tag>
  )
}
