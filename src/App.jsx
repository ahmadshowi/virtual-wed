import { useEffect, useRef } from 'react'
import Experience from './museum/Experience'
import LoadingScreen from './components/ui/LoadingScreen'
import InvitationCard from './components/ui/InvitationCard'
import HUD from './components/ui/HUD'
import PhotoModal from './components/ui/PhotoModal'
import SettingsPanel from './components/ui/SettingsPanel'
import FpsCounter from './components/ui/FpsCounter'
import PhotoBooth from './components/ui/PhotoBooth'
import { Toast, GuideCaption, InvitationSheet } from './components/ui/Overlays'
import { GuestbookSheet } from './components/ui/Guestbook'
import { store, useStore, canControl } from './store'
import { installInput } from './lib/input'
import { setAudioEnabled } from './lib/audio'
import { preloadFullPhotos } from './lib/preload'
import { preloadMusic, setMusicEnabled, setMusicTrack } from './lib/music'
import { connect, disconnect } from './lib/net'
import { startVoice, stopVoice } from './lib/voice'
import { useGameControls, lockPointer } from './hooks/useGameControls'

installInput()

export default function App({ onLeave }) {
  const stageRef = useRef(null)
  const phase = useStore((s) => s.phase)
  const sound = useStore((s) => s.settings.sound)
  const music = useStore((s) => s.settings.music)
  const showFps = useStore((s) => s.settings.showFps)
  const booth = useStore((s) => s.booth)
  const roomKey = useStore((s) => s.roomKey)

  useGameControls(stageRef)
  useEffect(() => setAudioEnabled(sound), [sound])
  useEffect(() => setMusicEnabled(sound && music), [sound, music])

  // Foto resolusi penuh diunduh di latar belakang setelah museum siap
  const coreReady = useStore((s) => s.coreReady)
  useEffect(() => {
    if (coreReady) preloadFullPhotos()
  }, [coreReady])

  // Lagu per ruangan
  useEffect(() => setMusicTrack(roomKey), [roomKey])

  // Siapkan player musik (bila tamu langsung membuka ruang 3D)
  useEffect(() => {
    if (phase === 'menu') preloadMusic()
  }, [phase])

  // Masuk ruang multiplayer selama bermain; kembali ke tiket = keluar dari ruang
  const guestReady = useStore((s) => s.guestReady)
  useEffect(() => {
    if (phase !== 'playing' || !guestReady) return // nama tamu dulu, baru masuk ruang
    connect()
    startVoice()
    return () => {
      stopVoice()
      disconnect()
    }
  }, [phase, guestReady])

  // Laptop layar sentuh: ikuti input yang terakhir dipakai (jari atau mouse)
  useEffect(() => {
    const onPointer = (e) => {
      if (e.pointerType === 'touch') store.set({ touch: true })
      else if (e.pointerType === 'mouse') store.set({ touch: false })
    }
    window.addEventListener('pointerdown', onPointer, true)
    return () => window.removeEventListener('pointerdown', onPointer, true)
  }, [])

  // Klik di area 3D → kunci kursor untuk kontrol kamera
  const onStagePointerDown = (e) => {
    if (e.pointerType !== 'touch' && canControl()) lockPointer(stageRef.current)
  }

  return (
    <div className="app">
      <div ref={stageRef} className="stage" onPointerDown={onStagePointerDown}>
        <Experience />
      </div>

      {phase === 'loading' && <LoadingScreen />}
      {phase === 'menu' && <InvitationCard stageRef={stageRef} onLeave={onLeave} />}
      {phase === 'playing' && !booth && <HUD stageRef={stageRef} onLeave={onLeave} />}
      {phase === 'playing' && <PhotoBooth />}
      {phase === 'playing' && (
        <>
          <GuideCaption />
          <Toast />
        </>
      )}
      <InvitationSheet />
      <GuestbookSheet />
      <PhotoModal stageRef={stageRef} />
      <SettingsPanel />
      {showFps && <FpsCounter />}
    </div>
  )
}

// Untuk debugging di console browser: window.__museum.get()
if (import.meta.env.DEV) window.__museum = store
