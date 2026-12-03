import { store } from '../store'
import { playerState } from './playerState'
import { openSupabaseRoom, supabaseReady } from './supabaseRoom'

/**
 * Klien multiplayer. Daftar pemain (nama, karakter) ada di store → memicu render React;
 * gerakan ada di `peerStates` dan dibaca tiap frame tanpa React.
 */
const SEND_MS = 100
/**
 * Alamat server ruang. Kosong = server yang sama dengan halaman (npm run dev / npm start).
 * Bila tampilan dipasang di Vercel, isi VITE_ROOMS_URL dengan alamat server Node, mis.
 * https://undangan-ruang.onrender.com
 */
const ROOMS_URL = (import.meta.env.VITE_ROOMS_URL || '').replace(/\/+$/, '')
const socketUrl = () => (ROOMS_URL ? `${ROOMS_URL.replace(/^http/, 'ws')}/ws` : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)

/** id → { target: [x, z, facing, speed, duduk, emote], pos: Vector3 | null } */
export const peerStates = new Map()

/** Pesan sinyal suara diteruskan ke lib/voice.js */
let rtcHandler = null
export const onRtc = (fn) => (rtcHandler = fn)
export const sendRtc = (to, d) => send({ t: 'rtc', to, d: JSON.stringify(d) })
export const sendVoice = (on) => send({ t: 'voice', on })
export const myId = () => me
let me = null

let ws = null
let wanted = false
let retry = 0
let retryTimer = 0
let sendTimer = 0
let lastSent = ''
let lastPerson = ''
let lastLook = ''

/** Kursor & posisi gulir saat membaca undangan (0..1) */
export const reader = { x: 0.5, y: 0.5, page: 0 }
let role = null // 'room' (ruang 3D) | 'invite' (halaman undangan)

export function connect(as = 'room') {
  if (ws && role !== as) {
    const old = ws
    ws = null
    old.close()
  }
  role = as
  wanted = true
  retry = 0
  open()
}

export function disconnect() {
  wanted = false
  clearTimeout(retryTimer)
  clearInterval(sendTimer)
  const old = ws
  ws = null
  old?.close()
  peerStates.clear()
  store.set({ peers: [], netStatus: 'off' })
}

function open() {
  clearTimeout(retryTimer)
  if (ws) return
  store.set({ netStatus: 'connecting' })
  // Tanpa server ruang sendiri: Supabase Realtime (bila VITE_SUPABASE_* diisi dan VITE_ROOMS_URL kosong)
  const sock = !ROOMS_URL && supabaseReady() ? openSupabaseRoom() : new WebSocket(socketUrl())
  ws = sock

  sock.onopen = () => {
    if (sock !== ws) return
    const { look } = store.get().settings
    const person = role === 'invite' ? 'w' : store.get().settings.person
    lastPerson = person
    lastLook = look.join()
    send({ t: 'join', room: store.get().roomCode, name: store.get().guestName, person, look })
  }
  sock.onmessage = (e) => sock === ws && handle(JSON.parse(e.data))
  sock.onclose = (e) => {
    if (sock !== ws) return // koneksi lama
    ws = null
    clearInterval(sendTimer)
    peerStates.clear()
    if (e.code === 4001) {
      wanted = false
      store.set({ peers: [], netStatus: 'full' })
      return
    }
    store.set({ peers: [], netStatus: 'connecting' })
    if (wanted) retryTimer = setTimeout(open, Math.min(8000, 800 * 2 ** retry++))
  }
}

function send(msg) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg))
}

function handle(m) {
  if (m.t === 'welcome') {
    retry = 0
    me = m.id
    peerStates.clear()
    m.peers.forEach((p) => peerStates.set(p.id, { target: p.s, pos: null }))
    store.set({ netStatus: 'online', peers: m.peers.map(({ id, name, person, look, voice }) => ({ id, name, person, look, voice })) })
    lastSent = ''
    clearInterval(sendTimer)
    // Interval, bukan useFrame: tetap terkirim saat modal foto menghentikan render 3D
    sendTimer = setInterval(sendState, SEND_MS)
    sendState()
  } else if (m.t === 'join') {
    const { id, name, person, look, voice, s } = m.peer
    peerStates.set(id, { target: s, pos: null })
    store.set((st) => ({ peers: [...st.peers, { id, name, person, look, voice }] }))
    toast(person === 'w' ? `${name} sedang membuka undangan` : `${name} masuk ke ruang virtual`)
  } else if (m.t === 'leave') {
    const gone = store.get().peers.find((p) => p.id === m.id)
    peerStates.delete(m.id)
    store.set((st) => ({ peers: st.peers.filter((p) => p.id !== m.id) }))
    if (gone) toast(gone.person === 'w' ? `${gone.name} menutup undangan` : `${gone.name} keluar`)
  } else if (m.t === 'person') {
    store.set((st) => ({ peers: st.peers.map((p) => (p.id === m.id ? { ...p, person: m.person, look: m.look } : p)) }))
  } else if (m.t === 'voice') {
    store.set((st) => ({ peers: st.peers.map((p) => (p.id === m.id ? { ...p, voice: m.on } : p)) }))
  } else if (m.t === 'rtc') {
    try {
      rtcHandler?.(m.from, JSON.parse(m.d))
    } catch {
      /* sinyal rusak: abaikan */
    }
  } else if (m.t === 'states') {
    for (const [id, s] of m.list) {
      const p = peerStates.get(id) // id sendiri tidak ada di daftar
      if (p) p.target = s
    }
  }
}

function toast(title) {
  store.set((s) => ({ netToast: { title, n: (s.netToast?.n ?? 0) + 1 } }))
}

const r = (v) => Math.round(v * 1000) / 1000

function sendState() {
  const p = playerState
  const { look } = store.get().settings
  const person = role === 'invite' ? 'w' : store.get().settings.person
  if (person !== lastPerson || look.join() !== lastLook) {
    lastPerson = person
    lastLook = look.join()
    send({ t: 'person', person, look })
  }
  const s = role === 'invite' ? [r(reader.x * 10), r(reader.y * 10), r(reader.page * 10), 0, 0, null] : [r(p.position.x), r(p.position.z), r(p.facing), r(p.speed), p.seat ? 1 : 0, p.emote?.name ?? null]
  const key = JSON.stringify(s)
  if (key === lastSent) return
  lastSent = key
  send({ t: 's', s })
}

/** Ada pemain lain yang sedang menempati titik ini? (dipakai saat memilih dudukan) */
export function isSpotTaken(pos, radius = 0.5) {
  for (const { target } of peerStates.values()) {
    if (target?.[4] && Math.hypot(target[0] - pos.x, target[1] - pos.z) < radius) return true
  }
  return false
}
