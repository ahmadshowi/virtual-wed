import { store } from '../store'
import { onRtc, sendRtc, sendVoice, myId, peerStates } from './net'
import { playerState } from './playerState'

/**
 * Obrolan suara berdasarkan jarak. Suara mengalir langsung antarperangkat (WebRTC); server ruang
 * hanya meneruskan sinyal perkenalan. Tiap suara diletakkan di posisi karakternya (Web Audio),
 * jadi makin dekat makin keras dan terdengar dari arahnya.
 */
const MAX_LINKS = 8 // tamu terdekat yang disambungkan sekaligus
const HEAR = 14 // meter: di luar ini suara hilang
const ICE = (() => {
  try {
    return JSON.parse(import.meta.env.VITE_ICE_SERVERS || 'null') || [{ urls: 'stun:stun.l.google.com:19302' }]
  } catch {
    return [{ urls: 'stun:stun.l.google.com:19302' }]
  }
})()

let ctx = null
let stream = null
let micAnalyser = null
let running = false
let loop = 0
let unsubscribe = null
const links = new Map() // id → { pc, panner, analyser, source, el }
export const speaking = new Map() // id ('me' untuk diri sendiri) → true saat bersuara
if (import.meta.env.DEV) window.__voice = { links, speaking }

const audio = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)())
const resume = () => audio().resume().catch(() => {})

/** Mulai saat masuk ruang 3D */
export function startVoice() {
  if (running) return
  running = true
  onRtc(handleSignal)
  document.addEventListener('pointerdown', resume, { once: true })
  unsubscribe = store.subscribe(reconcile)
  loop = setInterval(tick, 80)
  reconcile()
}

/** Berhenti saat keluar ruang 3D */
export function stopVoice() {
  running = false
  clearInterval(loop)
  unsubscribe?.()
  onRtc(null)
  for (const id of [...links.keys()]) drop(id)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  micAnalyser = null
  speaking.clear()
  store.set({ micOn: false, micError: null })
}

/** Nyalakan / matikan mikrofon (dipanggil dari ketukan tombol) */
export async function toggleMic() {
  resume()
  const on = !store.get().micOn
  if (on && !stream) {
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'Insecure' })
      stream = window.__voiceFake ? fakeStream() : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (e) {
      const msg =
        e.name === 'Insecure'
          ? 'Mikrofon butuh alamat https://.'
          : e.name === 'NotAllowedError'
            ? 'Izin mikrofon ditolak. Izinkan lewat ikon gembok di bilah alamat.'
            : 'Mikrofon tidak bisa dibuka di perangkat ini.'
      store.set({ micError: msg })
      return
    }
    micAnalyser = audio().createAnalyser()
    micAnalyser.fftSize = 512
    audio().createMediaStreamSource(stream).connect(micAnalyser)
    for (const l of links.values()) addTrack(l)
  }
  stream?.getAudioTracks().forEach((t) => (t.enabled = on))
  store.set({ micOn: on, micError: null })
  sendVoice(on)
  reconcile()
}

