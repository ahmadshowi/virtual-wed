import { useSyncExternalStore } from 'react'
import { isTouchDevice } from './lib/input'
import { DEFAULT_LOOK } from './data/looks'
import { roomFromUrl, guestFromUrl } from './lib/room'

/**
 * Store global minimalis (tanpa library tambahan).
 * Komponen hanya re-render bila bagian state yang dipilihnya berubah,
 * sehingga loop 3D (useFrame) tidak memicu render ulang React.
 */
function createStore(initial) {
  let state = initial
  const listeners = new Set()
  const get = () => state
  const set = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial
    let changed = false
    for (const k in next) if (!Object.is(state[k], next[k])) changed = true
    if (!changed) return
    state = { ...state, ...next }
    listeners.forEach((l) => l())
  }
  const subscribe = (l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }
  return { get, set, subscribe }
}

const SETTINGS_KEY = 'wedding-settings-v2'
const defaultSettings = {
  quality: isTouchDevice ? 'low' : 'medium', // 'low' | 'medium' | 'high' — HP mulai dari 'low'
  sound: true,
  music: true,
  sensitivity: 1, // 0.4 .. 2
  invertY: false,
  showFps: false,
  person: 'a', // id orang di data/exhibition.js → karakter yang dikendalikan
  look: DEFAULT_LOOK, // penampilan tamu (data/looks.js)
  ambience: 'senja', // 'siang' | 'senja' | 'malam' (lib/ambience.js)
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) return { ...defaultSettings, ...JSON.parse(raw) }
  } catch {
    /* localStorage tidak tersedia — pakai default */
  }
  return { ...defaultSettings }
}

export const store = createStore({
  /** Ruang 3D: 'loading' → 'menu' → 'playing' */
  phase: 'loading',
  coreReady: false,
  room: '',
  roomKey: null,
  nearbyPhotoId: null,
  /** Bangku terdekat yang bisa diduduki ('id:sisi') & status duduk */
  nearbySeat: null,
  seated: false,
  /** Permintaan emote dari UI/keyboard: { id, n } — n naik setiap permintaan */
  emoteRequest: null,
  /** Objek terdekat yang bisa dipakai & notifikasi */
  nearbyThing: null,
  toast: null, // { title, body, n }
  /** Photo booth: kamera di depan karakter; boothShot naik tiap jepretan, boothPhoto = hasil (data URL) */
  booth: false,
  couplePose: 0, // naik setiap tamu minta foto bareng mempelai
  boothShot: 0,
  boothPhoto: null,
  openPhotoId: null,
  pointerLocked: false,
  settingsOpen: false,
  helpHidden: false,
  /** Kontrol layar sentuh aktif (joystick + geser untuk melihat) */
  touch: isTouchDevice,
  /** Multiplayer (lib/net.js): pemain lain [{ id, name, person }], status koneksi, kode ruang */
  peers: [],
  netStatus: 'off', // 'off' | 'connecting' | 'online' | 'full'
  netToast: null,
  micOn: false, // obrolan suara (lib/voice.js)
  micError: null,
  spawnRequest: 0, // naik = kembali ke titik masuk
  guide: null, // mode dipandu: { i, arrived } (lib/guide.js)
  infoOpen: false, // lembar isi undangan
  roomCode: roomFromUrl(),
  /** Nama tamu hanya dari tautan undangan (?tamu=…), tidak bisa diubah di layar */
  // Dengan Supabase, nama ditentukan lib/guests.js dari kode tamu; tanpa itu langsung dari tautan
  guestName: import.meta.env.VITE_SUPABASE_URL ? 'Tamu' : guestFromUrl() || 'Tamu',
  guestSlug: null,
  guestReady: !(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY),
  rsvpOpen: false, // formulir konfirmasi & ucapan
  settings: loadSettings(),
})

export function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()))
}

export function updateSettings(patch) {
  const settings = { ...store.get().settings, ...patch }
  store.set({ settings })
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* abaikan */
  }
}

/** True bila pemain boleh bergerak (tidak ada modal / menu terbuka) */
export function canControl() {
  const s = store.get()
  return s.phase === 'playing' && !s.openPhotoId && !s.settingsOpen && !s.booth && !s.infoOpen && !s.rsvpOpen
}

/** Minta karakter memutar emote (lihat lib/emotes.js) */
export function requestEmote(id) {
  const n = (store.get().emoteRequest?.n ?? 0) + 1
  store.set({ emoteRequest: { id, n } })
}
