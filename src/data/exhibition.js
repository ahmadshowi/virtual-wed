/**
 * IDENTITAS PAMERAN
 * =================
 * Ganti nama, tanggal, dan teks di sini. Semua tampilan (tiket masuk, dinding judul,
 * nama ruangan, pilihan karakter) membaca dari file ini.
 */
export const exhibition = {
  /** Nama pameran — tampil besar di tiket dan di dinding pintu masuk */
  title: 'Pernikahan Kita',

  /** Dua orang di balik pameran. `character` menentukan model 3D yang dipakai. */
  people: [
    { id: 'a', name: 'Showi', character: 'male' },
    { id: 'b', name: 'Fasya', character: 'female' },
  ],

  /** Tanggal jadian (YYYY-MM-DD) — dicetak di tiket */
  since: '2017-10-01',

  /** Kalimat pendek di bawah judul tiket */
  subtitle: 'dengan bahagia, kami mengundangmu merayakan hari ini bersama',

  /** Nama tiap ruangan (tampil di pojok kiri atas saat menjelajah) */
  rooms: {
    lorong: 'Lorong masuk',
    west: 'Perjalanan Kita',
    hall: 'Pelaminan',
    east: 'Resepsi',
  },

  /**
   * Musik latar (diputar dari YouTube, butuh internet). Ambil ID dari link video:
   * https://www.youtube.com/watch?v=GxldQ9eX2wo → 'GxldQ9eX2wo'. Hapus field ini
   * untuk mematikan musik. Video harus mengizinkan embed.
   */
  music: {
    youtubeId: 'GxldQ9eX2wo',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    volume: 0.35, // 0..1
    start: 0, // detik awal lagu

    /**
     * Opsional: lagu berbeda per ruangan (kunci sama dengan `rooms` di atas). Ruangan yang
     * tidak diisi memakai lagu utama. Lagu berganti dengan pudar saat pindah ruangan. Contoh:
     *   west: { youtubeId: 'xxxxxxxxxxx', title: 'Judul', artist: 'Penyanyi', start: 0 },
     */
    rooms: {},

    /** Opsional: lagu khusus saat peti harta karun dibuka, mis. { youtubeId: 'xxxxxxxxxxx', start: 30 } */
    chest: null,
  },

  /** Panel teks di dinding aula */
  about: {
    title: 'Selamat datang',
    body:
      'Sapa mempelai di pelaminan, lihat perjalanan kami di ruang kiri, ' +
      'lalu berdansa dan berfoto di ruang resepsi sebelah kanan.',
  },
}

/**
 * Model karakter yang tersedia (Sketchfab, CC BY — lihat README bagian 9).
 * Animasi Idle/Walk/Run sudah tertanam di file GLB (lihat tools/retarget_animations.mjs).
 */
export const characters = {
  male: { url: '/models/Showi.glb', label: 'cowok' },
  female: { url: '/models/Fasya.glb', label: 'cewek' },
}

export function personById(id) {
  return exhibition.people.find((p) => p.id === id) ?? exhibition.people[0]
}

/** Orang satunya (pasangan) dari `personId` */
export function partnerOf(personId) {
  return exhibition.people.find((p) => p.id !== personId) ?? exhibition.people[1]
}

export function characterUrlFor(personId) {
  return characters[personById(personId).character].url
}
