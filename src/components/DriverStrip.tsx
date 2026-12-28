import { macroConfig } from '../lib/config'
import { formatDriverChange, formatDriverValue, type DriverReading } from '../lib/macro'
import { Sparkline } from './Sparkline'

interface DriverStripProps {
  drivers: DriverReading[]
  lookbackLabel: string
}

export function DriverStrip({ drivers, lookbackLabel }: DriverStripProps) {
  return (
    <section className="driver-grid" aria-label="Underlying macro drivers">
      {macroConfig.series.map((series) => {
        const reading = drivers.find((item) => item.id === series.id)
        const change = reading?.change ?? null
        const higherIsSupportive = series.id === 'sp500'
        const tone =
          change == null || change === 0 ? '' : higherIsSupportive ? (change > 0 ? 'down' : 'up') : change > 0 ? 'up' : 'down'
        return (
          <article key={series.id} className="kpi-card driver-card">
            <p className="kpi-label">{series.shortLabel}</p>
            <p className="kpi-value">{formatDriverValue(reading?.latestValue ?? null, series.decimals, series.unit)}</p>
            <p className={`kpi-note driver-change ${tone}`}>
              {lookbackLabel} {reading ? formatDriverChange(reading, series.unit, series.decimals) : '—'}
              {reading?.latestDate ? ` · ${reading.latestDate}` : ''}
            </p>
            <Sparkline
              points={(reading?.sparkline || []).map((point) => ({ period: point.date, value: point.value }))}
              color="#0f766e"
              width={220}
              height={36}
            />
            <p className="driver-note">{series.notes}</p>
          </article>
        )
      })}
    </section>
  )
}
