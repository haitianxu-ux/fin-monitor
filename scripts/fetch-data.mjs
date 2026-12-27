#!/usr/bin/env node
/**
 * Config-driven macro data fetcher.
 *
 * Reads config/*.json, pulls historical series from public APIs, and writes
 * public/data/dashboard.json for the static site.
 *
 * Adding a country or World Bank / IMF indicator is a config change plus
 * `npm run fetch`.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const configDir = path.join(rootDir, 'config')
const outDir = path.join(rootDir, 'public', 'data')
const outFile = path.join(outDir, 'dashboard.json')

const WB_BASE = 'https://api.worldbank.org/v2'
const IMF_BASE = 'https://www.imf.org/external/datamapper/api/v1'
const USER_AGENT = 'fin-monitor/1.0 (GitHub Pages dashboard; educational use)'

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'))
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchJson(url, { retries = 4 } = {}) {
  let lastError
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`)
      }
      return await response.json()
    } catch (error) {
      lastError = error
      const wait = 500 * 2 ** (attempt - 1)
      console.warn(`  retry ${attempt}/${retries} after error: ${error.message}`)
      await sleep(wait)
    }
  }
  throw lastError
}

function enabledCountries(countriesConfig) {
  return countriesConfig.countries.filter((country) => country.enabled !== false)
}

function enabledIndicators(indicatorsConfig) {
  return indicatorsConfig.indicators.filter((indicator) => indicator.enabled !== false)
}

async function fetchWorldBankSeries(indicator, countries, startYear) {
  const isoList = countries.map((country) => country.iso3).join(';')
  const endYear = new Date().getUTCFullYear() + 1
  const series = Object.fromEntries(countries.map((country) => [country.iso3, []]))
  let page = 1
  let pages = 1
  let lastUpdated = null
  let sourceName = indicator.sourceName

  while (page <= pages) {
    const url =
      `${WB_BASE}/country/${isoList}/indicator/${indicator.sourceCode}` +
      `?format=json&per_page=20000&date=${startYear}:${endYear}&page=${page}`
    const payload = await fetchJson(url)
    if (!Array.isArray(payload) || payload.length < 2) {
      const message = payload?.message?.[0]?.value || 'Unexpected World Bank response'
      throw new Error(`${indicator.sourceCode}: ${message}`)
    }
    const [meta, rows] = payload
    pages = Number(meta.pages || 1)
    lastUpdated = meta.lastupdated || lastUpdated
    if (!Array.isArray(rows)) {
      page += 1
      continue
    }
    for (const row of rows) {
      const iso3 = row.countryiso3code
      if (!iso3 || !(iso3 in series) || row.value == null) continue
      const year = Number(row.date)
      if (!Number.isFinite(year) || year < startYear) continue
      series[iso3].push({ year, value: Number(row.value) })
      if (row.indicator?.value) sourceName = row.indicator.value
    }
    page += 1
  }

  for (const iso3 of Object.keys(series)) {
    series[iso3].sort((a, b) => a.year - b.year)
  }

  return { series, lastUpdated, officialName: sourceName }
}

async function fetchImfSeries(indicator, countries, startYear) {
  const url = `${IMF_BASE}/${indicator.sourceCode}`
  const payload = await fetchJson(url)
  const values = payload?.values?.[indicator.sourceCode]
  if (!values || typeof values !== 'object') {
    throw new Error(`${indicator.sourceCode}: Unexpected IMF DataMapper response`)
  }

  const series = {}
  for (const country of countries) {
    const countrySeries = values[country.iso3] || values[country.iso2] || {}
    series[country.iso3] = Object.entries(countrySeries)
      .map(([year, value]) => ({ year: Number(year), value: Number(value) }))
      .filter((point) => Number.isFinite(point.year) && point.year >= startYear && Number.isFinite(point.value))
      .sort((a, b) => a.year - b.year)
  }

  return {
    series,
    lastUpdated: payload?.api?.['last-modified'] || null,
    officialName: indicator.label,
  }
}

function latestPoint(points) {
  return points.length ? points[points.length - 1] : null
}

function previousPoint(points, latestYear) {
  for (let i = points.length - 1; i >= 0; i -= 1) {
    if (points[i].year < latestYear) return points[i]
  }
  return null
}

function buildLatest(countries, indicators, seriesByIndicator) {
  const latest = {}
  for (const indicator of indicators) {
    latest[indicator.id] = {}
    for (const country of countries) {
      const points = seriesByIndicator[indicator.id]?.[country.iso3] || []
      const current = latestPoint(points)
      if (!current) {
        latest[indicator.id][country.iso3] = null
        continue
      }
      const previous = previousPoint(points, current.year)
      latest[indicator.id][country.iso3] = {
        year: current.year,
        value: current.value,
        previousYear: previous?.year ?? null,
        previousValue: previous?.value ?? null,
        yoyChange: previous ? current.value - previous.value : null,
      }
    }
  }
  return latest
}

function coverageReport(countries, indicators, seriesByIndicator) {
  const missing = []
  for (const indicator of indicators) {
    for (const country of countries) {
      const points = seriesByIndicator[indicator.id]?.[country.iso3] || []
      if (!points.length) missing.push(`${indicator.id}/${country.iso3}`)
    }
  }
  return missing
}

async function main() {
  const [app, countriesConfig, indicatorsConfig, sectionsConfig, sourcesConfig] = await Promise.all([
    readJson(path.join(configDir, 'app.json')),
    readJson(path.join(configDir, 'countries.json')),
    readJson(path.join(configDir, 'indicators.json')),
    readJson(path.join(configDir, 'sections.json')),
    readJson(path.join(configDir, 'sources.json')),
  ])

  const countries = enabledCountries(countriesConfig)
  const indicators = enabledIndicators(indicatorsConfig)
  const startYear = app.startYear || 2000

  if (!countries.length) throw new Error('No enabled countries in config/countries.json')
  if (!indicators.length) throw new Error('No enabled indicators in config/indicators.json')

  console.log(`Fetching ${indicators.length} indicators for ${countries.length} countries from ${startYear}...`)

  const series = {}
  const indicatorMeta = {}
  const sourceUpdates = {}

  for (const indicator of indicators) {
    process.stdout.write(`  ${indicator.id} (${indicator.source}:${indicator.sourceCode}) ... `)
    let result
    if (indicator.source === 'worldbank') {
      result = await fetchWorldBankSeries(indicator, countries, startYear)
    } else if (indicator.source === 'imf') {
      result = await fetchImfSeries(indicator, countries, startYear)
    } else {
      throw new Error(`Unsupported source "${indicator.source}" for indicator ${indicator.id}`)
    }

    series[indicator.id] = result.series
    indicatorMeta[indicator.id] = {
      officialName: result.officialName,
      lastUpdated: result.lastUpdated,
      source: indicator.source,
      sourceCode: indicator.sourceCode,
    }
    if (result.lastUpdated) sourceUpdates[indicator.source] = result.lastUpdated

    const years = Object.values(result.series)
      .flat()
      .map((point) => point.year)
    const latestYear = years.length ? Math.max(...years) : null
    const observations = Object.values(result.series).reduce((sum, points) => sum + points.length, 0)
    console.log(`${observations} obs, latest ${latestYear ?? 'n/a'}`)
  }

  const missing = coverageReport(countries, indicators, series)
  if (missing.length) {
    console.warn(`Warning: missing series for ${missing.join(', ')}`)
  }

  const latest = buildLatest(countries, indicators, series)
  const fetchedAt = new Date().toISOString()

  const dashboard = {
    meta: {
      fetchedAt,
      startYear,
      sourceUpdates,
      indicatorMeta,
      countryCount: countries.length,
      indicatorCount: indicators.length,
    },
    sources: sourcesConfig.sources,
    series,
    latest,
  }

  await mkdir(outDir, { recursive: true })
  await writeFile(outFile, `${JSON.stringify(dashboard, null, 2)}\n`)
  console.log(`Wrote ${path.relative(rootDir, outFile)} at ${fetchedAt}`)

  const summary = indicators.map((indicator) => {
    const years = countries
      .map((country) => latest[indicator.id][country.iso3]?.year)
      .filter(Boolean)
    return {
      id: indicator.id,
      code: indicator.sourceCode,
      latestMin: years.length ? Math.min(...years) : null,
      latestMax: years.length ? Math.max(...years) : null,
    }
  })
  console.table(summary)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
