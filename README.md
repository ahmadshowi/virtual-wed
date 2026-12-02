# Undangan Pernikahan

Satu titik untuk setiap hari bersama, dari `since` (exhibition.js) sampai hari pernikahan. Titik yang sama membentuk potret, kalender, tanggal, dan hitung mundur saat digulir, lalu menyatu jadi satu. Ruang 3D multiplayer adalah pilihan di bagian bawah dan baru diunduh saat dibuka.

- `src/lib/dots.js`: mesin titik (pegas, aliran, gelombang, gravitasi, jejak) di WebGL tanpa pustaka
- `src/lib/dotScenes.js`: bentuk titik dan warna tiap adegan
- `src/hooks/useScrollFx.js`: kecepatan & progres gulir sebagai variabel CSS
- `src/components/ui/Motion.jsx`, `Kinetic.jsx`: pita, odometer, teks acak, kartu 3D, bilah, tombol magnet
- `src/components/ui/Console.jsx`: konsol di pojok kanan bawah (tombol `)
- `coverPhoto`, `coverCrop`, dan `gallery` di `src/data/wedding.js` mengatur foto

React 19, Vite 8, Three.js, React Three Fiber, dan server WebSocket Node kecil di `server/`.

## Menjalankan

Butuh Node.js 20.19 atau lebih baru.

| Perintah | Fungsi |
|---|---|
| `npm install` | Sekali saja |
| `npm run dev` | Pengembangan, bisa dibuka dari HP di Wi-Fi yang sama |
| `npm run build` lalu `npm start` | Server produksi (port dari `PORT`, bawaan 4173) |

Untuk online, pakai hosting yang menjalankan Node terus-menerus dan mendukung WebSocket, satu instance saja.

## Yang diisi

| Isi | File |
|---|---|
| Nama lengkap, orang tua, tanggal, tempat, peta, RSVP WhatsApp | `src/data/wedding.js` (ubah `sample` jadi `false` setelah lengkap) |
| Nama panggilan, nama ruangan, musik | `src/data/exhibition.js` |
| Foto | `src/data/photos.js` dan `public/photos` |
| Pilihan warna karakter | `src/data/looks.js` |
| Denah, lilin, meja, lorong | `src/data/museumLayout.js` |

## Tautan tamu

`https://alamat/?tamu=Bapak+Rizky&ruang=keluarga`

Nama hanya dari tautan dan tidak bisa diubah di layar, tetapi orang yang mengutak-atik tautan tetap bisa menggantinya; ini bukan verifikasi identitas. Tamu dengan kode `ruang` yang sama saling bertemu (maks. 16 orang per ruang). Tanpa `?tamu=` nama jadi "Tamu".

## Ruang 3D

Dibuka dari tombol "Jelajahi" (alamat berakhiran `#jelajah`). Tamu masuk lewat lorong berisi foto dan papan penyambut (sambutan, mempelai, akad, resepsi); papan bisa didekati lalu dibaca lengkap. Pelaminan memakai sofa, lentera, vas, dan pot hasil pindai Poly Haven (CC0, lihat `public/models/props/LICENSE.md`), dengan lantai marmer dan kayu oak.

Tamu bisa diantar otomatis (berhenti di tiap papan) atau jalan sendiri (WASD + mouse, joystick di HP). Di depan panggung ada foto bersama mempelai. Tombol kembali di HP mengembalikan ke undangan.

## Belum ada

RSVP yang tersimpan di server, kata sandi, dan pembagian ruang otomatis. Semua foto bisa dilihat siapa pun yang punya alamat situs.

## Lisensi aset

`public/models/Fasya.glb` berlisensi CC BY-NC-SA 4.0 (nonkomersial). Lihat juga `public/models/LICENSE-Rocketbox.md`. Detail lengkap sumber aset ada di README proyek museum.
