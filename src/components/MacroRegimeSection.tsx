import { useMemo, useState } from 'react'
import { macroConfig } from '../lib/config'
import { buildHorizonOverview, buildMacroView } from '../lib/macro'
import type { MacroSnapshot } from '../types'
import { DollarSmile } from './DollarSmile'
import { DriverStrip } from './DriverStrip'
import { HorizonSummaryStrip } from './HorizonSummaryStrip'
import { RegimeMap } from './RegimeMap'

interface MacroRegimeSectionProps {
  macro?: MacroSnapshot
}

export function MacroRegimeSection({ macro }: MacroRegimeSectionProps) {
  const [lookbackId, setLookbackId] = useState(macroConfig.defaultLookbackId)
  const [trailStepId, setTrailStepId] = useState(macroConfig.defaultTrailStepId)
  const view = useMemo(() => buildMacroView(macro, lookbackId, trailStepId), [macro, lookbackId, trailStepId])
  const overview = useMemo(() => buildHorizonOverview(macro), [macro])

  if (!macro) {
    return (
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>US Macro & Dollar Smile</h2>
            <p>FRED snapshot is missing. Run `npm run fetch` and rebuild the site.</p>
          </div>
        </div>
      </section>
    )
  }

  if (!view) {
    return (
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>US Macro & Dollar Smile</h2>
            <p>FRED snapshot is present but could not be scored into a regime. Run `npm run fetch` and rebuild the site.</p>
          </div>
        </div>
      </section>
    )
  }

  const { regime, now, lookback, trailStep } = view

  return (
    <>
      <div className="toolbar">
        <div className="toolbar-group">
          <span className="toolbar-label">Scoring lookback</span>
          {macroConfig.lookbacks.map((item) => (
            <button
              key={item.id}
              className={`chip ${item.id === lookback.id ? 'active' : ''}`}
              onClick={() => setLookbackId(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="toolbar-group">
          <span className="toolbar-label">Marker spacing</span>
          {macroConfig.trailSteps.map((item) => (
            <button
              key={item.id}
              className={`chip ${item.id === trailStep.id ? 'active' : ''}`}
              onClick={() => setTrailStepId(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="toolbar-group">
          <span className="pill">As of {view.asOf}</span>
          <span className="pill">FRED daily</span>
        </div>
      </div>

      {overview ? (
        <HorizonSummaryStrip overview={overview} activeLookbackId={lookback.id} onSelectLookback={setLookbackId} />
      ) : null}

      <section className={`panel regime-summary tone-${regime.tone}`}>
        <div className="regime-summary-head">
          <div>
            <p className="kpi-label">Current regime · {lookback.label} window</p>
            <h2>
              {regime.number}. {regime.name}
            </h2>
            <p>{regime.summary}</p>
          </div>
          <span className={`regime-badge tone-${regime.tone}`}>{regime.badge}</span>
        </div>
        <div className="implication-row">
          {Object.values(regime.implications).map((item) => (
            <span key={item.label} className={`implication-chip tone-${item.tone}`}>
              {item.label} {item.mark}
            </span>
          ))}
        </div>
        <p className="muted">
          As of {view.asOf} · Rates {now.ratesAxis >= 0 ? 'bearish / yields up' : 'bullish / yields down'} · Risk{' '}
          {now.riskAxis >= 0 ? 'risk-on' : 'risk-off'} · Smile position {now.smileX.toFixed(2)}
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>US Rates × Risk Sentiment</h2>
            <p>
              Live 2×2 map of the four EM macro regimes. Risk blends absolute VIX, HY OAS, and S&P 500 drawdown with
              30-day vs lookback rolling-average trend.
            </p>
          </div>
        </div>
        <RegimeMap now={now} trajectory={view.trajectory} trailStep={trailStep} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>The Dollar Smile — Why USD Can Strengthen When US Yields Fall</h2>
            <p>
              EM thrives in the calm middle and gets hurt at either extreme. The marker uses rolling-average rates, the
              blended risk score, and the dollar trend.
            </p>
          </div>
        </div>
        <DollarSmile now={now} trajectory={view.trajectory} trailStep={trailStep} />
        <p className="regime-readout smile-readout">{view.readout}</p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Underlying drivers</h2>
            <p>
              Latest FRED levels aligned to {view.asOf}, with {lookback.label} point changes for context. The regime call
              itself uses absolute stress levels and 30-day vs {lookback.label} rolling averages. Sparklines cover the
              same window.
            </p>
          </div>
        </div>
        <DriverStrip drivers={view.drivers} lookbackLabel={lookback.label} />
        <ul className="method-list">
          {macroConfig.methodology.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
