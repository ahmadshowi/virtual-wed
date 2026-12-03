import { store } from '../store'

/**
 * Data tamu di Supabase (lihat supabase/schema.sql): nama dari kode di tautan, konfirmasi
 * hadir, dan ucapan. Tanpa Supabase, nama diambil langsung dari tautan seperti sebelumnya.
 */
const env = import.meta.env
const origin = env.VITE_SUPABASE_URL ? new URL(env.VITE_SUPABASE_URL).origin : ''
export const hasGuestbook = !!(origin && env.VITE_SUPABASE_ANON_KEY)

async function rpc(name, args = {}) {
  const res = await fetch(`${origin}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || `Gagal (${res.status})`)
  return res.status === 204 ? null : res.json()
}

const cleanSlug = (v) => String(v ?? '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '').slice(0, 40)

/** Tentukan nama tamu sekali saat halaman dibuka */
export async function resolveGuest() {
  if (!hasGuestbook) return
  const slug = cleanSlug(new URLSearchParams(location.search).get('tamu'))
  let name = null
  if (slug) {
    try {
      name = await rpc('guest_name', { p_slug: slug })
    } catch {
      /* Supabase tidak terjangkau: tetap "Tamu" */
    }
  }
  store.set({ guestName: name || 'Tamu', guestSlug: name ? slug : null, guestReady: true })
}

export const myRsvp = async (slug) => (await rpc('my_rsvp', { p_slug: slug }))?.[0] ?? null
export const submitRsvp = (slug, attending, people, message) => rpc('submit_rsvp', { p_slug: slug, p_attending: attending, p_people: people, p_message: message })
export const listWishes = (limit = 60) => rpc('list_wishes', { p_limit: limit })
export const rsvpSummary = async () => (await rpc('rsvp_summary'))?.[0] ?? null

/** Ucapan terbaru, dibagikan ke semua tampilan; diperbarui tiap 30 detik selama ada yang memakai */
let cache = []
let users = 0
let timer = 0
const listeners = new Set()
async function refresh() {
  try {
    cache = await listWishes(60)
    listeners.forEach((l) => l(cache))
  } catch {
    /* coba lagi nanti */
  }
}
export function watchWishes(fn) {
  listeners.add(fn)
  fn(cache)
  if (hasGuestbook && users++ === 0) {
    refresh()
    timer = setInterval(refresh, 30000)
  }
  return () => {
    listeners.delete(fn)
    if (hasGuestbook && --users === 0) clearInterval(timer)
  }
}
export const refreshWishes = refresh
