import { useEffect, useMemo, useState } from 'react'
import { KpiCards } from './components/KpiCards'
import { MacroRegimeSection } from './components/MacroRegimeSection'
import { SnapshotTable } from './components/SnapshotTable'
import { TrajectoryChart } from './components/TrajectoryChart'
import {
  appConfig,
  countries,
  defaultWindowIdForFrequency,
  frequencyOf,
  indicatorById,
  regionLabel,
  sectionById,
  sectionKind,
  sections,
  sourceById,
  sources,
  windowsForFrequency,
} from './lib/config'
import { formatTimestamp } from './lib/format'
import { changeLabel, frequencyLabel } from './lib/period'
import { chartRows, periodsInWindow } from './lib/series'
import type { DashboardData, SortDir, SortKey } from './types'

const defaultSection = sectionById[appConfig.defaultSectionId] || sections[0]

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sectionId, setSectionId] = useState(defaultSection.id)
  const section = sectionById[sectionId] || defaultSection
  const kind = sectionKind(section)
  const [indicatorId, setIndicatorId] = useState(section.defaultIndicatorId || defaultSection.defaultIndicatorId)
  const [regionId, setRegionId] = useState<string>('all')
  const [selected, setSelected] = useState<string[]>(countries.map((country) => country.iso3))
  const [timeWindowId, setTimeWindowId] = useState(appConfig.defaultTimeWindowId)
  const [showZeroLine, setShowZeroLine] = useState(true)
  const [showWatchLine, setShowWatchLine] = useState(true)
  const [sortKey, setSortKey] = useState<SortKey>('value')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  useEffect(() => {
    const url = `${import.meta.env.BASE_URL}data/dashboard.json`
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ${url}`)
        return response.json()
      })
      .then((payload: DashboardData) => setData(payload))
      .catch((err: Error) => setError(err.message))
  }, [])

  useEffect(() => {
    if (section.defaultIndicatorId) setIndicatorId(section.defaultIndicatorId)
  }, [section.defaultIndicatorId])

  const indicator = indicatorById[indicatorId] || indicatorById[defaultSection.defaultIndicatorId]
  const frequency = frequencyOf(indicator)
  const timeWindows = windowsForFrequency(frequency)

  useEffect(() => {
    const allowed = new Set(timeWindows.map((window) => window.id))
    if (!allowed.has(timeWindowId)) {
      setTimeWindowId(defaultWindowIdForFrequency(frequency))
    }
  }, [frequency, timeWindowId, timeWindows])

  const visibleCountries = useMemo(() => {
    const inRegion = regionId === 'all' ? countries : countries.filter((country) => country.region === regionId)
    return inRegion.filter((country) => selected.includes(country.iso3))
  }, [regionId, selected])

  const regionCountries = regionId === 'all' ? countries : countries.filter((country) => country.region === regionId)
  const timeWindow =
    timeWindows.find((window) => window.id === timeWindowId) ||
    timeWindows.find((window) => window.id === defaultWindowIdForFrequency(frequency)) ||
    timeWindows.at(-1)!
  const seriesForIndicator = data?.series[indicator.id] || {}
  const windowCount = timeWindow.count ?? timeWindow.years ?? null
  const periods = periodsInWindow(seriesForIndicator, windowCount)
  const rows = chartRows(visibleCountries, seriesForIndicator, periods)
  const latest = data?.latest[indicator.id] || {}

  function toggleCountry(iso3: string) {
    setSelected((current) =>
      current.includes(iso3) ? current.filter((item) => item !== iso3) : [...current, iso3],
    )
  }

  function applyRegion(nextRegion: string) {
    setRegionId(nextRegion)
    const nextCountries = nextRegion === 'all' ? countries : countries.filter((country) => country.region === nextRegion)
    setSelected(nextCountries.map((country) => country.iso3))
  }

  function handleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(nextKey)
    setSortDir(nextKey === 'country' || nextKey === 'region' ? 'asc' : nextKey === 'value' ? 'asc' : 'desc')
  }

  if (error) {
    return (
      <div className="status-screen">
        <div className="status-card">
          <h1>Data unavailable</h1>
          <p>{error}</p>
          <p>Run `npm run fetch` and rebuild the site.</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="status-screen">
        <div className="status-card">
          <h1>Loading macro dashboard</h1>
          <p>Reading the latest static World Bank, IMF, and FRED extract…</p>
        </div>
      </div>
    )
  }

  const worldBankUpdated = data.meta.sourceUpdates.worldbank
  const imfUpdated = data.meta.sourceUpdates['imf-sdmx'] || data.meta.sourceUpdates.imf
  const fredUpdated = data.meta.sourceUpdates.fred || data.macro?.asOf
  const sectionIndicators = section.indicatorIds.map((id) => indicatorById[id]).filter(Boolean)
  const indicatorSource =
    sourceById[indicator.source === 'imf' && indicator.sdmx ? 'imf-sdmx' : indicator.source] ||
    sourceById[indicator.source]
  const sourceUpdate = data.meta.indicatorMeta[indicator.id]?.lastUpdated
  const isMacro = kind === 'macro-regimes'

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <p className="brand-kicker">fin-monitor · GitHub Pages</p>
            <h1>{appConfig.title}</h1>
            <p>{isMacro ? section.title : appConfig.subtitle}</p>
          </div>
          <div className="meta-stack">
            <strong>Last refreshed {formatTimestamp(data.meta.fetchedAt)}</strong>
            World Bank WDI update {worldBankUpdated || 'n/a'}
            <div>IMF SDMX update {imfUpdated ? imfUpdated.slice(0, 10) : 'n/a'}</div>
            <div>FRED macro update {fredUpdated || 'n/a'}</div>
            <div>
              Sources:{' '}
              <a href="https://data.worldbank.org/" target="_blank" rel="noreferrer">
                World Bank Open Data
              </a>
              {' · '}
              <a href="https://data.imf.org/" target="_blank" rel="noreferrer">
                IMF Data
              </a>
              {' · '}
              <a href="https://fred.stlouisfed.org/" target="_blank" rel="noreferrer">
                FRED
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="page">
        {sections.length > 1 ? (
          <nav className="section-nav" aria-label="Monitoring sections">
            {sections.map((item) => (
              <button
                key={item.id}
                className={`section-tab ${item.id === section.id ? 'active' : ''}`}
                onClick={() => setSectionId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : null}

        <p className="section-copy">{section.description}</p>

        {isMacro ? (
          <MacroRegimeSection macro={data.macro} />
        ) : (
          <>
        <KpiCards countries={visibleCountries.length ? visibleCountries : regionCountries} indicator={indicator} latest={latest} />

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Trajectory monitor</h2>
              <p>
                {indicator.label} ({indicator.unitLabel}) · {indicator.sourceCode}
              </p>
              <div className="meta-pills">
                <span className="pill">{frequencyLabel(frequency)}</span>
                <span className="pill">{indicator.unitLabel}</span>
                <span className="pill">{indicator.sourceName}</span>
                {sourceUpdate ? <span className="pill">Updated {sourceUpdate.slice(0, 10)}</span> : null}
                {indicator.derived?.kind === 'pct_gdp' ? <span className="pill">GDP gaps interpolated</span> : null}
              </div>
              {indicator.derived?.kind === 'pct_gdp' ? (
                <p>
                  % of GDP uses IMF quarterly GDP converted to USD. Missing GDP or exchange-rate periods are
                  interpolated or carried forward; Vietnam uses annual World Bank GDP spread across quarters and months.
                  Estimated latest readings are marked est. in the snapshot table.
                </p>
              ) : null}
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">Indicator</span>
              {sectionIndicators.map((item) => (
                <button
                  key={item.id}
                  className={`chip ${item.id === indicator.id ? 'active' : ''}`}
                  onClick={() => setIndicatorId(item.id)}
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
            <div className="toolbar-group">
              <span className="toolbar-label">Window</span>
              {timeWindows.map((window) => (
                <button
                  key={window.id}
                  className={`chip ${window.id === timeWindow.id ? 'active' : ''}`}
                  onClick={() => setTimeWindowId(window.id)}
                >
                  {window.label}
                </button>
              ))}
            </div>
            <div className="toolbar-group">
              <button className={`icon-toggle ${showZeroLine ? 'active' : ''}`} onClick={() => setShowZeroLine((v) => !v)}>
                Zero line
              </button>
              {indicator.watchThreshold ? (
                <button
                  className={`icon-toggle ${showWatchLine ? 'active' : ''}`}
                  onClick={() => setShowWatchLine((v) => !v)}
                >
                  {indicator.watchThreshold.label}
                </button>
              ) : null}
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">Region</span>
              <button className={`chip ${regionId === 'all' ? 'active' : ''}`} onClick={() => applyRegion('all')}>
                All EM
              </button>
              {appConfig.regions.map((region) => (
                <button
                  key={region.id}
                  className={`chip ${regionId === region.id ? 'active' : ''}`}
                  onClick={() => applyRegion(region.id)}
                >
                  {region.label}
                </button>
              ))}
            </div>
            <div className="toolbar-group">
              <button className="ghost-btn" onClick={() => setSelected(regionCountries.map((country) => country.iso3))}>
                Select all
              </button>
              <button className="ghost-btn" onClick={() => setSelected([])}>
                Clear
              </button>
            </div>
          </div>

          <div className="country-grid">
            {regionCountries.map((country) => (
              <button
                key={country.iso3}
                className={`chip country ${selected.includes(country.iso3) ? 'active' : ''}`}
                onClick={() => toggleCountry(country.iso3)}
              >
                <span className="swatch" style={{ background: country.color }} />
                {country.shortName}
              </button>
            ))}
          </div>

          {visibleCountries.length ? (
            <TrajectoryChart
              rows={rows}
              countries={visibleCountries}
              indicator={indicator}
              showZeroLine={showZeroLine}
              showWatchLine={showWatchLine}
            />
          ) : (
            <p className="muted">Select at least one country to draw the trajectory chart.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Latest snapshot</h2>
              <p>
                Each row shows that country&apos;s latest reported period. Sort by latest value or{' '}
                {changeLabel(frequency).toLowerCase()} change. Rows highlighted in amber breach the watch threshold.
                {indicator.unit === 'usd' ? ' USD figures are shown in billions.' : ''}
              </p>
            </div>
          </div>
          <SnapshotTable
            countries={visibleCountries.length ? visibleCountries : regionCountries}
            indicator={indicator}
            latest={latest}
            series={seriesForIndicator}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
          />
        </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            Data: {sources.map((source) => source.name).join(' · ')}.{' '}
            {isMacro
              ? 'FRED series DGS10, BAMLH0A0HYM2, SP500, VIXCLS, DTWEXBGS.'
              : `${indicatorSource?.name || indicator.sourceName} ${frequencyLabel(frequency).toLowerCase()} series ${sectionIndicators.map((item) => item.sourceCode).join(', ')}.`}
          </div>
          <div>
            {isMacro
              ? `US Macro & Dollar Smile · as of ${data.macro?.asOf || 'n/a'}`
              : `${regionLabel[regionId] || 'All regions'} · ${visibleCountries.length} plotted`}{' '}
            · fetched {formatTimestamp(data.meta.fetchedAt)}
          </div>
        </div>
      </footer>
    </div>
  )
}
