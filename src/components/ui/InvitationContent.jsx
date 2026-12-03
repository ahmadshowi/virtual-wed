import { exhibition } from '../../data/exhibition'
import { photos } from '../../data/photos'
import { wedding, longDate, timeRange, daysLeft, calendarFile } from '../../data/wedding'
import { store, useStore } from '../../store'
import { hasGuestbook } from '../../lib/guests'

export const coupleNames = exhibition.people.map((p) => p.name).join(' & ')
export const gallery = wedding.gallery.map((id) => photos.find((p) => p.id === id)).filter(Boolean)

export function saveCalendar() {
  const url = URL.createObjectURL(new Blob([calendarFile(coupleNames)], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'undangan.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Tautan konfirmasi WhatsApp, kosong bila nomornya belum diisi */
export const rsvpUrl = (guest) =>
  !hasGuestbook && wedding.rsvp.whatsapp && `https://wa.me/${wedding.rsvp.whatsapp}?text=${encodeURIComponent(`Halo, saya ${guest}. Saya mengonfirmasi kehadiran di pernikahan ${coupleNames}.`)}`

/** Isi undangan untuk lembar di dalam ruang 3D */
export default function InvitationContent() {
  const guest = useStore((s) => s.guestName)
  const left = daysLeft()
  const { whatsapp, deadline } = wedding.rsvp
  return (
    <>
      <section className="inv__opening">
        <p>{wedding.opening}</p>
      </section>

      <section className="inv__couple">
        {exhibition.people.map((p, i) => (
          <div key={p.id}>
            {i > 0 && <span className="inv__and">dan</span>}
            <h2>{wedding.couple[p.id].fullName}</h2>
            <p>{wedding.couple[p.id].parents}</p>
          </div>
        ))}
      </section>

      <section className="inv__events">
        {wedding.events.map((e) => (
          <div key={e.id}>
            <h3>{e.title}</h3>
            <p className="inv__when">
              {longDate(e.start)}
              <br />
              {timeRange(e)}
            </p>
            <p>
              <strong>{e.venue}</strong>
              <br />
              {e.address}
            </p>
            {e.mapsUrl && (
              <a className="inv-btn" href={e.mapsUrl} target="_blank" rel="noreferrer">
                Buka peta
              </a>
            )}
          </div>
        ))}
      </section>

      <section className="inv__notes">
        {left > 0 && <p className="inv__left">{left} hari lagi</p>}
        <p>Busana: {wedding.dresscode}</p>
        {(whatsapp || hasGuestbook) && <p>Mohon konfirmasi sebelum {longDate(deadline)}.</p>}
        <div className="inv__actions">
          <button className="inv-btn inv-btn--main" onClick={saveCalendar}>
            Simpan ke kalender
          </button>
          {hasGuestbook ? (
            <button className="inv-btn" onClick={() => store.set({ infoOpen: false, rsvpOpen: true })}>
              Isi buku tamu
            </button>
          ) : whatsapp && (
            <a className="inv-btn" href={rsvpUrl(guest)} target="_blank" rel="noreferrer">
              Konfirmasi lewat WhatsApp
            </a>
          )}
        </div>
      </section>

      <section className="inv__gallery" aria-label="Foto">
        {gallery.map((p) => (
          <img key={p.id} src={p.src} alt="" loading="lazy" />
        ))}
      </section>

      <section className="inv__closing">
        <p>{wedding.closing}</p>
        <p className="inv__sign">{coupleNames}</p>
      </section>
    </>
  )
}
