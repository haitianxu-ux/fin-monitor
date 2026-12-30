import { macroConfig, regimeById } from './config'
import type {
  MacroLookbackConfig,
  MacroObservation,
  MacroRegimeConfig,
  MacroSeriesSnapshot,
  MacroSnapshot,
  MacroTrailStepConfig,
  RegimeId,
} from '../types'

export interface DriverReading {
  id: string
  latestDate: string | null
  latestValue: number | null
  lookbackDate: string | null
  lookbackValue: number | null
  change: number | null
  pctChange: number | null
  sparkline: MacroObservation[]
}

export interface RegimePoint {
  date: string
  ratesAxis: number
  riskAxis: number
  smileX: number
  regimeId: RegimeId
  yieldChangePp: number | null
  hyChangePp: number | null
  spxReturn: number | null
  vixChange: number | null
  usdReturn: number | null
}

export interface MacroViewModel {
  lookback: MacroLookbackConfig
  trailStep: MacroTrailStepConfig
  asOf: string
  now: RegimePoint
  regime: MacroRegimeConfig
  trajectory: RegimePoint[]
  drivers: DriverReading[]
  readout: string
}

export type SmileZoneId = 'left' | 'middle' | 'right'

export interface SmileZone {
  id: SmileZoneId
  label: string
}

export interface HorizonSummary {
  lookback: MacroLookbackConfig
  role: string
  now: RegimePoint
  regime: MacroRegimeConfig
  smileZone: SmileZone
}

export interface HorizonOverview {
  asOf: string
  horizons: HorizonSummary[]
  alignmentNote: string
}

const SMILE_ZONE_CUT = 1 / 3

const LOOKBACK_ROLES: Record<string, string> = {
  '3m': 'Tactical',
  '6m': 'Medium-term',
  '1y': 'Cyclical',
}

function clamp(value: number, min = -1, max = 1): number {
  return Math.max(min, Math.min(max, value))
}

function lookbackScale(months: number): number {
  return Math.sqrt(months / 6)
}

