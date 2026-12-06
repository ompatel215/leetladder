import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts', // not *.spec.ts, so vitest doesn't pick these up
  timeout: 10 * 60_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://localhost:5199' },
  webServer: [
    // The judge sweep imports src/ modules directly, so it runs against the dev server.
    { command: 'npm run dev -- --port 5199 --strictPort', url: 'http://localhost:5199', reuseExistingServer: !process.env.CI },
    // The production build, served with vercel.json's security headers (see vite.config.ts).
    { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
  ],
})
