import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  envDir: '..',
  plugins: [react(),tailwindcss(),],
  // Club sign-in lives on the backend; dev runs it with PUBLIC_URL=http://localhost:5173.
  server: { proxy: { '/auth/club': 'http://localhost:3000' } },
})
