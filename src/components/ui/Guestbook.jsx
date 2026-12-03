import { useEffect, useState } from 'react'
import { store, useStore } from '../../store'
import { hasGuestbook, myRsvp, submitRsvp, refreshWishes, watchWishes } from '../../lib/guests'
import { IconClose } from './icons'
import '../../styles/guestbook.css'

const CHOICES = [
  ['hadir', 'Hadir'],
  ['ragu', 'Belum pasti'],
  ['tidak', 'Berhalangan'],
]
const MAX = 500
const rel = new Intl.RelativeTimeFormat('id', { numeric: 'auto' })
function ago(iso) {
  const s = (new Date(iso) - Date.now()) / 1000
  const a = Math.abs(s)
  if (a < 60) return 'baru saja'
  if (a < 3600) return rel.format(Math.round(s / 60), 'minute')
  if (a < 86400) return rel.format(Math.round(s / 3600), 'hour')
  if (a < 2629800) return rel.format(Math.round(s / 86400), 'day')
  return rel.format(Math.round(s / 2629800), 'month')
}
const LABEL = { hadir: 'Hadir', ragu: 'Belum pasti', tidak: 'Berhalangan' }

/** Konfirmasi hadir & ucapan. Nama diambil dari kode tamu di tautan, tidak bisa diubah. */
export function RsvpForm() {
  const name = useStore((s) => s.guestName)
  const slug = useStore((s) => s.guestSlug)
  const ready = useStore((s) => s.guestReady)
  const [form, setForm] = useState({ attending: 'hadir', people: 1, message: '' })
  const [state, setState] = useState('loading') // loading | edit | sending | sent
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!ready) return
    if (!slug) return setState('edit')
    let live = true
    myRsvp(slug)
      .then((r) => {
        if (!live) return
        if (r) {
          setForm({ attending: r.attending, people: r.people, message: r.message ?? '' })
          setSaved(true)
        }
        setState(r ? 'sent' : 'edit')
      })
      .catch(() => live && setState('edit'))
    return () => {
      live = false
    }
  }, [ready, slug])

  if (!hasGuestbook) return null
  if (!ready || state === 'loading') return <p className="rsvp__note">Memuat…</p>
  if (!slug)
    return (
      <p className="rsvp__note">
        Konfirmasi dan ucapan dikirim lewat tautan undangan pribadi. Tautan yang Anda buka belum memuat nama tamu.
      </p>
    )

  if (state === 'sent')
    return (
      <div className="rsvp rsvp--done" role="status">
        <p className="rsvp__thanks">Terima kasih, {name}.</p>
        <p>
          {form.attending === 'hadir'
            ? `Kami tunggu kehadiran ${form.people > 1 ? `${form.people} orang` : 'Anda'}.`
            : form.attending === 'ragu'
              ? 'Kabari kami lagi bila sudah pasti.'
              : 'Doa Anda sudah sangat berarti bagi kami.'}
        </p>
        <button type="button" className="rsvp__link" onClick={() => setState('edit')}>
          Ubah jawaban
        </button>
      </div>
    )

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const submit = async (e) => {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      await submitRsvp(slug, form.attending, form.attending === 'hadir' ? form.people : 1, form.message.trim())
      setSaved(true)
      setState('sent')
      refreshWishes()
    } catch (err) {
      setError(err.message || 'Gagal mengirim, coba lagi.')
      setState('edit')
    }
  }

  return (
    <form className="rsvp" onSubmit={submit}>
      <div className="rsvp__name">
        <span>Atas nama</span>
        <strong>{name}</strong>
      </div>
      <fieldset className="rsvp__choice">
        <legend>Kehadiran</legend>
        {CHOICES.map(([v, l]) => (
          <label key={v} className={form.attending === v ? 'is-on' : ''}>
            <input type="radio" name="attending" value={v} checked={form.attending === v} onChange={() => set({ attending: v })} />
            {l}
          </label>
        ))}
      </fieldset>
      {form.attending === 'hadir' && (
        <div className="rsvp__people">
          <span>Jumlah orang</span>
          <div className="rsvp__stepper">
            <button type="button" aria-label="Kurangi" disabled={form.people <= 1} onClick={() => set({ people: form.people - 1 })}>
              −
            </button>
            <output aria-live="polite">{form.people}</output>
            <button type="button" aria-label="Tambah" disabled={form.people >= 10} onClick={() => set({ people: form.people + 1 })}>
              +
            </button>
          </div>
        </div>
      )}
      <label className="rsvp__msg">
        <span>Ucapan &amp; doa</span>
        <textarea rows={4} maxLength={MAX} value={form.message} onChange={(e) => set({ message: e.target.value })} placeholder="Tulis ucapan untuk kedua mempelai" />
        <small>
          {form.message.length}/{MAX}
        </small>
      </label>
      {error && (
        <p className="rsvp__error" role="alert">
          {error}
        </p>
      )}
      <button className="rsvp__send" disabled={state === 'sending'}>
        {state === 'sending' ? 'Mengirim…' : saved ? 'Simpan perubahan' : 'Kirim'}
      </button>
    </form>
  )
}

/** Ucapan tamu, terbaru di atas */
export function Wishes({ limit = 8 }) {
  const [list, setList] = useState([])
  const [all, setAll] = useState(false)
  useEffect(() => watchWishes(setList), [])
  if (!hasGuestbook) return null
  if (!list.length) return <p className="rsvp__note">Belum ada ucapan. Jadilah yang pertama.</p>
  const shown = all ? list : list.slice(0, limit)
  return (
    <div className="wishes">
      <ul>
        {shown.map((w) => (
          <li key={w.name + w.at}>
            <p className="wishes__text">{w.message}</p>
            <p className="wishes__by">
              <strong>{w.name}</strong>
              <span>{LABEL[w.attending]}</span>
              <span>{ago(w.at)}</span>
            </p>
          </li>
        ))}
      </ul>
      {list.length > limit && !all && (
        <button type="button" className="rsvp__link" onClick={() => setAll(true)}>
          Lihat semua ({list.length})
        </button>
      )}
    </div>
  )
}

/** Buku tamu di dalam ruang 3D (dibuka dari meja penerima tamu) */
export function GuestbookSheet() {
  const open = useStore((s) => s.rsvpOpen)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.code === 'Escape' && store.set({ rsvpOpen: false })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  if (!open) return null
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Buku tamu">
      <button className="sheet__close" onClick={() => store.set({ rsvpOpen: false })} aria-label="Tutup">
        <IconClose />
      </button>
      <div className="book">
        <h2>Buku tamu</h2>
        <p className="book__lead">Konfirmasi kehadiran dan tinggalkan doa untuk kedua mempelai.</p>
        <RsvpForm />
        <h3>Ucapan tamu</h3>
        <Wishes limit={20} />
      </div>
    </div>
  )
}
