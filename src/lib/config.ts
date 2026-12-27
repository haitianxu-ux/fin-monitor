import appJson from '../../config/app.json'
import countriesJson from '../../config/countries.json'
import indicatorsJson from '../../config/indicators.json'
import sectionsJson from '../../config/sections.json'
import sourcesJson from '../../config/sources.json'
import type {
  AppConfig,
  CountryConfig,
  IndicatorConfig,
  SectionConfig,
  SourceConfig,
} from '../types'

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

export const countryByIso = Object.fromEntries(countries.map((country) => [country.iso3, country]))
export const indicatorById = Object.fromEntries(indicators.map((indicator) => [indicator.id, indicator]))
export const sectionById = Object.fromEntries(sections.map((section) => [section.id, section]))
export const regionLabel = Object.fromEntries(appConfig.regions.map((region) => [region.id, region.label]))
