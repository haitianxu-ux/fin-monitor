interface ChartHoverCardProps {
  x: number
  y: number
  lines: string[]
}

export function ChartHoverCard({ x, y, lines }: ChartHoverCardProps) {
  if (!lines.length) return null
  return (
    <div className="chart-hover-card" style={{ left: `${x}%`, top: `${y}%` }}>
      {lines.map((line, index) => (
        <div key={`${line}-${index}`} className={index === 0 ? 'chart-hover-title' : 'chart-hover-line'}>
          {line}
        </div>
      ))}
    </div>
  )
}
