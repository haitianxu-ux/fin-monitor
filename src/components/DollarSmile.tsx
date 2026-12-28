import { useMemo, useState } from 'react'
import type { RegimePoint } from '../lib/macro'
import type { MacroTrailStepConfig } from '../types'
import {
  nowCallout,
  placeTrailLabels,
  shortTrailLabel,
  trailFill,
  trailLegendPrior,
  trailTooltipLines,
} from '../lib/chartLabels'
import { ChartHoverCard } from './ChartHoverCard'

interface DollarSmileProps {
  now: RegimePoint
  trajectory: RegimePoint[]
  trailStep: MacroTrailStepConfig
}

const WIDTH = 720
const HEIGHT = 320
const PAD = { top: 32, right: 28, bottom: 36, left: 28 }

function smileY(x: number): number {
  return 0.16 + 0.68 * (1 - x * x)
}

function xPos(smileX: number): number {
  const inner = WIDTH - PAD.left - PAD.right
  return PAD.left + ((smileX + 1) / 2) * inner
}

function yPos(smileX: number): number {
  const inner = HEIGHT - PAD.top - PAD.bottom
  return PAD.top + smileY(smileX) * inner
}

export function DollarSmile({ now, trajectory, trailStep }: DollarSmileProps) {
  const [hover, setHover] = useState<{ point: RegimePoint; x: number; y: number } | null>(null)
  const curve = Array.from({ length: 81 }, (_, index) => {
    const smileX = -1 + (index / 80) * 2
    return `${xPos(smileX)},${yPos(smileX)}`
  }).join(' ')
  const asOf = now.date
  const history = trajectory.slice(0, -1)
  const labels = history.map((point) => shortTrailLabel(point.date, asOf, trajectory, trailStep.months))
  const nowX = xPos(now.smileX)
  const nowY = yPos(now.smileX)
  const nowLabelY = nowY > HEIGHT * 0.5 ? nowY - 26 : nowY + 30
  const nowLabelX = Math.min(WIDTH - 78, Math.max(78, nowX + (now.smileX > 0.15 ? -36 : now.smileX < -0.15 ? 36 : 0)))
  const placed = useMemo(
    () =>
      placeTrailLabels(
        history.map((point, index) => ({
          x: xPos(point.smileX),
          y: yPos(point.smileX),
          text: labels[index],
        })),
        { left: 8, right: WIDTH - 8, top: 8, bottom: HEIGHT - 8 },
        [
          {
            x: nowLabelX - 48,
            y: nowLabelY - 14,
            width: 96,
            height: 18,
          },
          { x: nowX - 12, y: nowY - 12, width: 24, height: 24 },
          ...Array.from({ length: 41 }, (_, index) => {
            const smileX = -1 + (index / 40) * 2
            return { x: xPos(smileX) - 5, y: yPos(smileX) - 5, width: 10, height: 10 }
          }),
        ],
      ),
    [history, labels, now.smileX, nowLabelX, nowLabelY, nowX, nowY],
  )

  const zoneCuts = [-1 / 3, 1 / 3]
  const zoneTicks = [-0.78, 0, 0.78]

  return (
    <div className="smile-wrap">
      <div className="smile-labels smile-labels-top">
        <span>Crisis / Risk-Off</span>
        <span>Soft Landing / Calm Middle</span>
        <span>US Boom / Hawkish Fed</span>
      </div>
      <div className="chart-interactive">
      <svg className="dollar-smile" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Dollar smile with current market position">
        <rect x={PAD.left} y={PAD.top} width={(WIDTH - PAD.left - PAD.right) / 3} height={HEIGHT - PAD.top - PAD.bottom} fill="#f8eceb" opacity="0.55" />
        <rect
          x={PAD.left + (WIDTH - PAD.left - PAD.right) / 3}
          y={PAD.top}
          width={(WIDTH - PAD.left - PAD.right) / 3}
          height={HEIGHT - PAD.top - PAD.bottom}
          fill="#e7f6ef"
          opacity="0.45"
        />
        <rect
          x={PAD.left + (2 * (WIDTH - PAD.left - PAD.right)) / 3}
          y={PAD.top}
          width={(WIDTH - PAD.left - PAD.right) / 3}
          height={HEIGHT - PAD.top - PAD.bottom}
          fill="#f8eceb"
          opacity="0.55"
        />
        {zoneCuts.map((cut) => (
          <line
            key={cut}
            x1={xPos(cut)}
            y1={PAD.top}
            x2={xPos(cut)}
            y2={HEIGHT - PAD.bottom}
            stroke="#c3d0dc"
            strokeDasharray="3 5"
          />
        ))}
        <polyline points={curve} fill="none" stroke="#1d4ed8" strokeWidth="3.5" strokeLinecap="round" />
        {zoneTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={xPos(tick)}
              y1={yPos(tick) - 7}
              x2={xPos(tick)}
              y2={yPos(tick) + 7}
              stroke="#94a3b8"
              strokeWidth="1.6"
            />
            <circle cx={xPos(tick)} cy={yPos(tick)} r="4.5" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
          </g>
        ))}
        {history.map((point, index) => {
          const cx = xPos(point.smileX)
          const cy = yPos(point.smileX)
          const label = placed[index]
          return (
            <g
              key={point.date}
              onMouseEnter={() => setHover({ point, x: cx, y: cy })}
              onMouseLeave={() => setHover(null)}
            >
              <circle cx={cx} cy={cy} r="4.2" fill="#ffffff" stroke={trailFill(index, trajectory.length)} strokeWidth="2" />
              <text x={label.x} y={label.y} textAnchor={label.anchor} className="trail-date-label">
                {labels[index]}
              </text>
              <title>{trailTooltipLines(point).join(' · ')}</title>
            </g>
          )
        })}
        <g
          onMouseEnter={() => setHover({ point: now, x: xPos(now.smileX), y: yPos(now.smileX) })}
          onMouseLeave={() => setHover(null)}
        >
          <line x1={nowX} y1={nowY} x2={nowLabelX} y2={nowLabelY + (nowLabelY < nowY ? 4 : -10)} stroke="#0f766e" strokeWidth="1.4" />
          <circle cx={nowX} cy={nowY} r="10" fill="#0f766e" stroke="#ffffff" strokeWidth="3" />
          <text x={nowLabelX} y={nowLabelY} textAnchor="middle" className="regime-now-label">
            {nowCallout(now.date)}
          </text>
          <title>{trailTooltipLines(now).join(' · ')}</title>
        </g>
      </svg>
      {hover ? (
        <ChartHoverCard
          x={(hover.x / WIDTH) * 100}
          y={(hover.y / HEIGHT) * 100}
          lines={trailTooltipLines(hover.point)}
        />
      ) : null}
      </div>
      <div className="smile-labels smile-labels-bottom">
        <span>USD ↑ safe haven</span>
        <span>USD ↓ · EM sweet spot</span>
        <span>USD ↑ yield appeal</span>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-dot legend-dot-now" /> {nowCallout(now.date)}
        </span>
        <span>
          <i className="legend-ring" /> {trailLegendPrior(trailStep.months)}
        </span>
        <span>
          <i className="legend-tick" /> Reference zone marks
        </span>
      </div>
      <p className="smile-axis-caption">
        ← Severe recession / risk-off · Moderate growth / disinflation · Strong US / inflation spike →
      </p>
      <p className="chart-caption">
        {trailStep.months >= 12
          ? 'Prior markers are year-end readings across the available FRED history. Hover a marker for the exact date and driver moves.'
          : trailStep.months >= 6
            ? `Prior markers are June and December readings over the past ${Math.round((trailStep.historyMonths || 72) / 12)} years. Hover a marker for the exact date and driver moves.`
            : `Prior markers are month-end readings over the past ${trailStep.historyMonths || 12} months. Hover a marker for the exact date and driver moves.`}
      </p>
    </div>
  )
}
