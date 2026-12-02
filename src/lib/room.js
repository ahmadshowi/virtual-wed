const ROOM_KEY = 'ruang' // ?ruang=kode di alamat
const GUEST_KEY = 'tamu' // ?tamu=Nama+Tamu
const MAX_NAME = 32 // sama dengan server/rooms.mjs

export function guestFromUrl() {
  return (new URLSearchParams(location.search).get(GUEST_KEY) ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME)
}

export const cleanRoomCode = (v) => v.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24)

export function roomFromUrl() {
  return cleanRoomCode(new URLSearchParams(location.search).get(ROOM_KEY) ?? '') || 'utama'
}

/** Tautan undangan ke ruang ini; `keepGuest` = untuk bilah alamat tamu itu sendiri */
export function inviteUrl(code, keepGuest = false) {
  const url = new URL(location.href)
  url.hash = ''
  if (!keepGuest) url.searchParams.delete(GUEST_KEY) // undangan bernama tidak ikut tersebar
  url.searchParams.set(ROOM_KEY, code)
  return url.toString()
}
