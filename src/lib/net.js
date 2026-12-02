import { store } from '../store'
import { playerState } from './playerState'

/**
 * Klien multiplayer. Daftar pemain (nama, karakter) ada di store → memicu render React;
 * gerakan ada di `peerStates` dan dibaca tiap frame tanpa React.
 */
const SEND_MS = 100

/** id → { target: [x, z, facing, speed, duduk, emote], pos: Vector3 | null } */
export const peerStates = new Map()

let ws = null
let wanted = false
let retry = 0
let retryTimer = 0
let sendTimer = 0
let lastSent = ''
let lastPerson = ''
let lastLook = ''

export function connect() {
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
  const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  ws = sock

  sock.onopen = () => {
    if (sock !== ws) return
    const { person, look } = store.get().settings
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
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

function handle(m) {
  if (m.t === 'welcome') {
    retry = 0
    peerStates.clear()
    m.peers.forEach((p) => peerStates.set(p.id, { target: p.s, pos: null }))
    store.set({ netStatus: 'online', peers: m.peers.map(({ id, name, person, look }) => ({ id, name, person, look })) })
    lastSent = ''
    clearInterval(sendTimer)
    // Interval, bukan useFrame: tetap terkirim saat modal foto menghentikan render 3D
    sendTimer = setInterval(sendState, SEND_MS)
    sendState()
  } else if (m.t === 'join') {
    const { id, name, person, look, s } = m.peer
    peerStates.set(id, { target: s, pos: null })
    store.set((st) => ({ peers: [...st.peers, { id, name, person, look }] }))
    toast(`${name} masuk`)
  } else if (m.t === 'leave') {
    const gone = store.get().peers.find((p) => p.id === m.id)
    peerStates.delete(m.id)
    store.set((st) => ({ peers: st.peers.filter((p) => p.id !== m.id) }))
    if (gone) toast(`${gone.name} keluar`)
  } else if (m.t === 'person') {
    store.set((st) => ({ peers: st.peers.map((p) => (p.id === m.id ? { ...p, person: m.person, look: m.look } : p)) }))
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
  const { person, look } = store.get().settings
  if (person !== lastPerson || look.join() !== lastLook) {
    lastPerson = person
    lastLook = look.join()
    send({ t: 'person', person, look })
  }
  const s = [r(p.position.x), r(p.position.z), r(p.facing), r(p.speed), p.seat ? 1 : 0, p.emote?.name ?? null]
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
