import appJson from '../../config/app.json'
import countriesJson from '../../config/countries.json'
import indicatorsJson from '../../config/indicators.json'
import macroJson from '../../config/macro.json'
import sectionsJson from '../../config/sections.json'
import sourcesJson from '../../config/sources.json'
import type {
  AppConfig,
  CountryConfig,
  Frequency,
  IndicatorConfig,
  MacroConfig,
  MacroRegimeConfig,
  SectionConfig,
  SectionKind,
  SourceConfig,
  TimeWindowConfig,
} from '../types'
import { indicatorFrequency } from './period'

export const appConfig = appJson as AppConfig
export const countries = (countriesJson.countries as CountryConfig[]).filter(
  (country) => country.enabled !== false,
)
export const indicators = (indicatorsJson.indicators as IndicatorConfig[]).filter(
  (indicator) => indicator.enabled !== false,
)
export const sections = (sectionsJson.sections as SectionConfig[]).filter(
  (section) => section.enabled !== false,
)
export const sources = sourcesJson.sources as SourceConfig[]
export const macroConfig = macroJson as MacroConfig

export const countryByIso = Object.fromEntries(countries.map((country) => [country.iso3, country]))
export const indicatorById = Object.fromEntries(indicators.map((indicator) => [indicator.id, indicator]))
export const sectionById = Object.fromEntries(sections.map((section) => [section.id, section]))
export const regionLabel = Object.fromEntries(appConfig.regions.map((region) => [region.id, region.label]))
export const sourceById = Object.fromEntries(sources.map((source) => [source.id, source]))
export const regimeById = Object.fromEntries(macroConfig.regimes.map((regime) => [regime.id, regime])) as Record<
  string,
  MacroRegimeConfig
>

export function sectionKind(section: SectionConfig): SectionKind {
  return section.kind || 'external-balances'
}

export function windowsForFrequency(frequency: Frequency): TimeWindowConfig[] {
  return appConfig.timeWindowsByFrequency?.[frequency] || appConfig.timeWindows
}

export function defaultWindowIdForFrequency(frequency: Frequency): string {
  return (
    appConfig.defaultTimeWindowIdByFrequency?.[frequency] ||
    appConfig.defaultTimeWindowId ||
    windowsForFrequency(frequency).at(-1)?.id ||
    'all'
  )
}

export function frequencyOf(indicator: IndicatorConfig): Frequency {
  return indicatorFrequency(indicator.frequency)
}