export function shiftDateMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 0)).getUTCDate()
  const nextDay = Math.min(day, lastDay)
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`
}

export function observationOnOrBefore(points: MacroObservation[], date: string): MacroObservation | null {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    if (points[index].date <= date) return points[index]
  }
  return null
}

function asObservation(point: MacroObservation | null | undefined): MacroObservation | null {
  if (!point?.date) return null
  const value = typeof point.value === 'number' ? point.value : Number(point.value)
  if (!Number.isFinite(value)) return null
  return { date: point.date, value }
}

function seriesPoints(macro: MacroSnapshot, id: string): MacroObservation[] {
  const points = macro.series?.[id]?.observations || []
  return points
    .map((point) => asObservation(point))
    .filter((point): point is MacroObservation => point != null)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

function latestCommonDate(macro: MacroSnapshot): string | null {
  const required = macroConfig.series.filter((item) => item.required !== false)
  const dates = required
    .map((item) => seriesPoints(macro, item.id).at(-1)?.date)
    .filter((date): date is string => Boolean(date))
  if (!dates.length) return macro.asOf
  return dates.sort()[0]
}

function classifyRegime(ratesAxis: number, riskAxis: number): RegimeId {
  const ratesBullish = ratesAxis < 0
  const riskOn = riskAxis >= 0
  if (riskOn && ratesBullish) return 'goldilocks'
  if (riskOn && !ratesBullish) return 'reflation'
  if (!riskOn && ratesBullish) return 'crisis'
  return 'inflation-shock'
}

function smilePosition(ratesAxis: number, riskAxis: number, usdReturn: number | null, spxReturn: number | null): number {
  const crisisPull = Math.max(0, -riskAxis) * (ratesAxis < 0.15 ? 1 : 0.5)
  const usdBoost = usdReturn == null ? 0 : clamp(usdReturn / 0.06, 0, 1)
  const equityBoost = spxReturn == null ? 0 : clamp(spxReturn / 0.1, 0, 1)
  const boomPull =
    Math.max(0, ratesAxis) * (0.58 + 0.28 * Math.max(0, riskAxis) + 0.14 * usdBoost + 0.1 * equityBoost)
  return clamp(boomPull - crisisPull)
}

function scoreAt(macro: MacroSnapshot, asOf: string, lookback: MacroLookbackConfig): RegimePoint | null {
  const start = shiftDateMonths(asOf, -lookback.months)
  const scale = lookbackScale(lookback.months)

  const yieldNow = observationOnOrBefore(seriesPoints(macro, 'us10y'), asOf)
  const yieldThen = observationOnOrBefore(seriesPoints(macro, 'us10y'), start)
  const hyNow = observationOnOrBefore(seriesPoints(macro, 'hyOas'), asOf)
  const hyThen = observationOnOrBefore(seriesPoints(macro, 'hyOas'), start)
  const spxNow = observationOnOrBefore(seriesPoints(macro, 'sp500'), asOf)
  const spxThen = observationOnOrBefore(seriesPoints(macro, 'sp500'), start)
  const vixNow = observationOnOrBefore(seriesPoints(macro, 'vix'), asOf)
  const vixThen = observationOnOrBefore(seriesPoints(macro, 'vix'), start)
  const usdNow = observationOnOrBefore(seriesPoints(macro, 'usdBroad'), asOf)
  const usdThen = observationOnOrBefore(seriesPoints(macro, 'usdBroad'), start)

  if (!yieldNow || !yieldThen) return null

  const hasHy = Boolean(hyNow && hyThen)
  if (hasHy && (!spxNow || !spxThen) && (!vixNow || !vixThen)) return null

  const yieldChangePp = yieldNow.value - yieldThen.value
  const hyChangePp = hasHy && hyNow && hyThen ? hyNow.value - hyThen.value : null
  const spxReturn = spxNow && spxThen && spxThen.value ? spxNow.value / spxThen.value - 1 : null
  const vixChange = vixNow && vixThen ? vixNow.value - vixThen.value : null
  const usdReturn = usdNow && usdThen && usdThen.value ? usdNow.value / usdThen.value - 1 : null
  if (!hasHy && spxReturn == null && vixChange == null) return null

  const ratesAxis = clamp(Math.tanh(yieldChangePp / (0.45 * scale)))

  const parts: Array<{ weight: number; value: number }> = []
  if (hyChangePp != null) parts.push({ weight: 0.4, value: Math.tanh(-hyChangePp / (0.7 * scale)) })
  if (spxReturn != null) parts.push({ weight: 0.35, value: Math.tanh(spxReturn / (0.08 * scale)) })
  if (vixChange != null) parts.push({ weight: 0.25, value: Math.tanh(-vixChange / (5 * scale)) })
  if (!parts.length) return null
  const weightSum = parts.reduce((sum, part) => sum + part.weight, 0)
  const momentum = parts.reduce((sum, part) => sum + part.weight * part.value, 0) / weightSum

  let riskAxis: number
  if (hyNow) {
    const hyLevel = Math.tanh((4.25 - hyNow.value) / 1.4)
    const vixLevel = vixNow ? Math.tanh((19 - vixNow.value) / 6) : 0
    riskAxis = clamp(0.7 * momentum + 0.18 * hyLevel + 0.12 * vixLevel)
  } else {
    const vixLevel = vixNow ? Math.tanh((19 - vixNow.value) / 6) : 0
    riskAxis = clamp((0.7 * momentum + 0.12 * vixLevel) / 0.82)
  }
  const smileX = smilePosition(ratesAxis, riskAxis, usdReturn, spxReturn)

  return {
    date: asOf,
    ratesAxis,
    riskAxis,
    smileX,
    regimeId: classifyRegime(ratesAxis, riskAxis),
    yieldChangePp,
    hyChangePp,
    spxReturn,
    vixChange,
    usdReturn,
  }
}

function monthEnd(year: number, month: number, asOf: string): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const candidate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return candidate > asOf ? asOf : candidate
}

function monthEnds(asOf: string, months: number): string[] {
  const dates: string[] = []
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const monthStart = shiftDateMonths(`${asOf.slice(0, 8)}01`, -offset)
    const [year, month] = monthStart.split('-').map(Number)
    dates.push(monthEnd(year, month, asOf))
  }
  return dates
}

function alignedPeriodEnds(asOf: string, stepMonths: number, startDate: string): string[] {
  const dates: string[] = []
  const start = startDate && startDate < asOf ? startDate : asOf
  let [year, month] = start.split('-').map(Number)
  const [asOfYear, asOfMonth] = asOf.split('-').map(Number)

  while (year < asOfYear || (year === asOfYear && month <= asOfMonth)) {
    const aligned = stepMonths >= 12 ? month === 12 : stepMonths >= 6 ? month === 6 || month === 12 : true
    if (aligned) {
      const date = monthEnd(year, month, asOf)
      if (date >= start && dates.at(-1) !== date) dates.push(date)
    }
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
  }

  if (!dates.length || dates.at(-1) !== asOf) dates.push(asOf)
  return dates
}

function trailDates(macro: MacroSnapshot, asOf: string, trailStep: MacroTrailStepConfig): string[] {
  if (trailStep.months <= 1) {
    return monthEnds(asOf, trailStep.historyMonths || macroConfig.trajectoryMonths)
  }
  const historyStart = trailStep.historyMonths
    ? shiftDateMonths(asOf, -trailStep.historyMonths)
    : macro.startDate || '2018-01-01'
  const startDate = macro.startDate && macro.startDate > historyStart ? macro.startDate : historyStart
  return alignedPeriodEnds(asOf, trailStep.months, startDate)
}

function driverReading(
  seriesId: string,
  snapshot: MacroSeriesSnapshot | undefined,
  asOf: string,
  lookback: MacroLookbackConfig,
): DriverReading {
  const points = snapshot?.observations || []
  const latest = observationOnOrBefore(points, asOf) || points.at(-1) || null
  const lookbackDate = latest ? shiftDateMonths(latest.date, -lookback.months) : null
  const previous = lookbackDate ? observationOnOrBefore(points, lookbackDate) : null
  const sparkStart = latest ? shiftDateMonths(latest.date, -Math.max(lookback.months, 6)) : null
  return {
    id: seriesId,
    latestDate: latest?.date ?? snapshot?.lastUpdated ?? null,
    latestValue: latest?.value ?? null,
    lookbackDate: previous?.date ?? null,
    lookbackValue: previous?.value ?? null,
    change: latest && previous ? latest.value - previous.value : null,
    pctChange: latest && previous && previous.value ? latest.value / previous.value - 1 : null,
    sparkline: sparkStart ? points.filter((point) => point.date >= sparkStart && point.date <= (latest?.date || asOf)) : points.slice(-90),
  }
}

function formatSigned(value: number, decimals: number, suffix = ''): string {
  const rounded = Number(value.toFixed(decimals))
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${Math.abs(rounded).toFixed(decimals)}${suffix}`
}

