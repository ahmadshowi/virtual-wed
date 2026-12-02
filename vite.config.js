import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { attachRooms } from './server/rooms.mjs'

/** Ruangan multiplayer ikut hidup di `npm run dev`, satu port dengan Vite */
const rooms = {
  name: 'museum-rooms',
  configureServer(server) {
    if (server.httpServer) attachRooms(server.httpServer)
  },
}

export default defineConfig({
  plugins: [react(), rooms],
  // host: true → bisa dibuka dari HP di Wi-Fi yang sama
  server: { port: 5173, open: true, host: true },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Hanya React yang dipisah; Three.js ikut potongan ruang 3D yang dimuat belakangan
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react'
        },
      },
    },
  },
})
