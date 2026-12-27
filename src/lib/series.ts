import type { CountryConfig, SeriesPoint } from '../types'

export function yearsInWindow(pointsByCountry: Record<string, SeriesPoint[]>, windowYears: number | null): number[] {
  const years = new Set<number>()
  for (const points of Object.values(pointsByCountry)) {
    for (const point of points) years.add(point.year)
  }
  const sorted = [...years].sort((a, b) => a - b)
  if (!sorted.length || windowYears == null) return sorted
  const latest = sorted[sorted.length - 1]
  const minYear = latest - windowYears + 1
  return sorted.filter((year) => year >= minYear)
}

export function chartRows(
  countries: CountryConfig[],
  pointsByCountry: Record<string, SeriesPoint[]>,
  years: number[],
): Array<Record<string, number | null>> {
  const lookup = Object.fromEntries(
    countries.map((country) => [
      country.iso3,
      Object.fromEntries((pointsByCountry[country.iso3] || []).map((point) => [point.year, point.value])),
    ]),
  )

  return years.map((year) => {
    const row: Record<string, number | null> = { year }
    for (const country of countries) {
      const value = lookup[country.iso3]?.[year]
      row[country.iso3] = value == null ? null : value
    }
    return row
  })
}

export function sparklinePoints(points: SeriesPoint[], count = 10): SeriesPoint[] {
  return points.slice(-count)
}
