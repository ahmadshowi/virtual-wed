/**
 * DATA PERNIKAHAN — satu-satunya file yang perlu diisi untuk isi undangan.
 * Semua nilai bertanda (contoh) harus diganti. Setelah lengkap, ubah `sample` jadi false
 * supaya tanda "Data contoh" hilang.
 */
export const wedding = {
  sample: true,

  /** Urutan sama dengan `people` di exhibition.js */
  couple: {
    a: { fullName: 'Showi (nama lengkap)', parents: 'Putra dari Bapak (contoh) dan Ibu (contoh)' },
    b: { fullName: 'Fasya (nama lengkap)', parents: 'Putri dari Bapak (contoh) dan Ibu (contoh)' },
  },

  /** Foto sampul & galeri: id dari photos.js. coverCrop = titik tengah & lebar potongan potret (0..1) */
  coverPhoto: 'gurun-jingga',
  coverCrop: { x: 0.47, y: 0.45, w: 0.48 },
  gallery: ['arus-angin', 'cakrawala-laut', 'gema-lingkaran', 'pantai-senja', 'kabut-pagi', 'orbit-emas'],

  opening: 'Dengan penuh rasa syukur, kami mengundang Anda untuk hadir dan mendoakan pernikahan kami.',
  closing: 'Kehadiran dan doa Anda adalah kehormatan bagi kami sekeluarga.',

  /** Acara. start/end memakai zona WIB (+07:00). mapsUrl boleh kosong. */
  events: [
    { id: 'akad', title: 'Akad nikah', start: '2027-06-12T09:00:00+07:00', end: '2027-06-12T10:30:00+07:00', venue: 'Nama tempat akad (contoh)', address: 'Alamat lengkap (contoh)', mapsUrl: '' },
    { id: 'resepsi', title: 'Resepsi', start: '2027-06-12T11:00:00+07:00', end: '2027-06-12T14:00:00+07:00', venue: 'Nama gedung resepsi (contoh)', address: 'Alamat lengkap (contoh)', mapsUrl: '' },
  ],
  dresscode: 'Krem, putih gading, atau hijau zaitun (contoh)',

  /** Konfirmasi lewat WhatsApp: nomor format 62… tanpa tanda plus. Kosong = tombol tidak tampil. */
  rsvp: { whatsapp: '', deadline: '2027-06-01' },

  attire: {
    a: { kind: 'groom', main: '#24262b' },
    b: { kind: 'bride', main: '#fbf7ee' },
  },
  /** Warna dasar pakaian model di bawah baju pengantin */
  outfits: {
    a: { Wolf3D_Outfit_Top: '#24262b', Wolf3D_Outfit_Bottom: '#24262b', Wolf3D_Outfit_Footwear: '#141416' },
    b: { Wolf3D_Outfit_Top: '#fbf7ee', Wolf3D_Outfit_Footwear: '#efe6d6' },
  },
  greetings: ['Terima kasih sudah datang.', 'Senang sekali Anda ada di sini.', 'Mohon doanya untuk kami.'],
}

const fmt = (opt) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...opt })
export const longDate = (iso) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
const clock = (iso) => fmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))
export const timeRange = (e) => `${clock(e.start)} – ${clock(e.end)} WIB`
export const daysLeft = () => Math.ceil((new Date(wedding.events[0].start) - Date.now()) / 86400000)

/** Berkas kalender berisi semua acara */
export function calendarFile(title) {
  const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '')
  const esc = (s) => s.replace(/[\\,;]/g, '\\$&')
  const items = wedding.events.flatMap((e) => [
    'BEGIN:VEVENT',
    `UID:${e.id}-${stamp(e.start)}@undangan`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${esc(`${e.title} ${title}`)}`,
    `LOCATION:${esc(`${e.venue}, ${e.address}`)}`,
    'END:VEVENT',
  ])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Undangan//ID', ...items, 'END:VCALENDAR'].join('\r\n')
}
