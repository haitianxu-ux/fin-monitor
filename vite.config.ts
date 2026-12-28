import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pagesBase = process.env.GITHUB_PAGES === 'true' ? '/fin-monitor/' : '/'
const rootDir = dirname(fileURLToPath(import.meta.url))

function dashboardCacheKey(): string {
  try {
    const snapshot = JSON.parse(readFileSync(resolve(rootDir, 'public/data/dashboard.json'), 'utf8')) as {
      meta?: { fetchedAt?: string }
    }
    if (snapshot.meta?.fetchedAt) return snapshot.meta.fetchedAt
  } catch {
    // Fall through to a build-time stamp when the snapshot is missing or unreadable.
  }
  return process.env.GITHUB_RUN_ID || String(Date.now())
}

export default defineConfig({
  plugins: [react()],
  base: pagesBase,
  define: {
    __DASHBOARD_CACHE_KEY__: JSON.stringify(dashboardCacheKey()),
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
})
