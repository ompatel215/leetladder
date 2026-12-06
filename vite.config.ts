import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// `vite preview` serves the production security headers from vercel.json, so E2E tests run the built app
// under the same Content Security Policy as the real site. (Not the dev server: HMR needs inline scripts.)
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
const siteHeaders: Record<string, string> = Object.fromEntries(
  vercel.headers.find((h: { source: string }) => h.source === '/(.*)').headers.map((h: { key: string; value: string }) => [h.key, h.value]),
)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  preview: { headers: siteHeaders },
})
