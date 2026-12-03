import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { inviteUrl } from '../../lib/room'
import { unlockPointer } from '../../hooks/useGameControls'

const STATUS = { connecting: 'Menyambung…', full: 'Ruang penuh' }

/** Jumlah orang di ruang + salin tautan undangan + kabar masuk/keluar */
export default function OnlineChip() {
  const peers = useStore((s) => s.peers)
  const status = useStore((s) => s.netStatus)
  const code = useStore((s) => s.roomCode)
  const me = useStore((s) => s.guestName)
  const notice = useStore((s) => s.netToast)
  const [copied, setCopied] = useState(false)
  const [shown, setShown] = useState(null)

  useEffect(() => {
    if (!notice) return
    setShown(notice.title)
    const id = setTimeout(() => setShown(null), 3000)
    return () => clearTimeout(id)
  }, [notice])

  const copy = async () => {
    unlockPointer()
    const url = inviteUrl(code)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('Salin tautan ini:', url) // clipboard butuh HTTPS / localhost
    }
  }

  const reading = peers.filter((p) => p.person === 'w').length
  const label = STATUS[status] ?? `${peers.length + 1 - reading} di ruang${reading ? `, ${reading} membaca undangan` : ''}`
  return (
    <div className="online">
      <button className={`online__chip is-${status}`} onClick={copy} title={[`${me} (kamu)`, ...peers.map((p) => p.name)].join('\n')} aria-label={`${label} di ruang ${code}. Salin tautan undangan`}>
        <i aria-hidden="true" />
        {label}
        <span>{copied ? 'tautan disalin' : `${code} · undang`}</span>
      </button>
      <span className="online__notice" role="status">
        {shown}
      </span>
    </div>
  )
}
