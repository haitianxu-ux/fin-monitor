import type { IndicatorConfig } from '../types'

export function scaledValue(indicator: IndicatorConfig, value: number): number {
  return value * (indicator.scale ?? 1)
}

export function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function formatScaledValue(indicator: IndicatorConfig, scaled: number | null | undefined): string {
  if (scaled == null || Number.isNaN(scaled)) return '—'
  const formatted = formatNumber(scaled, indicator.decimals)
  if (indicator.unit === 'percent_gdp') return `${formatted}%`
  return formatted
}

export function formatIndicatorValue(indicator: IndicatorConfig, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return formatScaledValue(indicator, scaledValue(indicator, value))
}

export function displayEpsilon(indicator: IndicatorConfig): number {
  return 0.5 * 10 ** -indicator.decimals
}

export function formatChange(indicator: IndicatorConfig, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  const scaled = scaledValue(indicator, value)
  const rounded = Number(scaled.toFixed(indicator.decimals))
  const formatted = formatNumber(Math.abs(rounded), indicator.decimals)
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  if (indicator.unit === 'percent_gdp') return `${sign}${formatted} pp`
  return `${sign}${formatted}`
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toISOString().replace('T', ' ').slice(0, 16)} UTC`
}

export function trendDirection(
  change: number | null | undefined,
  epsilon = 1e-12,
): 'up' | 'down' | 'flat' | 'na' {
  if (change == null || Number.isNaN(change)) return 'na'
  if (Math.abs(change) < epsilon) return 'flat'
  return change > 0 ? 'up' : 'down'
}

export function isWatchBreach(indicator: IndicatorConfig, value: number | null | undefined): boolean {
  if (value == null || !indicator.watchThreshold) return false
  const scaled = scaledValue(indicator, value)
  if (indicator.watchThreshold.direction === 'below') {
    return scaled <= indicator.watchThreshold.value
  }
  return scaled >= indicator.watchThreshold.value
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}
