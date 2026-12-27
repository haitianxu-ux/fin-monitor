import type { CountryConfig, IndicatorConfig } from '../types'
import { formatScaledValue } from '../lib/format'
import { formatPeriod, frequencyLabel } from '../lib/period'

interface TooltipEntry {
  dataKey?: string | number
  value?: number | string | null
  color?: string
}

interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string | number
  countries: CountryConfig[]
  indicator: IndicatorConfig
}

export function ChartTooltip({ active, payload, label, countries, indicator }: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  const countryByIso = Object.fromEntries(countries.map((country) => [country.iso3, country]))
  const rows = payload
    .filter((entry) => entry.value != null && entry.dataKey && countryByIso[String(entry.dataKey)])
    .map((entry) => {
      const iso3 = String(entry.dataKey)
      return {
        iso3,
        name: countryByIso[iso3].shortName,
        color: entry.color || countryByIso[iso3].color,
        value: Number(entry.value),
      }
    })
    .sort((a, b) => b.value - a.value)

  return (
    <div className="tooltip">
      <h3>
        {formatPeriod(label)} · {frequencyLabel(indicator.frequency)}
      </h3>
      {rows.map((row) => (
        <div className="tooltip-row" key={row.iso3}>
          <span>
            <span className="swatch" style={{ background: row.color, marginRight: 6 }} />
            {row.name}
          </span>
          <span>{formatScaledValue(indicator, row.value)}</span>
        </div>
      ))}
    </div>
  )
}
