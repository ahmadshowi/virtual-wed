# Undangan Pernikahan

Satu titik untuk setiap hari bersama, dari `since` (exhibition.js) sampai hari pernikahan. Titik yang sama membentuk potret, kalender, tanggal, dan hitung mundur saat digulir, lalu menyatu jadi satu. Ruang 3D multiplayer adalah pilihan di bagian bawah dan baru diunduh saat dibuka.

- `src/lib/dots.js`: mesin titik (pegas, aliran, gelombang, gravitasi, jejak) di WebGL tanpa pustaka
- `src/lib/dotScenes.js`: bentuk titik dan warna tiap adegan
- `src/hooks/useScrollFx.js`: kecepatan & progres gulir sebagai variabel CSS
- `src/components/ui/Motion.jsx`, `Kinetic.jsx`: odometer, teks acak, kartu 3D, bilah, tombol magnet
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

## Online

**Cara termudah (tanpa server sendiri): Supabase Realtime.** Buat proyek gratis di supabase.com, buka Settings → API, lalu isi di Vercel (Settings → Environment Variables) dan deploy ulang:

- `VITE_SUPABASE_URL` = Project URL
- `VITE_SUPABASE_ANON_KEY` = publishable / anon key (jangan service_role)

Kehadiran tamu, gerakan, dan sinyal suara lewat Supabase (`src/lib/supabaseRoom.js`); `server/rooms.mjs` tidak dipakai. Gerakan dikirim paling sering 2,5× per detik agar muat di batas paket gratis. Bila `VITE_ROOMS_URL` diisi, server ruang sendiri yang dipakai.

**Atau server ruang sendiri:**

Ruang tamu (bertemu tamu lain di undangan dan di ruang 3D) butuh server Node yang terus berjalan: `server/rooms.mjs`. **Vercel hanya menyajikan tampilan**, jadi di Vercel tamu tidak akan saling bertemu sampai servernya dipasang di tempat lain.

1. **Server ruang di Render:** Render → New → Blueprint → pilih repo ini (`render.yaml` sudah disiapkan). Catat alamatnya, mis. `https://undangan-ruang.onrender.com`, lalu buka `/health` dan pastikan tertulis `ok`.
2. **Vercel:** Settings → Environment Variables → `VITE_ROOMS_URL` = alamat dari langkah 1 → deploy ulang.
3. Atau cukup pakai alamat Render untuk semuanya (tampilan + server), tanpa Vercel.

**Shared hosting (cPanel):** bisa bila ada menu **Setup Node.js App** (Node 20 ke atas) dan hosting mengizinkan WebSocket. Application root = folder proyek, startup file = `app.cjs`, lalu jalankan `npm ci` dan `npm run build` dari menu itu. Cek `https://domainmu/health` harus tertulis `ok`. Kalau tamu tetap tidak saling bertemu, hosting itu memblokir WebSocket: pasang tampilan di shared hosting (unggah isi `dist/`) dan servernya di Render, dengan `VITE_ROOMS_URL` diisi sebelum `npm run build`. Tanpa menu Node.js, shared hosting hanya bisa menyajikan tampilan.

Server Render paket gratis tertidur saat sepi dan butuh beberapa puluh detik untuk bangun; cek harga dan batasnya di situs Render sebelum hari-H. Selama server belum tersambung, undangan tetap tampil normal, hanya tanpa tamu lain.

## Ngobrol pakai suara

Di ruang 3D ada tombol mikrofon (kanan bawah). Mikrofon mati secara bawaan; tamu menyalakannya sendiri dan browser meminta izin. Suara mengalir langsung antarperangkat (WebRTC, `src/lib/voice.js`), server ruang hanya meneruskan sinyal perkenalan. Suara terdengar dari arah karakternya dan makin pelan saat menjauh (hilang di atas 14 m); tiap tamu tersambung ke maksimal 8 tamu terdekat. Nama tamu yang sedang bicara berwarna jingga.

- **Wajib HTTPS** (atau `localhost`); di `http://` biasa tombolnya menampilkan pesan.
- Pencari jalur bawaan: STUN publik Google. Sebagian jaringan (data seluler, Wi-Fi kantor) butuh server relay TURN; isi `VITE_ICE_SERVERS` dengan daftar server ICE dalam format JSON, mis. `[{"urls":"turn:turn.contoh.com:3478","username":"…","credential":"…"}]`. Tanpa relay, tamu di jaringan seperti itu tetap bisa masuk tapi tidak terdengar.

## Belum ada

RSVP yang tersimpan di server, kata sandi, dan pembagian ruang otomatis. Semua foto bisa dilihat siapa pun yang punya alamat situs.

## Lisensi aset

`public/models/Fasya.glb` berlisensi CC BY-NC-SA 4.0 (nonkomersial). Lihat juga `public/models/LICENSE-Rocketbox.md`. Detail lengkap sumber aset ada di README proyek museum.
