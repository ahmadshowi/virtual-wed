import { Suspense, lazy, useEffect, useState } from 'react'
import InvitationPage from './components/ui/InvitationPage'
import { store } from './store'
import { resolveGuest } from './lib/guests'

resolveGuest()

// Ruang 3D (Three.js, model, tekstur) baru diunduh saat tamu memilih menjelajah
const App = lazy(() => import('./App'))
const HASH = '#jelajah'
const modeFromUrl = () => (location.hash === HASH ? 'explore' : 'invite')

export default function Root() {
  const [mode, setMode] = useState(modeFromUrl)
  const [opened, setOpened] = useState(false)

  // Tombol kembali di HP / browser = kembali ke undangan
  useEffect(() => {
    const onPop = () => setMode(modeFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Keluar dari ruang 3D: rapikan keadaan agar siap dimasuki lagi
  useEffect(() => {
    if (mode !== 'invite') return
    document.exitPointerLock?.()
    store.set((s) => ({ phase: s.coreReady ? 'menu' : 'loading', guide: null, infoOpen: false, rsvpOpen: false, settingsOpen: false, openPhotoId: null, booth: false, seated: false }))
  }, [mode])

  const explore = () => {
    history.pushState(null, '', HASH)
    setMode('explore')
  }
  const leave = () => {
    history.replaceState(null, '', location.pathname + location.search)
    setMode('invite')
  }

  if (mode === 'explore') {
    return (
      <Suspense fallback={<div className="loading" />}>
        <App onLeave={leave} />
      </Suspense>
    )
  }
  return <InvitationPage opened={opened} onOpen={() => setOpened(true)} onExplore={explore} />
}
