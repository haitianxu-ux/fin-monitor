import type { RegimePoint } from '../lib/macro'

interface DollarSmileProps {
  now: RegimePoint
  trajectory: RegimePoint[]
}

const WIDTH = 720
const HEIGHT = 250
const PAD = { top: 18, right: 28, bottom: 18, left: 28 }

function smileY(x: number): number {
  // SVG y grows downward. The Dollar Smile is a U: USD is strong on both wings and weaker in the calm middle.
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

export function DollarSmile({ now, trajectory }: DollarSmileProps) {
  const curve = Array.from({ length: 81 }, (_, index) => {
    const smileX = -1 + (index / 80) * 2
    return `${xPos(smileX)},${yPos(smileX)}`
  }).join(' ')

  const anchors = [-0.78, 0, 0.78]

  return (
    <div className="smile-wrap">
      <div className="smile-labels smile-labels-top">
        <span>Crisis / Risk-Off</span>
        <span>Soft Landing / Calm Middle</span>
        <span>US Boom / Hawkish Fed</span>
      </div>
      <svg className="dollar-smile" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Dollar smile with current market position">
        <polyline points={curve} fill="none" stroke="#1d4ed8" strokeWidth="3.5" strokeLinecap="round" />
        {trajectory.slice(0, -1).map((point, index) => (
          <circle
            key={point.date}
            cx={xPos(point.smileX)}
            cy={yPos(point.smileX)}
            r="3.5"
            fill="#173049"
            opacity={0.2 + (index / Math.max(trajectory.length - 1, 1)) * 0.45}
          >
            <title>{point.date}</title>
          </circle>
        ))}
        {anchors.map((anchor) => (
          <circle key={anchor} cx={xPos(anchor)} cy={yPos(anchor)} r="6" fill={anchor === 0 ? '#0f766e' : '#b42318'} />
        ))}
        <circle cx={xPos(now.smileX)} cy={yPos(now.smileX)} r="10" fill="#0f766e" stroke="#ffffff" strokeWidth="3" />
      </svg>
      <div className="smile-labels smile-labels-bottom">
        <span>USD ↑ safe haven</span>
        <span>USD ↓ · EM sweet spot</span>
        <span>USD ↑ yield appeal</span>
      </div>
      <p className="smile-legend">
        <span className="smile-legend-now" /> Where we are now
      </p>
      <p className="smile-axis-caption">
        ← Severe recession / risk-off · Moderate growth / disinflation · Strong US / inflation spike →
      </p>
    </div>
  )
}
