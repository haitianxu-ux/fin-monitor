#!/usr/bin/env node
/**
 * Config-driven macro data fetcher.
 *
 * Reads config/*.json, pulls historical series from public APIs, and writes
 * public/data/dashboard.json for the static site.
 *
 * Adding a country or World Bank / IMF indicator is a config change plus
 * `npm run fetch`. Quarterly and monthly IMF series use the keyless SDMX 3.0
 * API and are declared with an `sdmx` block on the indicator.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const configDir = path.join(rootDir, 'config')
const outDir = path.join(rootDir, 'public', 'data')
const outFile = path.join(outDir, 'dashboard.json')

const WB_BASE = 'https://api.worldbank.org/v2'
const IMF_DATAMAPPER_BASE = 'https://www.imf.org/external/datamapper/api/v1'
const IMF_SDMX3_BASE = 'https://api.imf.org/external/sdmx/3.0'
const IMF_SDMX21_BASE = 'https://api.imf.org/external/sdmx/2.1'
const FRED_CSV_BASE = 'https://fred.stlouisfed.org/graph/fredgraph.csv'
const USER_AGENT = 'fin-monitor/1.0 (GitHub Pages dashboard; educational use)'
const IMF_REQUEST_GAP_MS = 350
const FRED_START_DATE = '2018-01-01'

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'))
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function retryWaitMs(attempt, response) {
  const retryAfter = response?.headers?.get?.('retry-after')
  if (retryAfter) {
    const seconds = Number(retryAfter)
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 30000)
  }
  return Math.min(500 * 2 ** (attempt - 1), 16000)
}

async function fetchResponse(url, { retries = 5, accept = 'application/json' } = {}) {
  let lastError
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    let response
    try {
      response = await fetch(url, {
        headers: { Accept: accept, 'User-Agent': USER_AGENT },
      })
      if (response.status === 429 || response.status >= 500) {
        throw new Error(`HTTP ${response.status} for ${url}`)
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`)
      }
      return response
    } catch (error) {
      lastError = error
      if (attempt === retries) break
      const wait = retryWaitMs(attempt, response)
      console.warn(`  retry ${attempt}/${retries} after error: ${error.message}; waiting ${wait}ms`)
      await sleep(wait)
    }
  }
  throw lastError
}

async function fetchJson(url, options) {
  const response = await fetchResponse(url, options)
  return response.json()
}

async function fetchText(url, options) {
  const response = await fetchResponse(url, options)
  return response.text()
}

function enabledCountries(countriesConfig) {
  return countriesConfig.countries.filter((country) => country.enabled !== false)
}

function enabledIndicators(indicatorsConfig) {
  return indicatorsConfig.indicators.filter((indicator) => indicator.enabled !== false)
}

function indicatorFrequency(indicator) {
  return indicator.frequency || 'annual'
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
      continue
    }
    if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field.length || row.length) {
    row.push(field)
    rows.push(row)
  }
  if (!rows.length) return []
  const headers = rows[0]
  return rows.slice(1).filter((values) => values.some((value) => value !== '')).map((values) => {
    const record = {}
    headers.forEach((header, index) => {
      record[header] = values[index] ?? ''
    })
    return record
  })
}

function normalizePeriod(raw, frequency) {
  if (!raw) return null
  if (frequency === 'monthly') {
    const match = String(raw).match(/^(\d{4})-M(\d{2})$/) || String(raw).match(/^(\d{4})-(\d{2})$/)
    return match ? `${match[1]}-${match[2]}` : null
  }
  if (frequency === 'quarterly') {
    const match = String(raw).match(/^(\d{4})-Q([1-4])$/)
    return match ? `${match[1]}-Q${match[2]}` : null
  }
  const year = Number(String(raw).slice(0, 4))
  return Number.isFinite(year) ? String(year) : null
}

function periodYear(period) {
  const year = Number(String(period).slice(0, 4))
  return Number.isFinite(year) ? year : null
}

function comparePeriods(a, b) {
  return periodIndex(a) - periodIndex(b)
}

function periodIndex(period) {
  const quarter = String(period).match(/^(\d{4})-Q([1-4])$/)
  if (quarter) return Number(quarter[1]) * 4 + Number(quarter[2]) - 1
  const month = String(period).match(/^(\d{4})-(\d{2})$/)
  if (month) return Number(month[1]) * 12 + Number(month[2]) - 1
  return Number(String(period).slice(0, 4)) || 0
}

function samePeriodLastYear(period, frequency) {
  if (frequency === 'annual') return String(Number(period) - 1)
  if (frequency === 'quarterly') {
    const match = String(period).match(/^(\d{4})-Q([1-4])$/)
    return match ? `${Number(match[1]) - 1}-Q${match[2]}` : null
  }
  const match = String(period).match(/^(\d{4})-(\d{2})$/)
  return match ? `${Number(match[1]) - 1}-${match[2]}` : null
}

function startPeriodFor(indicator, app) {
  if (indicator.startPeriod) return indicator.startPeriod
  const frequency = indicatorFrequency(indicator)
  if (frequency === 'quarterly') return `${app.startYear || 2000}-Q1`
  if (frequency === 'monthly') return `${app.startYear || 2000}-M01`
  return String(app.startYear || 2000)
}

function periodOnOrAfter(period, startPeriod, frequency) {
  const start = normalizePeriod(startPeriod, frequency) || startPeriod
  return comparePeriods(period, start) >= 0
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
      series[iso3].push({ period: String(year), year, value: Number(row.value) })
      if (row.indicator?.value) sourceName = row.indicator.value
    }
    page += 1
  }

  for (const iso3 of Object.keys(series)) {
    series[iso3].sort((a, b) => comparePeriods(a.period, b.period))
  }

  return { series, lastUpdated, officialName: sourceName }
}

async function fetchImfSeries(indicator, countries, startYear) {
  const url = `${IMF_DATAMAPPER_BASE}/${indicator.sourceCode}`
  const payload = await fetchJson(url)
  const values = payload?.values?.[indicator.sourceCode]
  if (!values || typeof values !== 'object') {
    throw new Error(`${indicator.sourceCode}: Unexpected IMF DataMapper response`)
  }

  const series = {}
  for (const country of countries) {
    const countrySeries = values[country.iso3] || values[country.iso2] || {}
    series[country.iso3] = Object.entries(countrySeries)
      .map(([year, value]) => ({
        period: String(year),
        year: Number(year),
        value: Number(value),
      }))
      .filter((point) => Number.isFinite(point.year) && point.year >= startYear && Number.isFinite(point.value))
      .sort((a, b) => comparePeriods(a.period, b.period))
  }

  return {
    series,
    lastUpdated: payload?.api?.['last-modified'] || null,
    officialName: indicator.label,
  }
}

function sdmxTimeFilter(startPeriod, frequency) {
  const normalized =
    frequency === 'monthly' && /^\d{4}-\d{2}$/.test(startPeriod)
      ? `${startPeriod.slice(0, 4)}-M${startPeriod.slice(5)}`
      : startPeriod
  return `c%5BTIME_PERIOD%5D=ge:${encodeURIComponent(normalized)}`
}

function sdmxDataUrl(sdmx, key, startPeriod, frequency) {
  const version = sdmx.version || '~'
  return (
    `${IMF_SDMX3_BASE}/data/dataflow/${sdmx.agency}/${sdmx.dataflow}/${version}/${key}` +
    `?${sdmxTimeFilter(startPeriod, frequency)}`
  )
}

function ingestSdmxCsv(csvText, countries, frequency, startPeriod) {
  const records = parseCsv(csvText)
  const series = Object.fromEntries(countries.map((country) => [country.iso3, []]))
  const seen = Object.fromEntries(countries.map((country) => [country.iso3, new Set()]))

  for (const row of records) {
    const iso3 = row.COUNTRY
    if (!iso3 || !(iso3 in series)) continue
    if (row.OBS_VALUE == null || row.OBS_VALUE === '') continue
    const value = Number(row.OBS_VALUE)
    if (!Number.isFinite(value)) continue
    const period = normalizePeriod(row.TIME_PERIOD, frequency)
    if (!period || !periodOnOrAfter(period, startPeriod, frequency)) continue
    if (seen[iso3].has(period)) continue
    seen[iso3].add(period)
    series[iso3].push({
      period,
      year: periodYear(period),
      value,
    })
  }

  for (const iso3 of Object.keys(series)) {
    series[iso3].sort((a, b) => comparePeriods(a.period, b.period))
  }
  return series
}

async function fetchSdmxCsv(url) {
  return fetchText(url, { accept: 'text/csv', retries: 5 })
}

async function fetchImfSdmxLastUpdated(indicator) {
  const sdmx = indicator.sdmx
  if (!sdmx?.sampleKey) return null
  const url =
    `${IMF_SDMX21_BASE}/data/${sdmx.agency},${sdmx.dataflow},latest/${sdmx.sampleKey}` +
    `?startPeriod=${encodeURIComponent(indicator.startPeriod || '2020')}`
  try {
    const csvText = await fetchSdmxCsv(url)
    const rows = parseCsv(csvText)
    const stamp = rows.find((row) => row.UPDATE_DATE)?.UPDATE_DATE || rows.find((row) => row.PUBLICATION_DATE)?.PUBLICATION_DATE
    return stamp || null
  } catch (error) {
    console.warn(`  could not read IMF update stamp for ${indicator.id}: ${error.message}`)
    return null
  }
}

const GDP_CACHE = {
  loaded: false,
  quarterlyGdpUsd: {},
  annualGdpUsd: {},
}

function quarterFromMonth(period) {
  const match = String(period).match(/^(\d{4})-(\d{2})$/)
  if (!match) return null
  const quarter = Math.ceil(Number(match[2]) / 3)
  return `${match[1]}-Q${quarter}`
}

function quartersBetween(startPeriod, endPeriod) {
  const start = String(startPeriod).match(/^(\d{4})-Q([1-4])$/)
  const end = String(endPeriod).match(/^(\d{4})-Q([1-4])$/)
  if (!start || !end) return []
  const out = []
  let year = Number(start[1])
  let quarter = Number(start[2])
  const endYear = Number(end[1])
  const endQuarter = Number(end[2])
  while (year < endYear || (year === endYear && quarter <= endQuarter)) {
    out.push(`${year}-Q${quarter}`)
    quarter += 1
    if (quarter === 5) {
      quarter = 1
      year += 1
    }
  }
  return out
}

function fillPeriodMap(known, periods) {
  const filled = {}
  const methods = {}
  const knownPeriods = Object.keys(known).sort(comparePeriods)
  for (const period of periods) {
    if (known[period] != null && Number.isFinite(known[period])) {
      filled[period] = known[period]
      methods[period] = 'reported'
      continue
    }
    const prev = [...knownPeriods].reverse().find((item) => comparePeriods(item, period) < 0)
    const next = knownPeriods.find((item) => comparePeriods(item, period) > 0)
    if (prev && next) {
      const span = periodIndex(next) - periodIndex(prev)
      const step = periodIndex(period) - periodIndex(prev)
      filled[period] = known[prev] + ((known[next] - known[prev]) * step) / span
      methods[period] = 'interpolated'
    } else if (prev) {
      filled[period] = known[prev]
      methods[period] = 'carried'
    } else if (next) {
      filled[period] = known[next]
      methods[period] = 'carried'
    }
  }
  return { filled, methods }
}

async function fetchSdmxSeriesMap(sdmx, countries, frequency, startPeriod) {
  const countryKey = countries.map((country) => country.iso3).join('+')
  const batchKey = sdmx.key.replaceAll('{countries}', countryKey)
  const csvText = await fetchSdmxCsv(sdmxDataUrl(sdmx, batchKey, startPeriod, frequency))
  return ingestSdmxCsv(csvText, countries, frequency, startPeriod)
}

function seriesToMap(points) {
  return Object.fromEntries((points || []).map((point) => [point.period, point.value]))
}

async function loadGdpCache(countries, app) {
  if (GDP_CACHE.loaded) return GDP_CACHE

  const startPeriod = '2015-Q1'
  console.log('  loading IMF quarterly GDP and exchange rates for % of GDP series...')
  const gdpXdc = await fetchSdmxSeriesMap(
    {
      agency: 'IMF.STA',
      dataflow: 'QNEA',
      version: '~',
      key: '{countries}.B1GQ.V.NSA.XDC.Q',
    },
    countries,
    'quarterly',
    startPeriod,
  )
  await sleep(IMF_REQUEST_GAP_MS)
  const fx = await fetchSdmxSeriesMap(
    {
      agency: 'IMF.STA',
      dataflow: 'ER',
      version: '~',
      key: '{countries}.XDC_USD.PA_RT.Q',
    },
    countries,
    'quarterly',
    startPeriod,
  )
  await sleep(IMF_REQUEST_GAP_MS)
  const annual = await fetchWorldBankSeries(
    {
      sourceCode: 'NY.GDP.MKTP.CD',
      sourceName: 'World Bank Open Data',
    },
    countries,
    2014,
  )

  const endQuarter = `${new Date().getUTCFullYear()}-Q4`
  const neededQuarters = quartersBetween(startPeriod, endQuarter)

  for (const country of countries) {
    const iso3 = country.iso3
    const gdpMap = seriesToMap(gdpXdc[iso3])
    const fxMap = seriesToMap(fx[iso3])
    const annualMap = Object.fromEntries((annual.series[iso3] || []).map((point) => [String(point.year), point.value]))
    const fxFilled = fillPeriodMap(fxMap, neededQuarters)
    const reportedUsd = {}
    for (const period of neededQuarters) {
      if (gdpMap[period] != null && fxFilled.filled[period]) {
        reportedUsd[period] = gdpMap[period] / fxFilled.filled[period]
      }
    }
    const gdpFilled = fillPeriodMap(reportedUsd, neededQuarters)
    const quarterly = {}
    for (const period of neededQuarters) {
      if (gdpFilled.filled[period] != null) {
        const fxEstimated = Boolean(fxFilled.methods[period] && fxFilled.methods[period] !== 'reported')
        const gdpMethod = gdpFilled.methods[period] || 'interpolated'
        quarterly[period] = {
          value: gdpFilled.filled[period],
          method: gdpMethod === 'reported' && !fxEstimated ? 'reported' : fxEstimated && gdpMethod === 'reported' ? fxFilled.methods[period] : gdpMethod,
        }
        continue
      }
      const year = periodYear(period)
      const annualGdp = annualMap[String(year)] || annualMap[String(year - 1)]
      if (annualGdp) {
        quarterly[period] = {
          value: annualGdp / 4,
          method: annualMap[String(year)] ? 'allocated' : 'carried',
        }
      }
    }
    GDP_CACHE.quarterlyGdpUsd[iso3] = quarterly
    GDP_CACHE.annualGdpUsd[iso3] = annualMap
  }

  GDP_CACHE.loaded = true
  return GDP_CACHE
}

async function fetchDerivedPctGdpSeries(indicator, countries, app, seriesByIndicator) {
  const derived = indicator.derived
  const numerator = seriesByIndicator[derived.numeratorId]
  if (!numerator) {
    throw new Error(`${indicator.id}: derived numerator ${derived.numeratorId} has not been fetched`)
  }
  const cache = await loadGdpCache(countries, app)
  const series = {}
  for (const country of countries) {
    const points = []
    for (const point of numerator[country.iso3] || []) {
      const quarter = indicatorFrequency(indicator) === 'monthly' ? quarterFromMonth(point.period) : point.period
      const gdp = cache.quarterlyGdpUsd[country.iso3]?.[quarter]
      if (!gdp || !gdp.value) continue
      const denom = derived.gdpFrequency === 'monthly' ? gdp.value / 3 : gdp.value
      if (!denom) continue
      points.push({
        period: point.period,
        year: point.year,
        value: (point.value / denom) * 100,
        estimated: gdp.method !== 'reported',
        gdpMethod: gdp.method,
      })
    }
    series[country.iso3] = points
  }
  const observations = Object.values(series).reduce((sum, points) => sum + points.length, 0)
  if (!observations) {
    throw new Error(`${indicator.id}: no % of GDP observations could be computed`)
  }
  return {
    series,
    lastUpdated: null,
    officialName: indicator.sourceName || indicator.label,
  }
}

async function fetchImfSdmxSeries(indicator, countries, app) {
  const sdmx = indicator.sdmx
  if (!sdmx?.agency || !sdmx?.dataflow || !sdmx?.key) {
    throw new Error(`${indicator.id}: IMF SDMX indicator is missing sdmx.agency, sdmx.dataflow, or sdmx.key`)
  }

  const frequency = indicatorFrequency(indicator)
  const startPeriod = startPeriodFor(indicator, app)
  const countryKey = countries.map((country) => country.iso3).join('+')
  const batchKey = sdmx.key.replaceAll('{countries}', countryKey)
  const batchUrl = sdmxDataUrl(sdmx, batchKey, startPeriod, frequency)

  let series
  try {
    const csvText = await fetchSdmxCsv(batchUrl)
    series = ingestSdmxCsv(csvText, countries, frequency, startPeriod)
  } catch (error) {
    console.warn(`  batch IMF SDMX request failed for ${indicator.id}: ${error.message}`)
    series = Object.fromEntries(countries.map((country) => [country.iso3, []]))
  }

  const missing = countries.filter((country) => !(series[country.iso3] || []).length)
  if (missing.length) {
    console.warn(`  falling back to per-country IMF requests for ${missing.map((country) => country.iso3).join(', ')}`)
    for (const country of missing) {
      await sleep(IMF_REQUEST_GAP_MS)
      const key = sdmx.key.replaceAll('{countries}', country.iso3)
      const csvText = await fetchSdmxCsv(sdmxDataUrl(sdmx, key, startPeriod, frequency))
      const countrySeries = ingestSdmxCsv(csvText, [country], frequency, startPeriod)
      series[country.iso3] = countrySeries[country.iso3] || []
    }
  }

  const observations = Object.values(series).reduce((sum, points) => sum + points.length, 0)
  if (!observations) {
    throw new Error(`${indicator.id}: IMF SDMX returned no observations`)
  }

  await sleep(IMF_REQUEST_GAP_MS)
  const lastUpdated = await fetchImfSdmxLastUpdated(indicator)

  return {
    series,
    lastUpdated,
    officialName: indicator.sourceName || indicator.label,
  }
}

function latestPoint(points) {
  return points.length ? points[points.length - 1] : null
}

function previousSamePeriod(points, latestPeriod, frequency) {
  const target = samePeriodLastYear(latestPeriod, frequency)
  if (!target) return null
  return points.find((point) => point.period === target) || null
}

function buildLatest(countries, indicators, seriesByIndicator) {
  const latest = {}
  for (const indicator of indicators) {
    latest[indicator.id] = {}
    const frequency = indicatorFrequency(indicator)
    for (const country of countries) {
      const points = seriesByIndicator[indicator.id]?.[country.iso3] || []
      const current = latestPoint(points)
      if (!current) {
        latest[indicator.id][country.iso3] = null
        continue
      }
      const previous = previousSamePeriod(points, current.period, frequency)
      latest[indicator.id][country.iso3] = {
        period: current.period,
        year: current.year,
        value: current.value,
        previousPeriod: previous?.period ?? null,
        previousYear: previous?.year ?? null,
        previousValue: previous?.value ?? null,
        yoyChange: previous ? current.value - previous.value : null,
        estimated: Boolean(current.estimated),
        gdpMethod: current.gdpMethod ?? null,
      }
    }
  }
  return latest
}

function coverageReport(countries, indicators, seriesByIndicator) {
  const missing = []
  const lags = []
  for (const indicator of indicators) {
    const latestPeriods = countries
      .map((country) => {
        const points = seriesByIndicator[indicator.id]?.[country.iso3] || []
        return { iso3: country.iso3, period: points.at(-1)?.period || null, count: points.length }
      })
    const maxPeriod = latestPeriods
      .map((row) => row.period)
      .filter(Boolean)
      .sort(comparePeriods)
      .at(-1)
    for (const row of latestPeriods) {
      if (!row.count) missing.push(`${indicator.id}/${row.iso3}`)
      else if (maxPeriod && row.period !== maxPeriod) {
        lags.push(`${indicator.id}/${row.iso3} latest ${row.period} (cross-country max ${maxPeriod})`)
      }
    }
  }
  return { missing, lags }
}

function parseFredCsv(text, fredId) {
  const rows = parseCsv(text)
  const observations = []
  for (const row of rows) {
    const date = row.observation_date || row.DATE || row.date
    const raw = row[fredId] ?? row.VALUE ?? row.value
    if (!date || raw == null || raw === '' || raw === '.') continue
    const value = Number(raw)
    if (!Number.isFinite(value)) continue
    if (date < FRED_START_DATE) continue
    observations.push({ date, value })
  }
  observations.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return observations
}

async function fetchFredSeries(seriesConfig) {
  const url = `${FRED_CSV_BASE}?id=${encodeURIComponent(seriesConfig.fredId)}`
  const csvText = await fetchText(url, { accept: 'text/csv', retries: 5 })
  const observations = parseFredCsv(csvText, seriesConfig.fredId)
  if (!observations.length) {
    throw new Error(`${seriesConfig.fredId}: FRED returned no usable observations`)
  }
  return {
    id: seriesConfig.id,
    fredId: seriesConfig.fredId,
    lastUpdated: observations.at(-1)?.date || null,
    observations,
  }
}

async function fetchMacroSnapshot(macroConfig) {
  const series = {}
  const missingRequired = []
  for (const item of macroConfig.series) {
    process.stdout.write(`  ${item.id} (fred:${item.fredId}) ... `)
    try {
      const snapshot = await fetchFredSeries(item)
      series[item.id] = snapshot
      console.log(`${snapshot.observations.length} obs, latest ${snapshot.lastUpdated}`)
    } catch (error) {
      console.log(`failed: ${error.message}`)
      if (item.required !== false) missingRequired.push(item.fredId)
      else console.warn(`  optional FRED series ${item.fredId} unavailable`)
    }
  }

  const hasEquity = Boolean(series.sp500?.observations?.length)
  const hasVix = Boolean(series.vix?.observations?.length)
  if (!hasEquity && !hasVix) {
    missingRequired.push('SP500/VIXCLS')
  }
  if (missingRequired.length) {
    throw new Error(`Missing required FRED series: ${missingRequired.join(', ')}`)
  }

  const requiredDates = macroConfig.series
    .filter((item) => item.required !== false)
    .map((item) => series[item.id]?.lastUpdated)
    .filter(Boolean)
    .sort()
  return {
    asOf: requiredDates[0] || null,
    startDate: FRED_START_DATE,
    series,
  }
}

async function main() {
  const [app, countriesConfig, indicatorsConfig, sectionsConfig, sourcesConfig, macroConfig] = await Promise.all([
    readJson(path.join(configDir, 'app.json')),
    readJson(path.join(configDir, 'countries.json')),
    readJson(path.join(configDir, 'indicators.json')),
    readJson(path.join(configDir, 'sections.json')),
    readJson(path.join(configDir, 'sources.json')),
    readJson(path.join(configDir, 'macro.json')),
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
    const sourceLabel = indicator.derived
      ? `derived:${indicator.derived.kind}:${indicator.sourceCode}`
      : indicator.sdmx
        ? `imf-sdmx:${indicator.sdmx.dataflow}:${indicator.sourceCode}`
        : `${indicator.source}:${indicator.sourceCode}`
    process.stdout.write(`  ${indicator.id} (${sourceLabel}) ... `)

    let result
    if (indicator.derived?.kind === 'pct_gdp') {
      result = await fetchDerivedPctGdpSeries(indicator, countries, app, series)
    } else if (indicator.source === 'worldbank') {
      result = await fetchWorldBankSeries(indicator, countries, startYear)
    } else if (indicator.source === 'imf' && indicator.sdmx) {
      result = await fetchImfSdmxSeries(indicator, countries, app)
    } else if (indicator.source === 'imf') {
      result = await fetchImfSeries(indicator, countries, startYear)
    } else {
      throw new Error(`Unsupported source "${indicator.source}" for indicator ${indicator.id}`)
    }

    series[indicator.id] = result.series
    indicatorMeta[indicator.id] = {
      officialName: result.officialName,
      lastUpdated: result.lastUpdated,
      source: indicator.derived ? 'imf-sdmx' : indicator.sdmx ? 'imf-sdmx' : indicator.source,
      sourceCode: indicator.sourceCode,
      frequency: indicatorFrequency(indicator),
    }
    const sourceId = indicator.sdmx ? 'imf-sdmx' : indicator.source
    if (result.lastUpdated) {
      const previous = sourceUpdates[sourceId]
      sourceUpdates[sourceId] =
        !previous || String(result.lastUpdated) > String(previous) ? result.lastUpdated : previous
    }

    const periods = Object.values(result.series)
      .flat()
      .map((point) => point.period)
      .filter(Boolean)
      .sort(comparePeriods)
    const latestPeriod = periods.length ? periods[periods.length - 1] : null
    const observations = Object.values(result.series).reduce((sum, points) => sum + points.length, 0)
    console.log(`${observations} obs, latest ${latestPeriod ?? 'n/a'}`)
  }

  const { missing, lags } = coverageReport(countries, indicators, series)
  if (missing.length) {
    console.warn(`Warning: missing series for ${missing.join(', ')}`)
  }
  if (lags.length) {
    console.warn('Coverage lags:')
    for (const lag of lags) console.warn(`  ${lag}`)
  }

  const latest = buildLatest(countries, indicators, series)
  console.log('Fetching FRED US macro series...')
  const macro = await fetchMacroSnapshot(macroConfig)
  if (macro.asOf) sourceUpdates.fred = macro.asOf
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
    macro,
  }

  await mkdir(outDir, { recursive: true })
  await writeFile(outFile, `${JSON.stringify(dashboard, null, 2)}\n`)
  console.log(`Wrote ${path.relative(rootDir, outFile)} at ${fetchedAt}`)

  const summary = indicators.map((indicator) => {
    const periods = countries
      .map((country) => latest[indicator.id][country.iso3]?.period)
      .filter(Boolean)
      .sort(comparePeriods)
    return {
      id: indicator.id,
      frequency: indicatorFrequency(indicator),
      code: indicator.sourceCode,
      latestMin: periods.length ? periods[0] : null,
      latestMax: periods.length ? periods[periods.length - 1] : null,
    }
  })
  console.table(summary)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
