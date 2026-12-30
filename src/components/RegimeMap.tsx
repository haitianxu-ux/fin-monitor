import { useMemo, useState } from 'react'
import type { RegimePoint } from '../lib/macro'
import type { MacroTrailStepConfig } from '../types'
import { macroConfig } from '../lib/config'
import {
  nowCallout,
  placeTrailLabels,
  shortTrailLabel,
  trailCaption,
  trailFill,
  trailLegendLater,
  trailLegendOldest,
  trailTooltipLines,
} from '../lib/chartLabels'
import { ChartHoverCard } from './ChartHoverCard'

interface RegimeMapProps {
  now: RegimePoint
  trajectory: RegimePoint[]
  trailStep: MacroTrailStepConfig
}

const WIDTH = 720
const HEIGHT = 520
const PAD = { top: 40, right: 44, bottom: 56, left: 62 }

function takeawayLines(takeaway: string): [string, string] {
  const [headline, ...rest] = takeaway.split(' · ')
  return [headline, rest.join(' · ')]
}

function xPos(ratesAxis: number): number {
  const inner = WIDTH - PAD.left - PAD.right
  return PAD.left + ((ratesAxis + 1) / 2) * inner
}

function yPos(riskAxis: number): number {
  const inner = HEIGHT - PAD.top - PAD.bottom
  return PAD.top + ((1 - riskAxis) / 2) * inner
}

