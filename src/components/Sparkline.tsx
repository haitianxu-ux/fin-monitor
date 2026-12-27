import type { SeriesPoint } from '../types'

interface SparklineProps {
  points: SeriesPoint[]
  color: string
  width?: number
  height?: number
}

export function Sparkline({ points, color, width = 88, height = 28 }: SparklineProps) {
  if (points.length < 2) {
    return <span className="muted">—</span>
  }

  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const coords = points.map((point, index) => {
    const x = (index / (points.length - 1)) * (width - 2) + 1
    const y = height - 2 - ((point.value - min) / span) * (height - 4)
    return `${x},${y}`
  })

  return (
    <svg className="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="1.8" points={coords.join(' ')} />
    </svg>
  )
}
