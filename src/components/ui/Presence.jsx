import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { connect, disconnect, peerStates, reader } from '../../lib/net'

const COLORS = ['#e8571c', '#f6c9c2', '#9db08b', '#ffd27a', '#8fb3d9']
const colorOf = (id) => COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length]

/**
 * Tamu lain yang sedang membuka undangan: jumlahnya, kabar saat ada yang datang, posisi mereka
 * di sepanjang halaman (rel kanan), dan kursornya bila sedang di bagian yang sama.
 */
export default function Presence({ scroller }) {
  const peers = useStore((s) => s.peers)
  const status = useStore((s) => s.netStatus)
  const notice = useStore((s) => s.netToast)
  const [shown, setShown] = useState(null)
  const layer = useRef()

  const ready = useStore((s) => s.guestReady)
  useEffect(() => {
    if (!ready) return // tunggu nama tamu dari Supabase
    connect('invite')
    return disconnect
  }, [ready])

  useEffect(() => {
    if (!notice) return
    setShown(notice)
    const id = setTimeout(() => setShown(null), 3600)
    return () => clearTimeout(id)
  }, [notice])

  // Kirim kursor & posisi gulir sendiri
  useEffect(() => {
    const box = scroller.current
    const page = () => (reader.page = box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight))
    const move = (e) => {
      reader.x = e.clientX / window.innerWidth
      reader.y = e.clientY / window.innerHeight
    }
    box.addEventListener('scroll', page, { passive: true })
    window.addEventListener('pointermove', move)
    return () => {
      box.removeEventListener('scroll', page)
      window.removeEventListener('pointermove', move)
    }
  }, [scroller])

  // Gerakkan kursor & penanda rel tamu lain tiap frame, tanpa render React
  useEffect(() => {
    let frame = 0
    const smooth = new Map()
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const el = layer.current
      if (!el) return
      for (const node of el.querySelectorAll('[data-peer]')) {
        const s = peerStates.get(node.dataset.peer)?.target
        if (!s) continue
        const prev = smooth.get(node.dataset.peer) ?? [s[0], s[1], s[2]]
        const now = prev.map((v, k) => v + (s[k] - v) * 0.18)
        smooth.set(node.dataset.peer, now)
        const near = Math.abs(now[2] / 10 - reader.page) < 0.035
        const cursor = node.querySelector('.hadir__kursor')
        cursor.style.transform = `translate(${(now[0] / 10) * window.innerWidth}px, ${(now[1] / 10) * window.innerHeight}px)`
        cursor.style.opacity = near ? 1 : 0
        node.querySelector('.hadir__tanda').style.top = `${(now[2] / 10) * 100}%`
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const reading = peers.filter((p) => p.person === 'w')
  const inRoom = peers.length - reading.length
  // Tanpa server ruang (mis. belum dipasang), undangan tetap tampil seperti biasa
  if (status !== 'online') return null
  return (
    <div className="hadir" ref={layer}>
      <div className="hadir__rel" aria-hidden="true">
        {reading.map((p) => (
          <div key={p.id} data-peer={p.id} style={{ '--c': colorOf(p.id) }}>
            <span className="hadir__tanda" title={p.name}>
              <i>{p.name}</i>
            </span>
            <span className="hadir__kursor">
              <svg viewBox="0 0 16 16" width="16" height="16">
                <path d="M1 1l5.5 14 2-6 6-2z" />
              </svg>
              <i>{p.name}</i>
            </span>
          </div>
        ))}
      </div>
      <p className="hadir__jumlah" role="status">
        <b />
        <span>
          {reading.length + 1} membuka
        <span className="panjang">{reading.length ? ' undangan ini bersama Anda' : ' undangan saat ini'}</span>
        {inRoom > 0 && `, ${inRoom} di ruang`}
        <span className="panjang">{inRoom > 0 && ' virtual'}</span>
        </span>
      </p>
      {shown && (
        <p className="hadir__kabar" key={shown.n}>
          {shown.title}
        </p>
      )}
    </div>
  )
}
