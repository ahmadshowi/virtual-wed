/**
 * Musik latar dari YouTube lewat IFrame Player API resmi (player disembunyikan).
 * Lagu tidak diunduh/disimpan — hanya diputar dari YouTube, jadi butuh internet.
 * Player disiapkan lebih awal (preloadMusic) agar playMusic() bisa dipanggil
 * langsung di dalam gestur klik — wajib di iOS/Safari supaya boleh berbunyi.
 *
 * Mendukung lagu per ruangan / lagu khusus peti (exhibition.music.rooms / .chest) dengan
 * peralihan pudar, dan "ducking" (volume diturunkan) saat video / voice note diputar.
 */
import { exhibition } from '../data/exhibition'

const FADE_MS = 700
const DUCK = 0.15 // volume saat video / voice note diputar (relatif)

let player = null
let ready = false
let wantPlay = false
let enabled = true
let apiPromise = null
let current = null // track yang sedang dimuat di player
let wanted = null // track yang diinginkan
let duck = false
let fade = 0 // 0..1, dikalikan ke volume
let fadeTarget = 1
let timer = null
let switching = false

const cfg = () => exhibition.music ?? {}
const defaultTrack = () => (cfg().youtubeId ? { youtubeId: cfg().youtubeId, start: cfg().start ?? 0 } : null)

/** Track untuk kunci ruangan ('west' | 'hall' | 'east') atau 'chest' */
export function trackFor(key) {
  const c = cfg()
  if (key === 'chest' && c.chest?.youtubeId) return c.chest
  if (c.rooms?.[key]?.youtubeId) return c.rooms[key]
  return defaultTrack()
}

function loadApi() {
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => reject(new Error('YouTube API gagal dimuat (offline?)'))
    document.head.appendChild(s)
  })
  return apiPromise
}

function applyVolume() {
  if (!ready) return
  player.setVolume(Math.round((cfg().volume ?? 0.4) * 100 * fade * (duck ? DUCK : 1)))
}

/** Volume bergerak halus menuju fadeTarget; saat pudar habis & lagu perlu diganti → ganti */
function tick() {
  const step = 50 / FADE_MS
  fade = fadeTarget > fade ? Math.min(fadeTarget, fade + step) : Math.max(fadeTarget, fade - step)
  applyVolume()
  if (switching && fade === 0) {
    switching = false
    current = wanted
    player.loadVideoById({ videoId: current.youtubeId, startSeconds: current.start ?? 0 })
    if (!(wantPlay && enabled)) player.pauseVideo()
    fadeTarget = 1
  }
  if (fade === fadeTarget && !switching) {
    clearInterval(timer)
    timer = null
  }
}
function startTick() {
  if (!timer) timer = setInterval(tick, 50)
}

function sync() {
  if (!ready) return
  if (wanted && current && wanted.youtubeId !== current.youtubeId) {
    switching = true
    fadeTarget = 0
    startTick()
    return
  }
  if (wantPlay && enabled) {
    player.playVideo()
    fadeTarget = 1
  } else player.pauseVideo()
  startTick()
}

export function preloadMusic() {
  const first = defaultTrack()
  if (!first || player) return
  const host = document.createElement('div')
  host.className = 'music-player'
  host.setAttribute('aria-hidden', 'true')
  const target = document.createElement('div')
  host.appendChild(target)
  document.body.appendChild(host)

  current = wanted ?? first
  wanted = current
  player = { playVideo() {}, pauseVideo() {} } // placeholder sampai API siap
  loadApi()
    .then((YT) => {
      player = new YT.Player(target, {
        width: 200,
        height: 200,
        videoId: current.youtubeId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          start: current.start ?? 0,
          playsinline: 1,
          disablekb: 1,
        },
        events: {
          onReady: () => {
            ready = true
            fade = 0
            applyVolume()
            sync()
          },
          // Ulangi lagu saat selesai
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED && current) {
              player.seekTo(current.start ?? 0, true)
              player.playVideo()
            }
          },
        },
      })
    })
    .catch((e) => console.warn('[musik]', e.message))
}

/** Panggil di dalam handler klik/ketuk */
export function playMusic() {
  preloadMusic()
  wantPlay = true
  sync()
}

export function stopMusic() {
  wantPlay = false
  sync()
}

export function setMusicEnabled(on) {
  enabled = on
  sync()
}

/** Ganti lagu sesuai ruangan / peti (pudar keluar → ganti → pudar masuk) */
export function setMusicTrack(key) {
  const t = trackFor(key)
  if (!t) return
  wanted = t
  if (!current) current = t
  sync()
}

/** Turunkan volume musik selama video / voice note diputar */
export function setMusicDuck(on) {
  duck = on
  applyVolume()
}
