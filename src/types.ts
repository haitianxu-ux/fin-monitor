export type RegionId = 'em-asia' | 'latam' | 'emea' | string
export type Frequency = 'annual' | 'quarterly' | 'monthly'
export type SectionKind = 'external-balances' | 'macro-regimes'
export type MacroLookbackId = '3m' | '6m' | '1y' | string
export type MacroTrailStepId = '1m' | '6m' | '1y' | string
export type RatesRegime = 'bullish' | 'bearish'
export type RiskRegime = 'on' | 'off'
export type RegimeId = 'goldilocks' | 'reflation' | 'crisis' | 'inflation-shock'

export interface RegionConfig {
  id: string
  label: string
}

export interface TimeWindowConfig {
  id: string
  label: string
  years?: number | null
  count?: number | null
}

export interface AppConfig {
  title: string
  subtitle: string
  siteUrl: string
  repository: string
  startYear: number
  defaultSectionId: string
  timeWindows: TimeWindowConfig[]
  timeWindowsByFrequency?: Partial<Record<Frequency, TimeWindowConfig[]>>
  defaultTimeWindowId: string
  defaultTimeWindowIdByFrequency?: Partial<Record<Frequency, string>>
  regions: RegionConfig[]
}

export interface CountryConfig {
  iso3: string
  iso2: string
  name: string
  shortName: string
  region: string
  color: string
  enabled?: boolean
}

export interface WatchThreshold {
  value: number
  label: string
  direction: 'below' | 'above'
}

export interface SdmxIndicatorConfig {
  agency: string
  dataflow: string
  version?: string
  key: string
  sampleCountry?: string
  sampleKey?: string
}

export interface DerivedIndicatorConfig {
  kind: 'pct_gdp'
  numeratorId: string
  gdpFrequency: 'quarterly' | 'monthly'
}

export interface IndicatorConfig {
  id: string
  label: string
  shortLabel: string
  description: string
  source: string
  sourceCode: string
  sourceName: string
  frequency?: Frequency
  startPeriod?: string
  unit: 'percent_gdp' | 'usd' | string
  unitLabel: string
  decimals: number
  scale?: number
  higherIsBetter?: boolean
  zeroLine?: boolean
  watchThreshold?: WatchThreshold
  enabled?: boolean
  sdmx?: SdmxIndicatorConfig
  derived?: DerivedIndicatorConfig
}

export interface SectionConfig {
  id: string
  label: string
  title: string
  description: string
  kind?: SectionKind
  indicatorIds: string[]
  defaultIndicatorId: string
  kpiIndicatorId?: string
  enabled?: boolean
}

export interface MacroLookbackConfig {
  id: MacroLookbackId
  label: string
  months: number
  role?: string
}

export interface MacroTrailStepConfig {
  id: MacroTrailStepId
  label: string
  months: number
  historyMonths?: number | null
}

export interface MacroSeriesConfig {
  id: string
  fredId: string
  label: string
  shortLabel: string
  unit: string
  unitLabel: string
  decimals: number
  role: 'rates' | 'risk' | 'usd' | string
  required?: boolean
  higherIsRiskOff?: boolean
  notes: string
}

export interface MacroImplication {
  label: string
  mark: string
  tone: 'up' | 'down' | 'mixed' | string
}

export interface MacroRegimeConfig {
  id: RegimeId
  number: number
  name: string
  shortName: string
  tone: 'best' | 'mixed' | 'bad' | 'worst' | string
  badge: string
  takeaway: string
  rates: RatesRegime
  risk: RiskRegime
  summary: string
  implications: {
    emfx: MacroImplication
    emCredit: MacroImplication
    emLocalRates: MacroImplication
    usd: MacroImplication
  }
}

export interface MacroConfig {
  id: string
  title: string
  defaultLookbackId: MacroLookbackId
  defaultTrailStepId: MacroTrailStepId
  trajectoryMonths: number
  lookbacks: MacroLookbackConfig[]
  trailSteps: MacroTrailStepConfig[]
  series: MacroSeriesConfig[]
  regimes: MacroRegimeConfig[]
  methodology: string[]
}

export interface MacroObservation {
  date: string
  value: number
}

export interface MacroSeriesSnapshot {
  id: string
  fredId: string
  lastUpdated: string | null
  observations: MacroObservation[]
}

export interface MacroSnapshot {
  asOf: string | null
  startDate: string
  series: Record<string, MacroSeriesSnapshot>
}

export interface SourceConfig {
  id: string
  name: string
  homepage: string
  api: string
  notes: string
}

export interface SeriesPoint {
  period?: string
  year?: number
  value: number
  estimated?: boolean
  gdpMethod?: string
}

export interface LatestObservation {
  period?: string
  year: number
  value: number
  previousPeriod?: string | null
  previousYear: number | null
  previousValue: number | null
  yoyChange: number | null
  estimated?: boolean
  gdpMethod?: string | null
}

export interface DashboardData {
  meta: {
    fetchedAt: string
    startYear: number
    sourceUpdates: Record<string, string>
    indicatorMeta: Record<
      string,
      {
        officialName: string
        lastUpdated: string | null
        source: string
        sourceCode: string
        frequency?: Frequency
      }
    >
    countryCount: number
    indicatorCount: number
  }
  sources: SourceConfig[]
  series: Record<string, Record<string, SeriesPoint[]>>
  latest: Record<string, Record<string, LatestObservation | null>>
  macro?: MacroSnapshot
}

export type SortKey = 'country' | 'region' | 'period' | 'year' | 'value' | 'yoy'
export type SortDir = 'asc' | 'desc'
