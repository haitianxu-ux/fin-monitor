import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CountryConfig, IndicatorConfig } from '../types'
import { formatNumber, scaledValue } from '../lib/format'
import { ChartTooltip } from './ChartTooltip'

interface TrajectoryChartProps {
  rows: Array<Record<string, number | string | null>>
  countries: CountryConfig[]
  indicator: IndicatorConfig
  showZeroLine: boolean
  showWatchLine: boolean
}

export function TrajectoryChart({
  rows,
  countries,
  indicator,
  showZeroLine,
  showWatchLine,
}: TrajectoryChartProps) {
  const scaledRows = rows.map((row) => {
    const next: Record<string, number | string | null> = { period: row.period }
    for (const country of countries) {
      const value = row[country.iso3]
      next[country.iso3] = value == null ? null : scaledValue(indicator, Number(value))
    }
    return next
  })

  const watch = indicator.watchThreshold
  const yTick = (value: number) =>
    indicator.unit === 'percent_gdp' ? `${formatNumber(value, 0)}%` : formatNumber(value, 0)
  const monthly = indicator.frequency === 'monthly'

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={scaledRows} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
          <CartesianGrid stroke="#e4ebf1" vertical={false} />
          <XAxis
            dataKey="period"
            tick={{ fill: '#5b6b7c', fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: '#d7e0e8' }}
            minTickGap={monthly ? 28 : 18}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: '#5b6b7c', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={yTick}
            width={64}
          />
          <Tooltip content={<ChartTooltip countries={countries} indicator={indicator} />} />
          <Legend
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value) => countries.find((country) => country.iso3 === value)?.shortName || value}
          />
          {showZeroLine && indicator.zeroLine !== false ? (
            <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" />
          ) : null}
          {showWatchLine && watch ? (
            <ReferenceLine y={watch.value} stroke="#b54708" strokeDasharray="5 4" />
          ) : null}
          {countries.map((country) => (
            <Line
              key={country.iso3}
              type="monotone"
              dataKey={country.iso3}
              name={country.iso3}
              stroke={country.color}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
