import { useEffect, useRef, useState } from 'react'
import { useStore, updateSettings } from '../../store'
import { photos } from '../../data/photos'
import { exhibition } from '../../data/exhibition'
import { wedding, longDate, timeRange, daysLeft } from '../../data/wedding'
import { preloadMusic, playMusic, setMusicEnabled } from '../../lib/music'
import { TOTAL, FIRST, dateOf, describe, indexOf, number } from '../../lib/days'
import { coupleNames, gallery, saveCalendar, rsvpUrl } from './InvitationContent'
import { RsvpForm, Wishes } from './Guestbook'
import { hasGuestbook } from '../../lib/guests'
import DayDots from './DayDots'
import Presence from './Presence'
import Kinetic from './Kinetic'
import FlexGallery from './FlexGallery'
import { Scramble, Odometer, Magnetic, TiltCard, Slices } from './Motion'
import { useScrollFx } from '../../hooks/useScrollFx'

const cover = photos.find((p) => p.id === wedding.coverPhoto) ?? photos[0]
// Tiga foto pertama disusun titik; sisanya masuk galeri flex
const dotted = gallery.slice(0, 3)
const film = photos.filter((p) => p.id !== cover.id && !dotted.includes(p))
const event = new Date(wedding.events[0].start)
const [, month, day] = wedding.events[0].start.slice(0, 10).split('-')
const dayText = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const two = (n) => String(n).padStart(2, '0')

/** Sisa waktu menuju acara, untuk jam dari titik */
function countdown() {
  const s = Math.max(0, Math.floor((event - Date.now()) / 1000))
  return { second: s, days: String(Math.floor(s / 86400)), time: `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` }
}