/** Sambungkan ke tamu terdekat yang perlu: salah satu dari kami menyalakan mikrofon */
function reconcile() {
  if (!running || !myId()) return
  const { peers, micOn } = store.get()
  const here = playerState.position
  const wanted = peers
    .filter((p) => p.person !== 'w' && (micOn || p.voice))
    .map((p) => {
      const s = peerStates.get(p.id)?.target
      return { id: p.id, d: s ? Math.hypot(s[0] - here.x, s[1] - here.z) : 99 }
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_LINKS)
    .map((p) => p.id)
  const present = new Set(peers.map((p) => p.id))
  for (const [id, l] of [...links]) {
    // Jalur yang dibuka pihak lain dipertahankan selama orangnya masih di ruang: kabar
    // "mikrofon menyala" bisa tiba lebih lambat dari tawarannya. Penutupnya urusan pemulai.
    if (l.remote ? !present.has(id) : !wanted.includes(id)) drop(id)
  }
  // Hanya pemulai yang membuka jalur; pihak lain menunggu tawarannya
  for (const id of wanted) if (!links.has(id) && starts(id)) link(id)
}

/**
 * Satu jalur suara per pasangan tamu. Yang id-nya lebih kecil selalu memulai (menawar), yang lain
 * hanya menjawab: tidak ada tawaran yang bertabrakan. Jalurnya selalu dua arah, jadi menyalakan
 * mikrofon cukup memasang suara ke jalur yang sudah ada, tanpa negosiasi ulang.
 */
const starts = (id) => myId() < id

function link(id) {
  const pc = new RTCPeerConnection({ iceServers: ICE })
  const l = { pc }
  links.set(id, l)
  pc.ontrack = (e) => hear(l, e.streams[0] ?? new MediaStream([e.track]))
  pc.onconnectionstatechange = () => {
    // Jalur putus total: pemulai menawar ulang dengan jalur jaringan baru
    if (pc.connectionState === 'failed' && starts(id) && links.get(id) === l) offer(id, l, true)
    // Pemulai menutup jalurnya: tutup juga di sini
    if ((pc.connectionState === 'failed' || pc.connectionState === 'closed') && l.remote && links.get(id) === l) drop(id)
  }
  if (starts(id)) {
    const t = pc.addTransceiver('audio', { direction: 'sendrecv', streams: stream ? [stream] : [] })
    if (stream) t.sender.replaceTrack(stream.getAudioTracks()[0])
    offer(id, l)
  }
  return l
}

async function offer(id, l, iceRestart = false) {
  try {
    await l.pc.setLocalDescription(await l.pc.createOffer({ iceRestart }))
    await gathered(l.pc)
    if (links.get(id) === l) sendRtc(id, { desc: l.pc.localDescription })
  } catch {
    /* jalur sudah ditutup */
  }
}

/**
 * Tunggu semua jalur jaringan terkumpul, lalu kirim sekali dalam satu deskripsi.
 * Lebih sedikit pesan sinyal: penting di Supabase yang membatasi pesan per detik.
 */
function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => pc.iceGatheringState === 'complete' && done()
    const timer = setTimeout(done, 2500)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

/** Pasang suara mikrofon ke jalur yang sudah ada */
function addTrack(l) {
  const t = l.pc.getTransceivers()[0]
  if (t) t.sender.replaceTrack(stream.getAudioTracks()[0])
}

async function handleSignal(from, { desc }) {
  if (!running || !desc) return
  try {
    if (desc.type === 'offer') {
      // Tawaran baru dari pemulai: selalu mulai dari jalur yang bersih
      if (links.has(from)) drop(from)
      const l = link(from)
      l.remote = true
      await l.pc.setRemoteDescription(desc)
      const t = l.pc.getTransceivers()[0]
      if (t) {
        t.direction = 'sendrecv'
        if (stream) t.sender.replaceTrack(stream.getAudioTracks()[0])
      }
      await l.pc.setLocalDescription(await l.pc.createAnswer())
      await gathered(l.pc)
      if (links.get(from) === l) sendRtc(from, { desc: l.pc.localDescription })
    } else if (desc.type === 'answer') {
      const l = links.get(from)
      if (l && l.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription(desc)
    }
  } catch {
    /* sinyal tidak cocok: pemulai akan menawar ulang saat jalurnya disusun lagi */
  }
}

/** Suara tamu lain: diletakkan di posisi karakternya */
function hear(l, remote) {
  if (l.el) return
  // Chrome baru mengalirkan suara WebRTC ke Web Audio bila juga terpasang di elemen audio
  l.el = new Audio()
  l.el.muted = true
  l.el.srcObject = remote
  l.el.play().catch(() => {})
  const c = audio()
  const panner = c.createPanner()
  Object.assign(panner, { panningModel: 'HRTF', distanceModel: 'linear', refDistance: 1.2, maxDistance: HEAR, rolloffFactor: 1 })
  const analyser = c.createAnalyser()
  analyser.fftSize = 512
  const source = c.createMediaStreamSource(remote)
  source.connect(analyser)
  analyser.connect(panner).connect(c.destination)
  Object.assign(l, { panner, analyser, source })
}

function drop(id) {
  const l = links.get(id)
  if (!l) return
  links.delete(id)
  l.pc.close()
  l.source?.disconnect()
  l.panner?.disconnect()
  if (l.el) l.el.srcObject = null
  speaking.delete(id)
}

const buf = new Uint8Array(512)
function level(analyser) {
  analyser.getByteTimeDomainData(buf)
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += (buf[i] - 128) ** 2
  return Math.sqrt(sum / buf.length) / 128
}

/** Posisi pendengar & sumber suara, dan siapa yang sedang bicara */
let ticks = 0
function tick() {
  // Tamu bergerak: pilih ulang tamu terdekat tiap ±2 detik
  if (++ticks % 25 === 0) reconcile()
  if (!ctx) return
  const L = ctx.listener
  const p = playerState.position
  const f = playerState.viewDir
  const set = (param, v) => (param ? param.setTargetAtTime(v, ctx.currentTime, 0.05) : null)
  if (L.positionX) {
    set(L.positionX, p.x)
    set(L.positionY, 1.5)
    set(L.positionZ, p.z)
    set(L.forwardX, f.x)
    set(L.forwardY, 0)
    set(L.forwardZ, f.z)
  } else {
    L.setPosition(p.x, 1.5, p.z)
    L.setOrientation(f.x, 0, f.z, 0, 1, 0)
  }
  for (const [id, l] of links) {
    const s = peerStates.get(id)?.target
    if (l.panner && s) {
      if (l.panner.positionX) {
        set(l.panner.positionX, s[0])
        set(l.panner.positionY, 1.5)
        set(l.panner.positionZ, s[1])
      } else l.panner.setPosition(s[0], 1.5, s[1])
    }
    if (l.analyser) speaking.set(id, level(l.analyser) > 0.035)
  }
  speaking.set('me', !!(micAnalyser && store.get().micOn && level(micAnalyser) > 0.035))
}

/** Uji tanpa mikrofon: nada sintetis sebagai suara */
function fakeStream() {
  const c = audio()
  const osc = c.createOscillator()
  const gain = c.createGain()
  gain.gain.value = 0.3
  osc.connect(gain)
  const dest = c.createMediaStreamDestination()
  gain.connect(dest)
  osc.start()
  return dest.stream
}
