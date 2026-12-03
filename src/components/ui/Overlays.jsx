import { useEffect, useState } from 'react'
import { store, useStore } from '../../store'
import { stops, nextStop, stopGuide } from '../../lib/guide'
import { wedding } from '../../data/wedding'
import InvitationContent from './InvitationContent'
import { IconClose } from './icons'

export function Toast() {
  const toast = useStore((s) => s.toast)
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (!toast) return
    setShown(toast)
    const id = setTimeout(() => setShown(null), 4200)
    return () => clearTimeout(id)
  }, [toast])
  if (!shown) return null
  return (
    <div className="toast" key={shown.n} role="status">
      <p className="toast__title">{shown.title}</p>
      <p className="toast__body">{shown.body}</p>
    </div>
  )
}

/** Keterangan di tiap perhentian mode dipandu */
export function GuideCaption() {
  const guide = useStore((s) => s.guide)
  const hidden = useStore((s) => s.infoOpen || s.rsvpOpen || s.settingsOpen || !!s.openPhotoId || s.booth)
  if (!guide || hidden) return null
  const stop = stops[guide.i]
  const last = guide.i === stops.length - 1
  return (
    <div className={`caption ${guide.arrived && stop.focus ? 'caption--bare' : ''}`} role="status">
      {guide.arrived && stop.focus ? null : guide.arrived ? (
        <>
          <p className="caption__title">{stop.title}</p>
          {stop.lines.map((l) => (
            <p key={l} className="caption__line">
              {l}
            </p>
          ))}
        </>
      ) : (
        <p className="caption__line">Anda sedang diantar…</p>
      )}
      <div className="caption__actions">
        {guide.arrived && (
          <button className="inv-btn inv-btn--main" onClick={nextStop} autoFocus>
            {last ? 'Selesai' : 'Lanjut'}
          </button>
        )}
        <button className="inv-btn inv-btn--dark" onClick={stopGuide}>
          Jalan sendiri
        </button>
      </div>
    </div>
  )
}

/** Isi undangan di dalam ruang 3D, bisa dibuka kapan saja */
export function InvitationSheet() {
  const open = useStore((s) => s.infoOpen)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.code === 'Escape' && store.set({ infoOpen: false })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  if (!open) return null
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Isi undangan">
      <button className="sheet__close" onClick={() => store.set({ infoOpen: false })} aria-label="Tutup" autoFocus>
        <IconClose />
      </button>
      <div className="inv__body">
        {wedding.sample && <p className="sample">Data contoh, belum final</p>}
        <InvitationContent />
      </div>
    </div>
  )
}