/** Undangan: satu titik untuk setiap hari bersama, disusun ulang di setiap bagian */
export default function InvitationPage({ opened, onOpen, onExplore }) {
  const guest = useStore((s) => s.guestName)
  const music = useStore((s) => s.settings.music && s.settings.sound)
  const [open, setOpen] = useState(opened)
  const [count, setCount] = useState(TOTAL)
  const [current, setCurrent] = useState(0)
  const scroller = useRef()
  const second = useRef()
  const dots = useRef()
  const left = daysLeft()
  const [wipe, setWipe] = useState(null)
  useScrollFx(scroller, [open])

  useEffect(preloadMusic, [])
  useEffect(() => setMusicEnabled(music), [music])
  useEffect(() => {
    if (!open) return
    // Beri waktu ledakan terlihat sebelum halaman bergulir
    const id = setTimeout(() => second.current?.scrollIntoView({ behavior: opened ? 'auto' : 'smooth' }), opened ? 0 : 650)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const start = (e) => {
    playMusic()
    const r = e.currentTarget.getBoundingClientRect()
    dots.current?.wave(r.left + r.width / 2, r.top, 60000)
    setWipe({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
    setTimeout(() => setWipe(null), 1900)
    setOpen(true)
    onOpen()
  }

  return (
    <div className={`days ${open ? 'is-open' : ''}`} ref={scroller}>
      <DayDots
        ref={dots}
        scroller={scroller}
        cover={cover}
        gallery={dotted}
        crop={wedding.coverCrop}
        guest={guest}
        couple={coupleNames}
        dateText={`${+day}.${+month}`}
        countdown={countdown}
        onCount={setCount}
        onDay={setCurrent}
      />

      <section data-scene className="days__part days__part--cover">
        <div className="days__text">
          {wedding.sample && <p className="days__sample">Data contoh, belum final</p>}
          <p>
            <Scramble>Undangan pernikahan</Scramble>
          </p>
          <Kinetic as="h1">{coupleNames}</Kinetic>
          <p className="days__count">
            <b>{number(count)}</b> titik. Satu untuk setiap hari kami bersama sampai hari pernikahan.
          </p>
          {!open && (
            <Magnetic className="days__btn days__btn--main" onClick={start} autoFocus>
              Buka undangan
            </Magnetic>
          )}
        </div>
      </section>

      {open && (
        <>
          <section data-scene className="days__part days__part--wide" ref={second}>
            <div className="days__text days__text--row">
              <p>
                <Scramble>Kepada Yth.</Scramble>
              </p>
              <Kinetic>{guest}</Kinetic>
              <p>{wedding.opening}</p>
            </div>
          </section>

          <section data-scene className="days__part days__part--story">
            <div className="days__text days__text--pin">
              <p>{dayText.format(dateOf(current))}</p>
              <p className="days__big">
                Hari ke-
                <b>
                  <Odometer value={number(current + 1)} />
                </b>
              </p>
              <p>{current < TOTAL - 1 ? `Kami memulainya ${dayText.format(new Date(FIRST))}. Sejak itu kami menghitung hari.` : 'Dan ini hari yang kami tunggu.'}</p>
            </div>
          </section>

          <section data-scene className="days__part">
            <div className="days__text">
              {exhibition.people.map((p) => (
                <div key={p.id} className="days__person" data-p>
                  <p className="isi" data-text={p.name} aria-hidden="true">
                    {p.name}
                  </p>
                  <h2 className="days__full">{wedding.couple[p.id].fullName}</h2>
                  <p>{wedding.couple[p.id].parents}</p>
                </div>
              ))}
            </div>
          </section>

          <section data-scene className="days__part days__part--wide">
            <div className="days__text days__text--row">
              <Kinetic>{longDate(wedding.events[0].start)}</Kinetic>
              <div className="days__cards">
              {wedding.events.map((e) => (
                <TiltCard key={e.id} className="days__event">
                  <h3>
                    {e.title}, {timeRange(e)}
                  </h3>
                  <p>
                    {e.venue}
                    <br />
                    {e.address}
                  </p>
                  {e.mapsUrl && (
                    <a href={e.mapsUrl} target="_blank" rel="noreferrer">
                      Buka peta
                    </a>
                  )}
                </TiltCard>
              ))}
              </div>
            </div>
          </section>

          <section data-scene className="days__part">
            <div className="days__text">
              <Kinetic>{left > 0 ? `${number(left)} hari lagi` : 'Harinya sudah tiba'}</Kinetic>
              <p>Busana: {wedding.dresscode}</p>
              {(rsvpUrl(guest) || hasGuestbook) && <p>Mohon konfirmasi sebelum {longDate(wedding.rsvp.deadline)}.</p>}
              <div className="days__actions">
                <button className="days__btn days__btn--main" onClick={saveCalendar}>
                  Simpan ke kalender
                </button>
                {hasGuestbook && (
                  <button className="days__btn" onClick={() => document.getElementById('buku-tamu')?.scrollIntoView({ behavior: 'smooth' })}>
                    Konfirmasi hadir
                  </button>
                )}
                {rsvpUrl(guest) && (
                  <a className="days__btn" href={rsvpUrl(guest)} target="_blank" rel="noreferrer">
                    Konfirmasi hadir
                  </a>
                )}
              </div>
            </div>
          </section>

          {hasGuestbook && (
            <section className="days__book" id="buku-tamu">
              <div className="days__book-form">
                <Kinetic>Buku tamu</Kinetic>
                <RsvpForm />
              </div>
              <div className="days__book-list">
                <h3>Ucapan &amp; doa</h3>
                <Wishes />
              </div>
            </section>
          )}

          {dotted.map((p) => (
            <section data-scene key={p.id} className="days__frame-wrap">
              <div className="days__frame">
                <img src={p.src} alt="Foto Showi dan Fasya" loading="lazy" />
              </div>
            </section>
          ))}

          <section data-scene className="galeri">
            <Kinetic>Potongan cerita kami</Kinetic>
            <FlexGallery items={film} />
          </section>

          <section className="days__room">
            <Slices src="/jelajah.jpg" alt="Pelaminan di ruang virtual" />
            <div>
              <Kinetic>Mampir ke ruang virtual</Kinetic>
              <p>Berjalan di pelaminan kami, bertemu tamu lain yang sedang membuka undangan, dan berfoto bersama.</p>
              <button className="days__btn" onClick={onExplore}>
                Jelajahi
              </button>
            </div>
          </section>

          <section data-scene className="days__part days__part--end">
            <div className="days__text">
              <Kinetic>{`Sampai jumpa di hari ke-${number(TOTAL)}`}</Kinetic>
            </div>
          </section>

          <section data-scene className="days__part days__part--wide days__part--last">
            <div className="days__text days__text--row">
              <p>{wedding.closing}</p>
            </div>
          </section>

          <button className="days__music" onClick={() => updateSettings(music ? { music: false } : { music: true, sound: true })}>
            {music ? 'Matikan musik' : 'Putar musik'}
          </button>
        </>
      )}
      {wipe && <div className="sapu" style={{ '--x': `${wipe.x}px`, '--y': `${wipe.y}px` }} aria-hidden="true" />}
      <Presence scroller={scroller} />
    </div>
  )
}

// Untuk tamu yang membuka konsol browser
if (typeof window !== 'undefined' && !window.undangan) {
  window.undangan = { total: TOTAL, hari: (tanggal) => describe(indexOf(tanggal)) }
  console.log(`%c${coupleNames}`, 'font: 24px "Young Serif", serif; color: #5c0d21')
  console.log("Coba: undangan.hari('2020-02-29')")
}
