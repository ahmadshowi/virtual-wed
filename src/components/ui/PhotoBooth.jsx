import { useEffect, useState } from 'react'
import { store, useStore, requestEmote } from '../../store'
import { EMOTES } from '../../lib/emotes'
import { exhibition } from '../../data/exhibition'
import { playUiClick } from '../../lib/audio'
import { IconClose } from './icons'

const COUNTDOWN = 3

/** Photo booth: pilih pose, jepret dengan hitung mundur, lalu simpan / bagikan kartu fotonya */
export default function PhotoBooth() {
  const booth = useStore((s) => s.booth)
  const photo = useStore((s) => s.boothPhoto)
  const [count, setCount] = useState(0)
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    if (count <= 0) return
    const id = setTimeout(() => {
      if (count > 1) return setCount(count - 1)
      setCount(0)
      setFlash(true)
      store.set({ boothShot: store.get().boothShot + 1 })
      setTimeout(() => setFlash(false), 450)
    }, 800)
    return () => clearTimeout(id)
  }, [count])

  useEffect(() => {
    if (!booth) setCount(0)
  }, [booth])

  if (!booth) return null

  const close = () => store.set({ booth: false, boothPhoto: null })
  const fileName = `${exhibition.title.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.jpg`
  const share = async () => {
    try {
      const blob = await (await fetch(photo)).blob()
      const file = new File([blob], fileName, { type: 'image/jpeg' })
      await navigator.share({ files: [file], title: exhibition.title })
    } catch {
      /* dibatalkan pengguna */
    }
  }
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] })

  return (
    <div className="booth" role="dialog" aria-label="Photo booth">
      {!photo && (
        <>
          <div className="booth__top">
            <span className="booth__title">Foto</span>
            <button className="icon-btn" onClick={close} aria-label="Tutup photo booth">
              <IconClose />
            </button>
          </div>
          {count > 0 && (
            <div className="booth__count" key={count}>
              {count}
            </div>
          )}
          <div className="booth__bottom">
            <div className="booth__poses" role="group" aria-label="Pose">
              {EMOTES.map((e) => (
                <button key={e.id} className="emote" onClick={() => requestEmote(e.id)} disabled={count > 0}>
                  <span className="emote__label">{e.label}</span>
                </button>
              ))}
            </div>
            <button
              className="booth__shutter"
              onClick={() => {
                playUiClick()
                setCount(COUNTDOWN)
              }}
              disabled={count > 0}
              aria-label="Ambil foto"
            />
          </div>
        </>
      )}
      {flash && <div className="booth__flash" />}
      {photo && (
        <div className="booth__preview">
          <img src={photo} alt="Hasil photo booth" />
          <div className="booth__actions">
            <a className="btn btn--primary" href={photo} download={fileName}>
              Simpan foto
            </a>
            {canShare && (
              <button className="btn btn--ghost btn--on-dark" onClick={share}>
                Bagikan
              </button>
            )}
            <button className="btn btn--ghost btn--on-dark" onClick={() => store.set({ boothPhoto: null })}>
              Foto lagi
            </button>
            <button className="btn btn--ghost btn--on-dark" onClick={close}>
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
