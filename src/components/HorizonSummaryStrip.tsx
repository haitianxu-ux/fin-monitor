import { formatHorizonReturn, formatHorizonYield, type HorizonOverview } from '../lib/macro'

interface HorizonSummaryStripProps {
  overview: HorizonOverview
  activeLookbackId: string
  onSelectLookback: (lookbackId: string) => void
}

export function HorizonSummaryStrip({ overview, activeLookbackId, onSelectLookback }: HorizonSummaryStripProps) {
  return (
    <section className="panel horizon-strip" aria-label="3M, 6M, and 1Y regime summary">
      <div className="panel-head">
        <div>
          <h2>3M · 6M · 1Y Regime Summary</h2>
          <p>
            Tactical, medium-term, and cyclical windows scored from the same FRED snapshot as of {overview.asOf}. Risk
            blends absolute stress with 30-day vs lookback rolling averages. Click a card to switch the lookback used
            below.
          </p>
        </div>
      </div>
      <div className="horizon-grid">
        {overview.horizons.map((horizon) => {
          const active = horizon.lookback.id === activeLookbackId
          return (
            <button
              key={horizon.lookback.id}
              type="button"
              className={`horizon-card tone-${horizon.regime.tone} ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onSelectLookback(horizon.lookback.id)}
            >
              <span className="horizon-role">
                {horizon.role} · {horizon.lookback.label}
              </span>
              <span className="horizon-regime">
                {horizon.regime.number}. {horizon.regime.shortName}
              </span>
              <span className={`regime-badge tone-${horizon.regime.tone}`}>{horizon.regime.badge}</span>
              <span className={`horizon-smile zone-${horizon.smileZone.id}`}>{horizon.smileZone.label}</span>
              <span className="horizon-drivers">
                <span>
                  <em>10Y</em> {formatHorizonYield(horizon.now.yieldChangePp)}
                </span>
                <span>
                  <em>HY OAS</em> {formatHorizonYield(horizon.now.hyChangePp)}
                </span>
                <span>
                  <em>S&P 500</em> {formatHorizonReturn(horizon.now.spxReturn)}
                </span>
                <span>
                  <em>USD</em> {formatHorizonReturn(horizon.now.usdReturn)}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="horizon-alignment">{overview.alignmentNote}</p>
    </section>
  )
}
