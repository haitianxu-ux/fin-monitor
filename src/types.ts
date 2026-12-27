export type RegionId = 'em-asia' | 'latam' | 'emea' | string

export interface RegionConfig {
  id: string
  label: string
}

export interface TimeWindowConfig {
  id: string
  label: string
  years: number | null
}

export interface AppConfig {
  title: string
  subtitle: string
  siteUrl: string
  repository: string
  startYear: number
  defaultSectionId: string
  timeWindows: TimeWindowConfig[]
  defaultTimeWindowId: string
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

export interface IndicatorConfig {
  id: string
  label: string
  shortLabel: string
  description: string
  source: string
  sourceCode: string
  sourceName: string
  unit: 'percent_gdp' | 'usd' | string
  unitLabel: string
  decimals: number
  scale?: number
  higherIsBetter?: boolean
  zeroLine?: boolean
  watchThreshold?: WatchThreshold
  enabled?: boolean
}

export interface SectionConfig {
  id: string
  label: string
  title: string
  description: string
  indicatorIds: string[]
  defaultIndicatorId: string
  kpiIndicatorId?: string
  enabled?: boolean
}

export interface SourceConfig {
  id: string
  name: string
  homepage: string
  api: string
  notes: string
}

export interface SeriesPoint {
  year: number
  value: number
}

export interface LatestObservation {
  year: number
  value: number
  previousYear: number | null
  previousValue: number | null
  yoyChange: number | null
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
      }
    >
    countryCount: number
    indicatorCount: number
  }
  sources: SourceConfig[]
  series: Record<string, Record<string, SeriesPoint[]>>
  latest: Record<string, Record<string, LatestObservation | null>>
}

export type SortKey = 'country' | 'region' | 'year' | 'value' | 'yoy'
export type SortDir = 'asc' | 'desc'
