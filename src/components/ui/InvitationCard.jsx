import { useRef, useState } from 'react'
import { store, useStore, updateSettings } from '../../store'
import { cleanRoomCode, inviteUrl } from '../../lib/room'
import { initAudio, playUiClick } from '../../lib/audio'
import { playMusic } from '../../lib/music'
import { startGuide } from '../../lib/guide'
import { lockPointer } from '../../hooks/useGameControls'
import { exhibition, characters } from '../../data/exhibition'
import LookPicker from './LookPicker'

/** Kartu persiapan sebelum masuk ruang 3D */
export default function InvitationCard({ stageRef, onLeave }) {
  const person = useStore((s) => s.settings.person)
  const roomCode = useStore((s) => s.roomCode)
  const guest = useStore((s) => s.guestName)
  const [leaving, setLeaving] = useState(false)
  const going = useRef(false)

  const enter = (guided) => {
    if (going.current) return
    going.current = true
    const code = roomCode || 'utama'
    store.set({ roomCode: code })
    window.history.replaceState(null, '', `${inviteUrl(code, true)}#jelajah`)
    initAudio()
    playUiClick()
    playMusic()
    // Kursor dikunci selagi masih dalam gestur klik (aturan browser)
    if (!guided) lockPointer(stageRef.current)
    setLeaving(true)
    setTimeout(() => {
      store.set({ phase: 'playing', settingsOpen: false })
      if (guided) startGuide()
    }, 500)
  }

  return (
    <div className={`entry ${leaving ? 'is-leaving' : ''}`}>
      <section className="card">
        <h1 className="card__names">Ruang virtual</h1>
        <p className="card__date">Anda masuk sebagai {guest}.</p>
        <div className="card__actions">
          <button className="inv-btn inv-btn--main" onClick={() => enter(true)} autoFocus>
            Masuk, antar saya
          </button>
          <button className="inv-btn" onClick={() => enter(false)}>
            Masuk dan jalan sendiri
          </button>
        </div>
        <button className="card__link" onClick={onLeave}>
          Kembali ke undangan
        </button>

        <details className="card__more">
          <summary>Atur karakter Anda</summary>
          <div className="card__options">
            <div className="card__pick" role="radiogroup" aria-label="Karakter">
              {exhibition.people.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={person === p.id} className={person === p.id ? 'is-on' : ''} onClick={() => updateSettings({ person: p.id })}>
                  {characters[p.character].label}
                </button>
              ))}
            </div>
            <LookPicker />
            <label className="card__room">
              Ruang
              <input value={roomCode} maxLength={24} placeholder="utama" autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => store.set({ roomCode: cleanRoomCode(e.target.value) })} />
            </label>
          </div>
        </details>
      </section>
    </div>
  )
}
