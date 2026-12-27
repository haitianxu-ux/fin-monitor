import type {
  CountryConfig,
  IndicatorConfig,
  LatestObservation,
  SeriesPoint,
  SortDir,
  SortKey,
} from '../types'
import { regionLabel } from '../lib/config'
import {
  displayEpsilon,
  formatChange,
  formatIndicatorValue,
  isWatchBreach,
  scaledValue,
  trendDirection,
} from '../lib/format'
import { changeLabel, comparePeriods, formatPeriod } from '../lib/period'
import { sparklineCount, sparklinePoints } from '../lib/series'
import { Sparkline } from './Sparkline'

interface SnapshotTableProps {
  countries: CountryConfig[]
  indicator: IndicatorConfig
  latest: Record<string, LatestObservation | null>
  series: Record<string, SeriesPoint[]>
  sortKey: SortKey
  sortDir: SortDir
  onSort: (key: SortKey) => void
}

function sortIndicator(active: boolean, dir: SortDir) {
  if (!active) return ''
  return dir === 'asc' ? ' ↑' : ' ↓'
}

function observationPeriod(item: LatestObservation | null | undefined): string {
  if (!item) return ''
  return item.period || String(item.year)
}

export function SnapshotTable({
  countries,
  indicator,
  latest,
  series,
  sortKey,
  sortDir,
  onSort,
}: SnapshotTableProps) {
  const rows = countries.map((country) => ({
    country,
    latest: latest[country.iso3],
    spark: sparklinePoints(series[country.iso3] || [], sparklineCount(indicator.frequency)),
  }))

  const sorted = [...rows].sort((a, b) => {
    const direction = sortDir === 'asc' ? 1 : -1
    if (sortKey === 'country') return a.country.name.localeCompare(b.country.name) * direction
    if (sortKey === 'region') {
      return (regionLabel[a.country.region] || a.country.region).localeCompare(
        regionLabel[b.country.region] || b.country.region,
      ) * direction
    }
    if (sortKey === 'year' || sortKey === 'period') {
      return comparePeriods(observationPeriod(a.latest) || '0000', observationPeriod(b.latest) || '0000') * direction
    }
    if (sortKey === 'yoy') return ((a.latest?.yoyChange ?? -Infinity) - (b.latest?.yoyChange ?? -Infinity)) * direction
    return ((a.latest?.value ?? -Infinity) - (b.latest?.value ?? -Infinity)) * direction
  })

  return (
    <div className="table-wrap">
      <table className="snapshot">
        <thead>
          <tr>
            <th onClick={() => onSort('country')}>Country{sortIndicator(sortKey === 'country', sortDir)}</th>
            <th onClick={() => onSort('region')}>Region{sortIndicator(sortKey === 'region', sortDir)}</th>
            <th className="num" onClick={() => onSort('period')}>
              Period{sortIndicator(sortKey === 'period' || sortKey === 'year', sortDir)}
            </th>
            <th className="num" onClick={() => onSort('value')}>
              Latest{sortIndicator(sortKey === 'value', sortDir)}
            </th>
            <th className="num" onClick={() => onSort('yoy')}>
              {changeLabel(indicator.frequency)}
              {sortIndicator(sortKey === 'yoy', sortDir)}
            </th>
            <th>Trend</th>
            <th>Recent path</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ country, latest: observation, spark }) => {
            const watch = isWatchBreach(indicator, observation?.value)
            const yoy = observation?.yoyChange ?? null
            const trend = trendDirection(
              yoy == null ? null : scaledValue(indicator, yoy),
              displayEpsilon(indicator),
            )
            return (
              <tr key={country.iso3} className={watch ? 'watch' : undefined}>
                <td>
                  <span className="country-cell">
                    <span className="swatch" style={{ background: country.color }} />
                    {country.name}
                  </span>
                </td>
                <td>{regionLabel[country.region] || country.region}</td>
                <td className="num">{formatPeriod(observationPeriod(observation) || null)}</td>
                <td className={`num ${observation && observation.value < 0 ? 'neg' : observation ? 'pos' : ''}`}>
                  {formatIndicatorValue(indicator, observation?.value)}
                  {observation?.estimated ? <span className="est-flag"> est.</span> : null}
                </td>
                <td className={`num ${yoy == null ? '' : yoy < 0 ? 'neg' : 'pos'}`}>{formatChange(indicator, yoy)}</td>
                <td>
                  {trend === 'na'
                    ? '—'
                    : trend === 'flat'
                      ? '■ Flat'
                      : (trend === 'up') === (indicator.higherIsBetter !== false)
                        ? '▲ Improving'
                        : '▼ Softer'}
                </td>
                <td>
                  <Sparkline points={spark} color={country.color} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