export function smileZoneFor(smileX: number, regimeId?: RegimeId): SmileZone {
  if (regimeId === 'crisis') return { id: 'left', label: 'Left · safe-haven wing' }
  if (regimeId === 'goldilocks') return { id: 'middle', label: 'Calm middle' }
  if (regimeId === 'reflation' || regimeId === 'inflation-shock') {
    return { id: 'right', label: 'Right · yield-appeal wing' }
  }
  if (smileX < -SMILE_ZONE_CUT) return { id: 'left', label: 'Left · safe-haven wing' }
  if (smileX > SMILE_ZONE_CUT) return { id: 'right', label: 'Right · yield-appeal wing' }
  return { id: 'middle', label: 'Calm middle' }
}

export function lookbackRole(lookback: MacroLookbackConfig): string {
  return lookback.role || LOOKBACK_ROLES[lookback.id] || lookback.label
}

export function formatHorizonYield(changePp: number | null): string {
  if (changePp == null) return '—'
  return formatSigned(changePp * 100, 0, ' bp')
}

export function formatHorizonReturn(change: number | null): string {
  if (change == null) return '—'
  return formatSigned(change * 100, 1, '%')
}

function regimePhrase(regime: MacroRegimeConfig): string {
  return `${regime.number}. ${regime.shortName}`
}

export function buildAlignmentNote(horizons: HorizonSummary[]): string {
  if (horizons.length < 2) return 'Horizon scores are incomplete for this snapshot.'

  const byId = Object.fromEntries(horizons.map((item) => [item.lookback.id, item]))
  const tactical = byId['3m']
  const medium = byId['6m']
  const cyclical = byId['1y']
  const unique = new Set(horizons.map((item) => item.regime.id))

  if (unique.size === 1 && horizons.length === 3) {
    return `All three horizons agree: Tactical, Medium-term, and Cyclical currently map to ${regimePhrase(horizons[0].regime)}.`
  }

  if (tactical && medium && cyclical) {
    if (medium.regime.id === cyclical.regime.id && tactical.regime.id !== medium.regime.id) {
      return `The 3M tactical window reads ${regimePhrase(tactical.regime)}, while the broader 6M and 1Y horizons still show ${regimePhrase(medium.regime)}.`
    }
    if (tactical.regime.id === medium.regime.id && cyclical.regime.id !== tactical.regime.id) {
      return `The 1Y cyclical window reads ${regimePhrase(cyclical.regime)}, while the shorter 3M and 6M horizons show ${regimePhrase(tactical.regime)}.`
    }
    if (tactical.regime.id === cyclical.regime.id && medium.regime.id !== tactical.regime.id) {
      return `The 6M medium-term window reads ${regimePhrase(medium.regime)}, while 3M and 1Y both show ${regimePhrase(tactical.regime)}.`
    }
    return `The three horizons diverge: 3M is ${regimePhrase(tactical.regime)}, 6M is ${regimePhrase(medium.regime)}, and 1Y is ${regimePhrase(cyclical.regime)}.`
  }

  return `The scored horizons diverge: ${horizons
    .map((item) => `${item.lookback.label} is ${regimePhrase(item.regime)}`)
    .join(', ')}.`
}

