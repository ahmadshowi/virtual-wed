import { exhibition } from '../data/exhibition'
import { wedding } from '../data/wedding'

/** Hari-hari bersama: indeks 0 = hari pertama, indeks terakhir = hari pernikahan */
const DAY = 86400000
const utc = (ymd) => Date.parse(`${ymd}T00:00:00Z`)
export const FIRST = utc(exhibition.since)
export const LAST = utc(wedding.events[0].start.slice(0, 10))
export const TOTAL = Math.round((LAST - FIRST) / DAY) + 1

export const dateOf = (index) => new Date(FIRST + index * DAY)
export const indexOf = (ymd) => Math.round((utc(ymd) - FIRST) / DAY)
export const ymd = (date) => date.toISOString().slice(0, 10)
export const number = (n) => n.toLocaleString('id-ID')
const full = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const describe = (index) => `${full.format(dateOf(index))}, hari ke-${number(index + 1)}`

/** Hari ini (WIB) sebagai indeks, dibatasi ke rentang */
export function todayIndex() {
  const now = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
  return Math.max(0, Math.min(TOTAL - 1, indexOf(now)))
}
