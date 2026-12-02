import { requestEmote } from '../../store'

/** Tombol dansa di pojok kanan bawah (keyboard: G) */
export default function EmoteBar() {
  return (
    <button className="icon-btn" onClick={() => requestEmote('Dance')} aria-label="Dansa" title="Dansa (G)">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M9 18V6l10-2v11" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="16.5" cy="15" r="2.5" />
      </svg>
    </button>
  )
}
