import { randomUUID } from 'node:crypto'
import { WebSocketServer } from 'ws'

/**
 * Server ruangan: meneruskan gerakan antarpemain di ruang yang sama. Tidak menyimpan apa pun
 * ke disk; ruang hilang saat pemain terakhir keluar.
 */
export const MAX_PLAYERS = 40 // per ruang (termasuk yang sedang membaca undangan)
const MAX_CONNECTIONS = 200
const TICK_MS = 100
const PING_MS = 20000
const JOIN_TIMEOUT_MS = 5000
const MAX_MSG_PER_SEC = 60 // termasuk sinyal suara (kandidat ICE datang beruntun)
const MAX_SIGNAL = 14000 // panjang maksimum satu pesan sinyal suara (SDP)
const PEOPLE = ['a', 'b', 'w'] // id di src/data/exhibition.js; 'w' = sedang membaca undangan

const cleanRoom = (v) =>
  String(v ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'utama'
const cleanName = (v) =>
  Array.from(String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, 32).join('') || 'Tamu'
const cleanPerson = (v) => (PEOPLE.includes(v) ? v : PEOPLE[0])

/** Penampilan: 6 nomor pilihan kecil (lihat src/data/looks.js) */
const cleanLook = (v) => Array.from({ length: 6 }, (_, i) => (Array.isArray(v) && Number.isInteger(v[i]) && v[i] >= 0 && v[i] < 16 ? v[i] : 0))

/** [x, z, arah hadap, kecepatan, duduk 0/1, emote | null] */
function cleanState(s) {
  if (!Array.isArray(s) || s.length !== 6) return null
  if (!s.slice(0, 4).every(Number.isFinite)) return null
  const lim = (v, m) => Math.max(-m, Math.min(m, v))
  const emote = typeof s[5] === 'string' && /^[A-Za-z]{1,16}$/.test(s[5]) ? s[5] : null
  return [lim(s[0], 18), lim(s[1], 30), lim(s[2], 1000), Math.max(0, lim(s[3], 6)), s[4] ? 1 : 0, emote]
}

/** Pasang server WebSocket di path /ws pada server HTTP mana pun (produksi atau Vite) */
export function attachRooms(httpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 })
  const rooms = new Map() // kode → Map(id → pemain)

  httpServer.on('upgrade', (req, socket, head) => {
    // Upgrade lain (mis. HMR Vite) bukan urusan server ini
    if (req.url.split('?')[0] !== '/ws') return
    if (wss.clients.size >= MAX_CONNECTIONS) return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })

  const send = (ws, msg) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg))
  const broadcast = (room, msg, exceptId) => {
    for (const p of room.values()) if (p.id !== exceptId) send(p.ws, msg)
  }
  const info = (p) => ({ id: p.id, name: p.name, person: p.person, look: p.look, voice: p.voice, s: p.s })

  wss.on('connection', (ws) => {
    let me = null
    let room = null
    let code = null
    let count = 0
    let windowStart = Date.now()
    ws.alive = true
    ws.on('pong', () => (ws.alive = true))
    ws.on('error', () => {})
    const joinTimer = setTimeout(() => !me && ws.terminate(), JOIN_TIMEOUT_MS)

    ws.on('message', (raw) => {
      const now = Date.now()
      if (now - windowStart > 1000) {
        windowStart = now
        count = 0
      }
      if (++count > MAX_MSG_PER_SEC) return ws.terminate()

      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return
      }
      if (!m || typeof m !== 'object') return

      if (m.t === 'join' && !me) {
        code = cleanRoom(m.room)
        const existing = rooms.get(code)
        if (existing && existing.size >= MAX_PLAYERS) return ws.close(4001, 'penuh')
        room = existing ?? new Map()
        rooms.set(code, room)
        me = { id: randomUUID(), ws, name: cleanName(m.name), person: cleanPerson(m.person), s: null, dirty: false, look: cleanLook(m.look), voice: false }
        clearTimeout(joinTimer)
        send(ws, { t: 'welcome', id: me.id, room: code, peers: [...room.values()].map(info) })
        broadcast(room, { t: 'join', peer: info(me) })
        room.set(me.id, me)
      } else if (m.t === 's' && me) {
        const s = cleanState(m.s)
        if (s) {
          me.s = s
          me.dirty = true
        }
      } else if (m.t === 'voice' && me) {
        // Mikrofon dinyalakan / dimatikan
        me.voice = m.on === true
        broadcast(room, { t: 'voice', id: me.id, on: me.voice }, me.id)
      } else if (m.t === 'rtc' && me) {
        // Sinyal suara hanya diteruskan ke satu tamu di ruang yang sama, tidak disimpan
        const to = typeof m.to === 'string' ? room.get(m.to) : null
        if (to && to !== me && typeof m.d === 'string' && m.d.length <= MAX_SIGNAL) send(to.ws, { t: 'rtc', from: me.id, d: m.d })
      } else if (m.t === 'person' && me) {
        me.person = cleanPerson(m.person)
        me.look = cleanLook(m.look)
        broadcast(room, { t: 'person', id: me.id, person: me.person, look: me.look }, me.id)
      }
    })

    ws.on('close', () => {
      clearTimeout(joinTimer)
      if (!me) return
      room.delete(me.id)
      broadcast(room, { t: 'leave', id: me.id })
      if (room.size === 0 && rooms.get(code) === room) rooms.delete(code)
    })
  })

  // Gabungkan semua gerakan satu ruang jadi satu pesan per tick
  const tick = setInterval(() => {
    for (const room of rooms.values()) {
      const moved = []
      for (const p of room.values()) {
        if (!p.dirty) continue
        p.dirty = false
        moved.push([p.id, p.s])
      }
      if (moved.length) broadcast(room, { t: 'states', list: moved })
    }
  }, TICK_MS)

  // Buang koneksi mati (HP terkunci, Wi-Fi putus)
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) {
        ws.terminate()
        continue
      }
      ws.alive = false
      ws.ping()
    }
  }, PING_MS)

  const stop = () => {
    clearInterval(tick)
    clearInterval(ping)
    for (const ws of wss.clients) ws.terminate()
  }
  httpServer.on('close', stop)
  return { rooms, stop }
}
