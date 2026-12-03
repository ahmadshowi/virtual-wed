import { useEffect, useRef, useState } from 'react'
import { useStore, store } from '../../store'
import { toggleMic, speaking } from '../../lib/voice'
import { unlockPointer } from '../../hooks/useGameControls'

/** Tombol bicara. Mati secara bawaan; menyala bila tamu sendiri yang menekan */
export default function MicButton() {
  const on = useStore((s) => s.micOn)
  const error = useStore((s) => s.micError)
  const others = useStore((s) => s.peers.filter((p) => p.voice).length)
  const ref = useRef()
  const [hint, setHint] = useState(false)

  // Denyut saat suara sendiri terdengar
  useEffect(() => {
    let id = 0
    const tick = () => {
      id = requestAnimationFrame(tick)
      ref.current?.classList.toggle('is-talking', !!speaking.get('me'))
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (!error) return
    const id = setTimeout(() => store.set({ micError: null }), 6000)
    return () => clearTimeout(id)
  }, [error])

  return (
    <div className="mic">
      {(error || hint) && (
        <p className="mic__note">
          {error ||
            (on
              ? 'Mikrofon menyala. Tamu di dekat Anda bisa mendengar; makin dekat makin jelas.'
              : others
                ? `${others} tamu sedang bisa diajak bicara. Nyalakan untuk ikut mengobrol.`
                : 'Nyalakan untuk mengobrol dengan tamu di dekat Anda.')}
        </p>
      )}
      <button
        ref={ref}
        className={`icon-btn mic__btn ${on ? 'is-on' : ''}`}
        onClick={() => {
          unlockPointer()
          toggleMic()
        }}
        onPointerEnter={() => setHint(true)}
        onPointerLeave={() => setHint(false)}
        aria-pressed={on}
        aria-label={on ? 'Matikan mikrofon' : 'Nyalakan mikrofon untuk mengobrol'}
        title={on ? 'Matikan mikrofon' : 'Nyalakan mikrofon'}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
          {!on && <path d="M4 4l16 16" />}
        </svg>
        {others > 0 && <b className="mic__count">{others}</b>}
      </button>
    </div>
  )
}
