import type { CountryConfig, IndicatorConfig, LatestObservation } from '../types'
import { formatIndicatorValue, isWatchBreach, median, scaledValue } from '../lib/format'

interface KpiCardsProps {
  countries: CountryConfig[]
  indicator: IndicatorConfig
  latest: Record<string, LatestObservation | null>
}

export function KpiCards({ countries, indicator, latest }: KpiCardsProps) {
  const observations = countries
    .map((country) => {
      const item = latest[country.iso3]
      return item ? { country, item } : null
    })
    .filter((row): row is { country: CountryConfig; item: LatestObservation } => row != null)

  const scaled = observations.map((row) => scaledValue(indicator, row.item.value))
  const medianValue = median(scaled)
  const watchCount = observations.filter((row) => isWatchBreach(indicator, row.item.value)).length
  const widestDeficit = [...observations].sort((a, b) => a.item.value - b.item.value)[0]
  const largestSurplus = [...observations].sort((a, b) => b.item.value - a.item.value)[0]
  const latestYears = observations.map((row) => row.item.year)
  const yearLabel =
    latestYears.length === 0
      ? '—'
      : Math.min(...latestYears) === Math.max(...latestYears)
        ? String(Math.max(...latestYears))
        : `${Math.min(...latestYears)}–${Math.max(...latestYears)}`

  const medianRaw =
    medianValue == null ? null : medianValue / (indicator.scale ?? 1)

  return (
    <section className="kpi-grid" aria-label="Summary indicators">
      <article className="kpi-card">
        <p className="kpi-label">Coverage</p>
        <p className="kpi-value">{observations.length}</p>
        <p className="kpi-note">
          economies with {indicator.shortLabel} · latest {yearLabel}
        </p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Median latest</p>
        <p className="kpi-value">{formatIndicatorValue(indicator, medianRaw)}</p>
        <p className="kpi-note">{indicator.label}</p>
      </article>
      <article className={`kpi-card ${watchCount ? 'watch' : ''}`}>
        <p className="kpi-label">Watch list</p>
        <p className="kpi-value">{indicator.watchThreshold ? watchCount : '—'}</p>
        <p className="kpi-note">
          {indicator.watchThreshold
            ? `at or beyond ${indicator.watchThreshold.label}`
            : 'No watch threshold on this indicator'}
        </p>
      </article>
      <article className={`kpi-card ${widestDeficit && widestDeficit.item.value < 0 ? 'deficit' : 'surplus'}`}>
        <p className="kpi-label">{widestDeficit && widestDeficit.item.value < 0 ? 'Widest deficit' : 'Lowest reading'}</p>
        <p className="kpi-value">
          {widestDeficit ? formatIndicatorValue(indicator, widestDeficit.item.value) : '—'}
        </p>
        <p className="kpi-note">
          {widestDeficit ? `${widestDeficit.country.name} · ${widestDeficit.item.year}` : 'No observations'}
          {largestSurplus && largestSurplus.item.value > 0
            ? ` · surplus lead ${largestSurplus.country.shortName}`
            : ''}
        </p>
      </article>
    </section>
  )
}
