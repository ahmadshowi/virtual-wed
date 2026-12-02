import { useEffect, useRef, useState } from 'react'
import { photos } from '../../data/photos'
import { useStore } from '../../store'
import { closePhoto } from '../../hooks/useGameControls'
import { IconClose } from './icons'
import { setMusicDuck } from '../../lib/music'

const byId = Object.fromEntries(photos.map((p) => [p.id, p]))

/**
 * Modal foto resolusi penuh. File `src` besar baru diunduh di sini (lazy),
 * sementara thumbnail (sudah ada di cache) tampil lebih dulu sebagai pratinjau.
 */
export default function PhotoModal({ stageRef }) {
  const id = useStore((s) => s.openPhotoId)
  const photo = id ? byId[id] : null
  const touch = useStore((s) => s.touch)
  const [loaded, setLoaded] = useState(false)
  const closeBtn = useRef(null)

  useEffect(() => {
    setLoaded(false)
    if (photo) closeBtn.current?.focus({ preventScroll: true })
    return () => setMusicDuck(false)
  }, [photo])

  if (!photo) return null

  const info = photo.info ? Object.entries(photo.info) : []
  // Dua nilai pertama (mis. tanggal & tempat) tampil sebagai satu baris di atas judul
  const meta = info.slice(0, 2).map(([, v]) => v).filter((v) => v && v !== '—').join(' · ')
  const extra = info.slice(2)

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="photo-title" onMouseDown={(e) => e.target === e.currentTarget && closePhoto()}>
      <div className="modal__card">
        <figure className="modal__figure">
          {photo.video ? (
            <video
              className="modal__img is-loaded"
              src={photo.video}
              poster={photo.thumb || photo.src}
              controls
              autoPlay
              playsInline
              onPlay={() => setMusicDuck(true)}
              onPause={() => setMusicDuck(false)}
              onEnded={() => setMusicDuck(false)}
            />
          ) : (
            <>
              {photo.thumb && !loaded && <img className="modal__img modal__img--preview" src={photo.thumb} alt="" aria-hidden="true" />}
              <img
                className={`modal__img ${loaded ? 'is-loaded' : ''}`}
                src={photo.src}
                alt={photo.title}
                onLoad={() => setLoaded(true)}
                decoding="async"
              />
              {!loaded && <span className="modal__spinner" aria-label="Memuat foto" />}
            </>
          )}
        </figure>

        <div className="modal__body">
          {meta && <p className="modal__meta mono">{meta}</p>}
          <h2 id="photo-title" className="modal__title">
            {photo.title}
          </h2>
          <p className="modal__desc">{photo.description}</p>
          {photo.voice && <VoiceNote key={photo.id} src={photo.voice} />}
          {extra.length > 0 && (
            <dl className="modal__info">
              {extra.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="modal__footer">
            <button ref={closeBtn} className="btn btn--ghost" onClick={() => closePhoto(stageRef.current)}>
              Kembali menjelajah
            </button>
            {!touch && (
              <span className="modal__hint">
                <kbd>Esc</kbd> atau <kbd>E</kbd> untuk menutup
              </span>
            )}
          </div>
        </div>

        <button className="modal__close icon-btn" onClick={() => closePhoto()} aria-label="Tutup">
          <IconClose />
        </button>
      </div>
    </div>
  )
}

/** Pemutar voice note: mencoba langsung berbunyi saat modal dibuka, musik latar dipelankan */
function VoiceNote({ src }) {
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const a = audio.current
    a.play().catch(() => {}) // bisa ditolak browser bila tidak ada gestur — tinggal ketuk tombolnya
    return () => a.pause()
  }, [])
  const toggle = () => (audio.current.paused ? audio.current.play().catch(() => {}) : audio.current.pause())
  return (
    <div className="voice">
      <button className={`voice__btn ${playing ? 'is-playing' : ''}`} onClick={toggle} aria-label={playing ? 'Jeda voice note' : 'Putar voice note'}>
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5h3v14H8zM13 5h3v14h-3z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
      <span className="voice__body">
        <span className="voice__label">Voice note</span>
        <span className="voice__bar">
          <i style={{ transform: `scaleX(${progress})` }} />
        </span>
      </span>
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onPlay={() => {
          setPlaying(true)
          setMusicDuck(true)
        }}
        onPause={() => {
          setPlaying(false)
          setMusicDuck(false)
        }}
        onEnded={() => {
          setPlaying(false)
          setMusicDuck(false)
          setProgress(1)
        }}
        onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
      />
    </div>
  )
}
