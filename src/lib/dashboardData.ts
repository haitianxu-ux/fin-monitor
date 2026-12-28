import type { DashboardData } from '../types'

declare const __DASHBOARD_CACHE_KEY__: string

export function dashboardJsonUrl(): string {
  const path = `${import.meta.env.BASE_URL}data/dashboard.json`
  const key = typeof __DASHBOARD_CACHE_KEY__ === 'string' ? __DASHBOARD_CACHE_KEY__.trim() : ''
  return key ? `${path}?v=${encodeURIComponent(key)}` : path
}

export async function loadDashboardData(): Promise<DashboardData> {
  const url = dashboardJsonUrl()
  const response = await fetch(url, {
    // GitHub Pages serves this file with max-age=600. Revalidate so a new JS
    // bundle never pairs with a cached pre-deploy snapshot.
    cache: 'no-cache',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`Could not load ${url}`)
  return (await response.json()) as DashboardData
}
