import type { CountryConfig, IndicatorConfig, LatestObservation } from '../types'
import { formatIndicatorValue, isWatchBreach, median, scaledValue } from '../lib/format'
import { comparePeriods, formatPeriod, frequencyLabel } from '../lib/period'

interface KpiCardsProps {
  countries: CountryConfig[]
  indicator: IndicatorConfig
  latest: Record<string, LatestObservation | null>
}

function observationPeriod(item: LatestObservation): string {
  return item.period || String(item.year)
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
  const latestPeriods = observations.map((row) => observationPeriod(row.item)).sort(comparePeriods)
  const periodLabel =
    latestPeriods.length === 0
      ? '—'
      : latestPeriods[0] === latestPeriods[latestPeriods.length - 1]
        ? formatPeriod(latestPeriods[0])
        : `${formatPeriod(latestPeriods[0])}–${formatPeriod(latestPeriods[latestPeriods.length - 1])}`

  const medianRaw = medianValue == null ? null : medianValue / (indicator.scale ?? 1)

  return (
    <section className="kpi-grid" aria-label="Summary indicators">
      <article className="kpi-card">
        <p className="kpi-label">Coverage</p>
        <p className="kpi-value">{observations.length}</p>
        <p className="kpi-note">
          economies with {indicator.shortLabel} · {frequencyLabel(indicator.frequency).toLowerCase()} · latest{' '}
          {periodLabel}
        </p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Median latest</p>
        <p className="kpi-value">{formatIndicatorValue(indicator, medianRaw)}</p>
        <p className="kpi-note">
          {indicator.label} · {indicator.unitLabel}
        </p>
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
          {widestDeficit
            ? `${widestDeficit.country.name} · ${formatPeriod(observationPeriod(widestDeficit.item))}`
            : 'No observations'}
          {largestSurplus && largestSurplus.item.value > 0
            ? ` · surplus lead ${largestSurplus.country.shortName}`
            : ''}
        </p>
      </article>
    </section>
  )
}
