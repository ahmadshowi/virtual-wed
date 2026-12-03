import http from 'node:http'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'
import { attachRooms } from './rooms.mjs'

/** Server produksi: menyajikan hasil build (dist/) dan ruangan multiplayer di satu port */
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const serve = sirv(dist, { etag: true })
const port = Number(process.env.PORT) || 4173

const server = http.createServer((req, res) =>
  // Dipakai hosting untuk memeriksa server hidup
  req.url === '/health' ? res.end('ok') : serve(req, res, () => {
    res.statusCode = 404
    res.end('Tidak ditemukan')
  }),
)
attachRooms(server)
server.listen(port, '0.0.0.0', () => console.log(`Museum berjalan di http://localhost:${port}`))
