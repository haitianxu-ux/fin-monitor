import type { CountryConfig, SeriesPoint } from '../types'
import { comparePeriods, pointPeriod } from './period'

export function periodsInWindow(
  pointsByCountry: Record<string, SeriesPoint[]>,
  windowCount: number | null,
): string[] {
  const periods = new Set<string>()
  for (const points of Object.values(pointsByCountry)) {
    for (const point of points) {
      const period = pointPeriod(point)
      if (period) periods.add(period)
    }
  }
  const sorted = [...periods].sort(comparePeriods)
  if (!sorted.length || windowCount == null) return sorted
  return sorted.slice(-windowCount)
}

export function yearsInWindow(pointsByCountry: Record<string, SeriesPoint[]>, windowYears: number | null): number[] {
  return periodsInWindow(pointsByCountry, windowYears).map((period) => Number(period.slice(0, 4)))
}

export function chartRows(
  countries: CountryConfig[],
  pointsByCountry: Record<string, SeriesPoint[]>,
  periods: string[],
): Array<Record<string, number | string | null>> {
  const lookup = Object.fromEntries(
    countries.map((country) => [
      country.iso3,
      Object.fromEntries(
        (pointsByCountry[country.iso3] || []).map((point) => [pointPeriod(point), point.value]),
      ),
    ]),
  )

  return periods.map((period) => {
    const row: Record<string, number | string | null> = { period }
    for (const country of countries) {
      const value = lookup[country.iso3]?.[period]
      row[country.iso3] = value == null ? null : value
    }
    return row
  })
}

export function sparklinePoints(points: SeriesPoint[], count = 10): SeriesPoint[] {
  return points.slice(-count)
}

export function sparklineCount(frequency: string | undefined): number {
  if (frequency === 'monthly') return 24
  if (frequency === 'quarterly') return 12
  return 10
}
