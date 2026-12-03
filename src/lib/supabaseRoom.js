import { RealtimeClient } from '@supabase/realtime-js'

/**
 * Pengganti server/rooms.mjs lewat Supabase Realtime: tidak perlu server sendiri.
 * Bentuknya meniru WebSocket ke server ruang (send/onmessage/onclose), jadi lib/net.js tidak
 * perlu tahu bedanya. Siapa yang hadir dicatat lewat Presence; gerakan & sinyal suara lewat Broadcast.
 *
 * Paket gratis Supabase membatasi pesan per detik untuk seluruh proyek, jadi gerakan dikirim
 * paling sering 2,5× per detik dan hanya saat berubah; tamu yang membaca undangan cukup
 * memperbarui posisinya tiap beberapa detik.
 */
const MOVE_MS = 400
const READER_MS = 4000
const MAX_PLAYERS = 40
const LEAVE_GRACE_MS = 4000 // pembaruan kehadiran bisa membuat tamu hilang sesaat

let client = null
export const supabaseReady = () => !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

function getClient() {
  if (!client) {
    // Terima juga alamat yang tersalin lengkap dengan /rest/v1/
    const url = new URL(import.meta.env.VITE_SUPABASE_URL).origin.replace(/^http/, 'ws')
    client = new RealtimeClient(`${url}/realtime/v1`, { params: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, eventsPerSecond: 20 } })
  }
  return client
}

export function openSupabaseRoom() {
  const id = crypto.randomUUID()
  const sock = { readyState: 0, onopen: null, onmessage: null, onclose: null }
  const emit = (m) => sock.onmessage?.({ data: JSON.stringify(m) })
  let channel = null
  let meta = null // data kehadiran saya: { name, person, look, voice, s }
  let known = new Map() // id → data kehadiran tamu lain yang sudah diumumkan
  let welcomed = false
  let closed = false
  let pending = null
  let lastMove = 0
  let lastPresence = 0
  let flushTimer = 0
  const leaving = new Map() // id → timer: baru diumumkan keluar bila tetap hilang

  const track = () => channel?.track(meta).catch(() => {})
  const info = (key, m) => ({ id: key, name: m.name, person: m.person, look: m.look, voice: !!m.voice, s: m.s ?? null })

  function sync() {
    const state = channel.presenceState()
    const now = new Map()
    for (const [key, metas] of Object.entries(state)) if (key !== id && metas[0]) now.set(key, metas[0])
    if (!welcomed) {
      if (!meta) return
      welcomed = true
      if (now.size >= MAX_PLAYERS) return finish(4001)
      known = now
      emit({ t: 'welcome', id, peers: [...now].map(([k, m]) => info(k, m)) })
      return
    }
    for (const [k, m] of now) {
      if (leaving.has(k)) {
        clearTimeout(leaving.get(k))
        leaving.delete(k)
      }
      const before = known.get(k)
      if (!before) emit({ t: 'join', peer: info(k, m) })
      else {
        if (before.person !== m.person || JSON.stringify(before.look) !== JSON.stringify(m.look)) emit({ t: 'person', id: k, person: m.person, look: m.look })
        if (!!before.voice !== !!m.voice) emit({ t: 'voice', id: k, on: !!m.voice })
        // Tamu yang membaca undangan: posisinya ikut data kehadiran
        if (m.person === 'w' && m.s && JSON.stringify(before.s) !== JSON.stringify(m.s)) emit({ t: 'states', list: [[k, m.s]] })
      }
    }
    for (const [k, m] of known) {
      if (now.has(k) || leaving.has(k)) continue
      now.set(k, m) // anggap masih ada sampai masa tunggu habis
      leaving.set(
        k,
        setTimeout(() => {
          leaving.delete(k)
          if (channel.presenceState()[k]) return
          known.delete(k)
          emit({ t: 'leave', id: k })
        }, LEAVE_GRACE_MS),
      )
    }
    known = now
  }

  function flush() {
    flushTimer = 0
    if (!pending || closed) return
    lastMove = Date.now()
    channel.send({ type: 'broadcast', event: 'st', payload: { id, s: pending } })
    pending = null
  }

  function finish(code = 1006) {
    if (closed) return
    closed = true
    sock.readyState = 3
    clearTimeout(flushTimer)
    leaving.forEach(clearTimeout)
    if (channel) getClient().removeChannel(channel)
    sock.onclose?.({ code })
  }

  sock.send = (raw) => {
    const m = JSON.parse(raw)
    if (m.t === 'join') {
      meta = { name: m.name, person: m.person, look: m.look, voice: false, s: null }
      const room = String(m.room || 'utama')
      channel = getClient().channel(`ruang-${room}`, { config: { broadcast: { self: false }, presence: { key: id, enabled: true } } })
      channel
        .on('presence', { event: 'sync' }, sync)
        .on('broadcast', { event: 'st' }, ({ payload }) => payload?.id && emit({ t: 'states', list: [[payload.id, payload.s]] }))
        .on('broadcast', { event: 'rtc' }, ({ payload }) => payload?.to === id && emit({ t: 'rtc', from: payload.from, d: payload.d }))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') track()
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') finish()
        })
    } else if (!meta) {
      /* belum bergabung */
    } else if (m.t === 's') {
      if (meta.person === 'w') {
        // Pembaca undangan: cukup sesekali lewat kehadiran
        meta.s = m.s
        if (Date.now() - lastPresence > READER_MS) {
          lastPresence = Date.now()
          track()
        }
        return
      }
      pending = m.s
      if (!flushTimer) flushTimer = setTimeout(flush, Math.max(0, MOVE_MS - (Date.now() - lastMove)))
    } else if (m.t === 'person') {
      Object.assign(meta, { person: m.person, look: m.look })
      track()
    } else if (m.t === 'voice') {
      meta.voice = m.on === true
      track()
    } else if (m.t === 'rtc') {
      channel.send({ type: 'broadcast', event: 'rtc', payload: { to: m.to, from: id, d: m.d } })
    }
  }
  sock.close = () => finish(1000)

  // Sambungan dibuat oleh pesan 'join' pertama, seperti WebSocket yang baru terbuka
  queueMicrotask(() => {
    sock.readyState = 1
    sock.onopen?.()
  })
  return sock
}
