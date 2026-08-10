import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves a project site from /<repo-name>/, so assets need that
// prefix or they 404. Netlify / Vercel / Cloudflare Pages serve from the root.
// Set BASE_PATH at build time for Pages:
//   BASE_PATH=/college-tracker/ npm run build
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH || '/',
  server: { port: 5173, open: true },
})
