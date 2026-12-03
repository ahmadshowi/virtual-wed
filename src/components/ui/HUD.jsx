import { photos } from '../../data/photos'
import { store, useStore, updateSettings } from '../../store'
import { unlockPointer, openPhoto } from '../../hooks/useGameControls'
import ControlsList from './ControlsList'
import EmoteBar from './EmoteBar'
import { interact, coupleNames, promptFor } from '../../lib/interactions'
import { wedding, longDate, timeRange } from '../../data/wedding'
import OnlineChip from '../multiplayer/OnlineChip'
import MicButton from './MicButton'
import TouchControls from './TouchControls'
import { IconSound, IconMute, IconSettings, IconExit, IconEye, IconSeat, IconCamera, IconPen, IconSun, IconSunset, IconMoon } from './icons'
import { AMBIENCE, AMBIENCE_ORDER } from '../../lib/ambience'

const byId = Object.fromEntries(photos.map((p) => [p.id, p]))

export default function HUD({ stageRef, onLeave }) {
  const nearby = useStore((s) => s.nearbyPhotoId)
  const modalOpen = useStore((s) => !!s.openPhotoId)
  const locked = useStore((s) => s.pointerLocked)
  const settingsOpen = useStore((s) => s.settingsOpen)
  const helpHidden = useStore((s) => s.helpHidden)
  const sound = useStore((s) => s.settings.sound)
  const ambience = useStore((s) => s.settings.ambience)
  const touch = useStore((s) => s.touch)
  const nearbySeat = useStore((s) => s.nearbySeat)
  const seated = useStore((s) => s.seated)
  const nearbyThing = useStore((s) => s.nearbyThing)
  const thingPrompt = promptFor(nearbyThing)

  const nearbyPhoto = nearby ? byId[nearby] : null
  const infoOpen = useStore((s) => s.infoOpen)
  const guided = useStore((s) => !!s.guide)
  const rsvpOpen = useStore((s) => s.rsvpOpen)
  const overlayOpen = modalOpen || settingsOpen || infoOpen || rsvpOpen
  const first = wedding.events[0]

  return (
    <div className={`hud ${overlayOpen ? 'hud--dimmed' : ''} ${touch ? 'hud--touch' : ''}`}>
      <button
        className="event-strip"
        onClick={() => {
          unlockPointer()
          store.set({ infoOpen: true })
        }}
      >
        <strong>{coupleNames}</strong>
        {longDate(first.start)}, {timeRange(first)}
        <br />
        <span>Lihat isi undangan</span>
      </button>

      <OnlineChip />

      <div className="hud__actions">
        <button
          className="icon-btn"
          onClick={() => updateSettings({ ambience: AMBIENCE_ORDER[(AMBIENCE_ORDER.indexOf(ambience) + 1) % AMBIENCE_ORDER.length] })}
          aria-label={`Suasana: ${AMBIENCE[ambience]?.label ?? 'Siang'} (ganti)`}
          title={`Suasana: ${AMBIENCE[ambience]?.label ?? 'Siang'}`}
        >
          {ambience === 'malam' ? <IconMoon /> : ambience === 'senja' ? <IconSunset /> : <IconSun />}
        </button>
        <button
          className="icon-btn"
          onClick={() => updateSettings({ sound: !sound })}
          aria-label={sound ? 'Matikan suara' : 'Nyalakan suara'}
          title={sound ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {sound ? <IconSound /> : <IconMute />}
        </button>
        <button
          className="icon-btn"
          onClick={() => {
            unlockPointer()
            store.set({ settingsOpen: true })
          }}
          aria-label="Pengaturan"
          title="Pengaturan"
        >
          <IconSettings />
        </button>
        <button
          className="icon-btn"
          onClick={() => {
            unlockPointer()
            onLeave()
          }}
          aria-label="Kembali ke undangan"
          title="Kembali ke undangan"
        >
          <IconExit />
        </button>
      </div>

      {touch && !guided && <TouchControls stageRef={stageRef} />}

      {!guided && (
        <div className="hud__tools">
          <button
            className="icon-btn hud__tool"
            onClick={() => {
              unlockPointer()
              store.set({ booth: true, boothPhoto: null })
            }}
            aria-label="Photo booth"
            title="Photo booth (P)"
          >
            <IconCamera />
          </button>
          <MicButton />
        <EmoteBar />
        </div>
      )}

      {touch && !guided && !helpHidden && !overlayOpen && (
        <div className="hud__touch-hint">Joystick untuk jalan · geser layar untuk melihat</div>
      )}

      {!touch && !guided && !helpHidden && (
        <div className="hud__help">
          <ControlsList compact />
          <span className="hud__help-hint">
            <kbd>H</kbd> sembunyikan
          </span>
        </div>
      )}

      {!touch && !locked && !guided && !overlayOpen && <div className="hud__lock-hint">Klik layar untuk mengendalikan kamera dengan mouse</div>}

      {thingPrompt && !guided && !overlayOpen && (
        <button className="prompt" onClick={() => interact(nearbyThing)}>
          <kbd>{touch ? nearbyThing === 'bukutamu' ? <IconPen /> : <IconCamera /> : 'E'}</kbd>
          <span className="prompt__text">
            <span className="prompt__action">{thingPrompt.action}</span>
            <span className="prompt__title">{thingPrompt.title}</span>
          </span>
        </button>
      )}

      {!thingPrompt && !guided && !seated && nearbySeat && !overlayOpen && (
        <button className="prompt" onClick={() => store.set({ seated: true })}>
          <kbd>{touch ? <IconSeat /> : 'E'}</kbd>
          <span className="prompt__text">
            <span className="prompt__action">Duduk</span>
            <span className="prompt__title">Istirahat sebentar di bangku</span>
          </span>
        </button>
      )}

      {!thingPrompt && seated && !nearbyPhoto && !overlayOpen && (
        <button className="prompt" onClick={() => store.set({ seated: false })}>
          <kbd>{touch ? <IconSeat /> : 'E'}</kbd>
          <span className="prompt__text">
            <span className="prompt__action">Berdiri</span>
            <span className="prompt__title">{touch ? 'atau gerakkan joystick' : 'atau tekan W A S D'}</span>
          </span>
        </button>
      )}

      {nearbyPhoto && !guided && !overlayOpen && !thingPrompt && !(!seated && nearbySeat) && (
        <button className="prompt" onClick={() => openPhoto(nearbyPhoto.id)}>
          <kbd>{touch ? <IconEye /> : 'E'}</kbd>
          <span className="prompt__text">
            <span className="prompt__action">Lihat foto</span>
            <span className="prompt__title">{nearbyPhoto.title}</span>
          </span>
        </button>
      )}
    </div>
  )
}