export function RegimeMap({ now, trajectory, trailStep }: RegimeMapProps) {
  const [hover, setHover] = useState<{ point: RegimePoint; x: number; y: number } | null>(null)
  const midX = xPos(0)
  const midY = yPos(0)
  const asOf = now.date
  const labels = trajectory.map((point) => shortTrailLabel(point.date, asOf, trajectory, trailStep.months))
  const placed = useMemo(
    () =>
      placeTrailLabels(
        trajectory.map((point, index) => ({
          x: xPos(point.ratesAxis),
          y: yPos(point.riskAxis),
          text: index === trajectory.length - 1 ? nowCallout(point.date) : labels[index],
        })),
        { left: PAD.left + 4, right: WIDTH - PAD.right - 4, top: PAD.top + 8, bottom: HEIGHT - PAD.bottom - 6 },
        macroConfig.regimes.map((regime) => ({
          x: regime.rates === 'bullish' ? PAD.left + 8 : midX + 8,
          y: (regime.risk === 'on' ? PAD.top : midY) + 4,
          width: 250,
          height: 68,
        })),
      ),
    [labels, midX, midY, trajectory],
  )

  return (
    <div className="regime-map-wrap">
      <div className="chart-interactive">
      <svg className="regime-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="US rates and risk sentiment regime map">
        <defs>
          <marker id="trail-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#173049" />
          </marker>
        </defs>
        <rect x={PAD.left} y={PAD.top} width={midX - PAD.left} height={midY - PAD.top} fill="#e7f6ef" />
        <rect x={midX} y={PAD.top} width={WIDTH - PAD.right - midX} height={midY - PAD.top} fill="#fff6e4" />
        <rect x={PAD.left} y={midY} width={midX - PAD.left} height={HEIGHT - PAD.bottom - midY} fill="#fdecea" />
        <rect x={midX} y={midY} width={WIDTH - PAD.right - midX} height={HEIGHT - PAD.bottom - midY} fill="#f9e4e2" />

        <line x1={midX} y1={PAD.top} x2={midX} y2={HEIGHT - PAD.bottom} stroke="#c3d0dc" strokeDasharray="4 4" />
        <line x1={PAD.left} y1={midY} x2={WIDTH - PAD.right} y2={midY} stroke="#c3d0dc" strokeDasharray="4 4" />
        <rect
          x={PAD.left}
          y={PAD.top}
          width={WIDTH - PAD.left - PAD.right}
          height={HEIGHT - PAD.top - PAD.bottom}
          fill="none"
          stroke="#c3d0dc"
        />

        {macroConfig.regimes.map((regime) => {
          const x = regime.rates === 'bullish' ? PAD.left + 12 : midX + 12
          const y = regime.risk === 'on' ? PAD.top + 22 : midY + 22
          const [headline, detail] = takeawayLines(regime.takeaway)
          return (
            <g key={regime.id}>
              <text x={x} y={y} className="regime-map-label">
                {regime.number}. {regime.shortName}
              </text>
              <text x={x} y={y + 16} className="regime-map-takeaway">
                {headline}
              </text>
              <text x={x} y={y + 30} className="regime-map-takeaway">
                {detail}
              </text>
            </g>
          )
        })}

        {trajectory.slice(0, -1).map((point, index) => {
          const next = trajectory[index + 1]
          return (
            <line
              key={`seg-${point.date}`}
              x1={xPos(point.ratesAxis)}
              y1={yPos(point.riskAxis)}
              x2={xPos(next.ratesAxis)}
              y2={yPos(next.riskAxis)}
              stroke={trailFill(index + 1, trajectory.length)}
              strokeWidth="2.2"
              markerEnd="url(#trail-arrow)"
            />
          )
        })}

        {trajectory.map((point, index) => {
          const last = index === trajectory.length - 1
          const cx = xPos(point.ratesAxis)
          const cy = yPos(point.riskAxis)
          const label = placed[index]
          return (
            <g
              key={point.date}
              onMouseEnter={() => setHover({ point, x: cx, y: cy })}
              onMouseLeave={() => setHover(null)}
            >
              {last ? (
                <circle cx={cx} cy={cy} r="11" fill="#0f766e" stroke="#ffffff" strokeWidth="3" />
              ) : (
                <circle cx={cx} cy={cy} r={index === 0 ? 5.5 : 4.5} fill={trailFill(index, trajectory.length)} stroke="#ffffff" strokeWidth="1.2" />
              )}
              <text
                x={label.x}
                y={label.y}
                textAnchor={label.anchor}
                className={last ? 'regime-now-label' : 'trail-date-label'}
              >
                {last ? nowCallout(point.date) : labels[index]}
              </text>
              <title>{trailTooltipLines(point).join(' · ')}</title>
            </g>
          )
        })}

        <text x={(PAD.left + midX) / 2} y={HEIGHT - 28} textAnchor="middle" className="regime-axis-label">
          US Rates Bullish · Yields ↓
        </text>
        <text x={(midX + WIDTH - PAD.right) / 2} y={HEIGHT - 28} textAnchor="middle" className="regime-axis-label">
          US Rates Bearish · Yields ↑
        </text>
        <text
          x={18}
          y={(PAD.top + midY) / 2}
          textAnchor="middle"
          className="regime-axis-label"
          transform={`rotate(-90 18 ${(PAD.top + midY) / 2})`}
        >
          Risk-On / No Crisis
        </text>
        <text
          x={18}
          y={(midY + HEIGHT - PAD.bottom) / 2}
          textAnchor="middle"
          className="regime-axis-label"
          transform={`rotate(-90 18 ${(midY + HEIGHT - PAD.bottom) / 2})`}
        >
          Risk-Off / Macro Shock
        </text>
      </svg>
      {hover ? (
        <ChartHoverCard
          x={(hover.x / WIDTH) * 100}
          y={(hover.y / HEIGHT) * 100}
          lines={trailTooltipLines(hover.point)}
        />
      ) : null}
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-dot legend-dot-start" /> {trailLegendOldest(trailStep.months)}
        </span>
        <span>
          <i className="legend-dot legend-dot-mid" /> {trailLegendLater(trailStep.months)}
        </span>
        <span>
          <i className="legend-dot legend-dot-now" /> {nowCallout(now.date)}
        </span>
        <span>Arrows follow the path toward Now</span>
      </div>
      <p className="chart-caption">
        Horizontal axis: 30-day vs lookback average of the US 10-year yield. Vertical axis: 60% absolute stress (VIX, HY OAS, S&P 500 drawdown) and 40% rolling-average trend.{' '}
        {trailCaption(trailStep.months, trailStep.historyMonths || macroConfig.trajectoryMonths, trajectory.length)}
      </p>
    </div>
  )
}
