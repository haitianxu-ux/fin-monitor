import type { RegimePoint } from '../lib/macro'
import { macroConfig } from '../lib/config'

interface RegimeMapProps {
  now: RegimePoint
  trajectory: RegimePoint[]
}

const WIDTH = 640
const HEIGHT = 460
const PAD = { top: 36, right: 28, bottom: 52, left: 58 }

function xPos(ratesAxis: number): number {
  const inner = WIDTH - PAD.left - PAD.right
  return PAD.left + ((ratesAxis + 1) / 2) * inner
}

function yPos(riskAxis: number): number {
  const inner = HEIGHT - PAD.top - PAD.bottom
  return PAD.top + ((1 - riskAxis) / 2) * inner
}

export function RegimeMap({ now, trajectory }: RegimeMapProps) {
  const midX = xPos(0)
  const midY = yPos(0)
  const path = trajectory.map((point) => `${xPos(point.ratesAxis)},${yPos(point.riskAxis)}`).join(' ')

  return (
    <div className="regime-map-wrap">
      <svg className="regime-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="US rates and risk sentiment regime map">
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
          return (
            <text key={regime.id} x={x} y={y} className="regime-map-label">
              {regime.number}. {regime.shortName}
            </text>
          )
        })}

        {path ? <polyline points={path} fill="none" stroke="#173049" strokeWidth="2" strokeLinejoin="round" opacity="0.55" /> : null}
        {trajectory.map((point, index) => {
          const last = index === trajectory.length - 1
          if (last) return null
          const opacity = 0.25 + (index / Math.max(trajectory.length - 1, 1)) * 0.55
          return (
            <circle
              key={point.date}
              cx={xPos(point.ratesAxis)}
              cy={yPos(point.riskAxis)}
              r="4"
              fill="#173049"
              opacity={opacity}
            >
              <title>{point.date}</title>
            </circle>
          )
        })}

        <circle cx={xPos(now.ratesAxis)} cy={yPos(now.riskAxis)} r="11" fill="#0f766e" stroke="#ffffff" strokeWidth="3" />
        <text x={xPos(now.ratesAxis) + 14} y={yPos(now.riskAxis) - 12} className="regime-now-label">
          Now
        </text>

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
      <p className="chart-caption">
        Horizontal axis: US 10-year yield change. Vertical axis: risk sentiment from HY spreads, equities, and VIX. The
        trail shows month-end positions over the past {macroConfig.trajectoryMonths} months.
      </p>
    </div>
  )
}