function buildReadout(now: RegimePoint, lookback: MacroLookbackConfig, regime: MacroRegimeConfig): string {
  const yieldText =
    now.yieldChangePp == null
      ? 'US 10-year yields are unavailable'
      : `US 10-year yields ${now.yieldChangePp >= 0 ? 'rose' : 'fell'} ${formatSigned(now.yieldChangePp * 100, 0, ' bp')}`
  const hyText =
    now.hyChangePp == null
      ? 'HY spreads are unavailable'
      : `HY OAS ${now.hyChangePp >= 0 ? 'widened' : 'tightened'} ${formatSigned(now.hyChangePp * 100, 0, ' bp')}`
  const equityText =
    now.spxReturn == null
      ? now.vixChange == null
        ? 'equity risk gauges are incomplete'
        : `VIX moved ${formatSigned(now.vixChange, 1)}`
      : `the S&P 500 ${now.spxReturn >= 0 ? 'gained' : 'fell'} ${formatSigned(now.spxReturn * 100, 1, '%')}`
  const usdText =
    now.usdReturn == null
      ? 'The broad dollar print is unavailable'
      : `The broad dollar ${now.usdReturn >= 0 ? 'strengthened' : 'weakened'} ${formatSigned(now.usdReturn * 100, 1, '%')}`

  let smileWhy = 'That leaves the reading near the calm middle of the smile, the usual sweet spot for EM FX and credit.'
  if (regime.id === 'crisis') {
    smileWhy =
      'Risk-off demand puts the reading on the left, safe-haven wing of the smile, where USD can firm even if Treasury yields fall.'
  } else if (regime.id === 'goldilocks') {
    smileWhy = 'Falling yields and risk-on markets keep the reading in the calm middle, the usual EM sweet spot.'
  } else if (regime.id === 'reflation') {
    smileWhy =
      'Rising US yields put the reading on the right, yield-appeal wing. Reflation is mixed for EM: growth can support FX and credit, while higher US yields weigh on local rates.'
  } else if (regime.id === 'inflation-shock') {
    smileWhy =
      'Rising US yields and risk-off pressure put the reading on the right wing of the smile, a tougher backdrop for EM funding.'
  }

  return `${yieldText} over ${lookback.label}, ${hyText}, and ${equityText}. ${usdText} over the same window. Markets currently map to ${regime.number}. ${regime.name}. ${smileWhy}`
}

export function buildHorizonOverview(macro: MacroSnapshot | undefined): HorizonOverview | null {
  if (!macro?.series) return null
  const asOf = latestCommonDate(macro)
  if (!asOf) return null

  const horizons = macroConfig.lookbacks
    .map((lookback) => {
      const now = scoreAt(macro, asOf, lookback)
      if (!now) return null
      const regime = regimeById[now.regimeId]
      if (!regime) return null
      return {
        lookback,
        role: lookbackRole(lookback),
        now,
        regime,
        smileZone: smileZoneFor(now.smileX, now.regimeId),
      } satisfies HorizonSummary
    })
    .filter((item): item is HorizonSummary => item != null)

  if (!horizons.length) return null
  return {
    asOf,
    horizons,
    alignmentNote: buildAlignmentNote(horizons),
  }
}

export function buildMacroView(
  macro: MacroSnapshot | undefined,
  lookbackId: string,
  trailStepId = macroConfig.defaultTrailStepId,
): MacroViewModel | null {
  if (!macro?.series) return null
  const lookback = macroConfig.lookbacks.find((item) => item.id === lookbackId) || macroConfig.lookbacks[1]
  const trailStep =
    macroConfig.trailSteps.find((item) => item.id === trailStepId) ||
    macroConfig.trailSteps.find((item) => item.id === macroConfig.defaultTrailStepId) ||
    macroConfig.trailSteps[0]
  const asOf = latestCommonDate(macro)
  if (!asOf) return null
  const now = scoreAt(macro, asOf, lookback)
  if (!now) return null
  const regime = regimeById[now.regimeId]
  if (!regime) return null

  const trajectory = trailDates(macro, asOf, trailStep)
    .map((date) => scoreAt(macro, date, lookback))
    .filter((point): point is RegimePoint => point != null)

  const drivers = macroConfig.series.map((series) =>
    driverReading(series.id, macro.series[series.id], asOf, lookback),
  )

  return {
    lookback,
    trailStep,
    asOf,
    now,
    regime,
    trajectory,
    drivers,
    readout: buildReadout(now, lookback, regime),
  }
}

export function formatDriverValue(value: number | null, decimals: number, unit: string): string {
  if (value == null || Number.isNaN(value)) return '—'
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return unit === 'percent' ? `${formatted}%` : formatted
}

export function formatDriverChange(reading: DriverReading, unit: string, decimals: number): string {
  if (reading.change == null) return '—'
  if (unit === 'percent') return `${formatSigned(reading.change * 100, 0, ' bp')}`
  if (reading.pctChange != null) return formatSigned(reading.pctChange * 100, 1, '%')
  return formatSigned(reading.change, decimals)
}
