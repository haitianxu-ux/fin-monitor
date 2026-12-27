import type { Frequency, SeriesPoint } from '../types'

const QUARTER_RE = /^(\d{4})-Q([1-4])$/
const MONTH_RE = /^(\d{4})-(\d{2})$/
const IMF_MONTH_RE = /^(\d{4})-M(\d{2})$/
const YEAR_RE = /^(\d{4})$/

export function inferFrequency(period: string): Frequency {
  if (QUARTER_RE.test(period)) return 'quarterly'
  if (MONTH_RE.test(period) || IMF_MONTH_RE.test(period)) return 'monthly'
  return 'annual'
}

export function pointPeriod(point: SeriesPoint): string {
  if (point.period) return normalizePeriod(point.period)
  if (point.year != null) return String(point.year)
  return ''
}

export function normalizePeriod(raw: string): string {
  const imfMonth = raw.match(IMF_MONTH_RE)
  if (imfMonth) return `${imfMonth[1]}-${imfMonth[2]}`
  return raw
}

export function periodYear(period: string): number {
  const year = Number(period.slice(0, 4))
  return Number.isFinite(year) ? year : 0
}

export function comparePeriods(a: string, b: string): number {
  return periodIndex(a) - periodIndex(b)
}

export function periodIndex(period: string): number {
  const quarter = period.match(QUARTER_RE)
  if (quarter) return Number(quarter[1]) * 4 + Number(quarter[2]) - 1
  const month = period.match(MONTH_RE) || period.match(IMF_MONTH_RE)
  if (month) return Number(month[1]) * 12 + Number(month[2]) - 1
  const year = period.match(YEAR_RE)
  if (year) return Number(year[1])
  return 0
}

export function shiftPeriod(period: string, steps: number, frequency: Frequency): string {
  if (frequency === 'annual') {
    return String(periodYear(period) + steps)
  }
  if (frequency === 'quarterly') {
    const match = period.match(QUARTER_RE)
    if (!match) return period
    const index = Number(match[1]) * 4 + Number(match[2]) - 1 + steps
    const year = Math.floor(index / 4)
    const quarter = (index % 4) + 1
    return `${year}-Q${quarter}`
  }
  const match = period.match(MONTH_RE) || period.match(IMF_MONTH_RE)
  if (!match) return period
  const index = Number(match[1]) * 12 + Number(match[2]) - 1 + steps
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return `${year}-${String(month).padStart(2, '0')}`
}

export function samePeriodLastYear(period: string, frequency: Frequency): string {
  if (frequency === 'annual') return String(periodYear(period) - 1)
  if (frequency === 'quarterly') return shiftPeriod(period, -4, 'quarterly')
  return shiftPeriod(period, -12, 'monthly')
}

export function formatPeriod(period: string | number | null | undefined): string {
  if (period == null || period === '') return '—'
  return normalizePeriod(String(period))
}

export function frequencyLabel(frequency: Frequency | undefined): string {
  if (frequency === 'quarterly') return 'Quarterly'
  if (frequency === 'monthly') return 'Monthly'
  return 'Annual'
}

export function changeLabel(frequency: Frequency | undefined): string {
  if (frequency === 'quarterly') return 'YoY same quarter'
  if (frequency === 'monthly') return 'YoY same month'
  return 'YoY'
}

export function indicatorFrequency(frequency: Frequency | undefined): Frequency {
  return frequency || 'annual'
}
