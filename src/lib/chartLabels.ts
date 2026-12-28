import { regimeById } from './config'
import type { RegimePoint } from './macro'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export interface LabelBox {
  x: number
  y: number
  width: number
  height: number
}

export interface PlacedLabel {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
}

export function shortTrailLabel(date: string, asOf: string, trail: RegimePoint[]): string {
  const [year, month, day] = date.split('-').map(Number)
  const monthLabel = MONTHS[month - 1] || date
  const years = new Set(trail.map((point) => point.date.slice(0, 4)))
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const isAsOf = date === asOf
  if (isAsOf && day !== lastDay) {
    return years.size > 1 ? `${monthLabel} ${day} '${String(year).slice(2)}` : `${monthLabel} ${day}`
  }
  if (years.size > 1) return `${monthLabel} '${String(year).slice(2)}`
  return monthLabel
}

export function nowCallout(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `Now · ${MONTHS[month - 1]} ${day}`
}

export function formatSigned(value: number, decimals: number, suffix = ''): string {
  const rounded = Number(value.toFixed(decimals))
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${Math.abs(rounded).toFixed(decimals)}${suffix}`
}

export function trailTooltipLines(point: RegimePoint): string[] {
  const regime = regimeById[point.regimeId]
  const lines = [point.date]
  if (regime) lines.push(`${regime.number}. ${regime.name}`)
  if (point.yieldChangePp != null) lines.push(`US 10Y ${formatSigned(point.yieldChangePp * 100, 0, ' bp')}`)
  if (point.hyChangePp != null) lines.push(`HY OAS ${formatSigned(point.hyChangePp * 100, 0, ' bp')}`)
  if (point.spxReturn != null) lines.push(`S&P 500 ${formatSigned(point.spxReturn * 100, 1, '%')}`)
  if (point.vixChange != null) lines.push(`VIX ${formatSigned(point.vixChange, 1)}`)
  if (point.usdReturn != null) lines.push(`USD Broad ${formatSigned(point.usdReturn * 100, 1, '%')}`)
  return lines
}

function overlaps(a: LabelBox, b: LabelBox, pad = 3): boolean {
  return !(
    a.x + a.width + pad < b.x ||
    b.x + b.width + pad < a.x ||
    a.y + a.height + pad < b.y ||
    b.y + b.height + pad < a.y
  )
}

function boxFor(label: PlacedLabel, width: number, height: number): LabelBox {
  const x = label.anchor === 'middle' ? label.x - width / 2 : label.anchor === 'end' ? label.x - width : label.x
  return { x, y: label.y - height + 2, width, height }
}

export function placeTrailLabels(
  points: Array<{ x: number; y: number; text: string }>,
  bounds: { left: number; right: number; top: number; bottom: number },
  reserved: LabelBox[] = [],
): PlacedLabel[] {
  const occupied = [...reserved]
  const placed: PlacedLabel[] = []
  const offsets: Array<{ dx: number; dy: number; anchor: PlacedLabel['anchor'] }> = [
    { dx: 0, dy: -10, anchor: 'middle' },
    { dx: 0, dy: 16, anchor: 'middle' },
    { dx: 10, dy: -8, anchor: 'start' },
    { dx: -10, dy: -8, anchor: 'end' },
    { dx: 10, dy: 14, anchor: 'start' },
    { dx: -10, dy: 14, anchor: 'end' },
    { dx: 0, dy: -22, anchor: 'middle' },
    { dx: 0, dy: 28, anchor: 'middle' },
    { dx: 16, dy: 2, anchor: 'start' },
    { dx: -16, dy: 2, anchor: 'end' },
    { dx: 18, dy: -18, anchor: 'start' },
    { dx: -18, dy: -18, anchor: 'end' },
    { dx: 18, dy: 22, anchor: 'start' },
    { dx: -18, dy: 22, anchor: 'end' },
    { dx: 0, dy: -34, anchor: 'middle' },
    { dx: 0, dy: 38, anchor: 'middle' },
  ]

  points.forEach((point) => {
    occupied.push({ x: point.x - 7, y: point.y - 7, width: 14, height: 14 })
  })

  points.forEach((point, index) => {
    const width = Math.max(22, point.text.length * 6.4)
    const height = 12
    const ranked = [...offsets].sort((a, b) => {
      const preferAbove = index % 2 === 0 ? a.dy - b.dy : b.dy - a.dy
      return preferAbove
    })
    let chosen: PlacedLabel | null = null
    for (const offset of ranked) {
      const candidate: PlacedLabel = {
        x: point.x + offset.dx,
        y: point.y + offset.dy,
        anchor: offset.anchor,
      }
      const box = boxFor(candidate, width, height)
      const inside =
        box.x >= bounds.left &&
        box.x + box.width <= bounds.right &&
        box.y >= bounds.top &&
        box.y + box.height <= bounds.bottom
      if (!inside) continue
      if (occupied.some((item) => overlaps(box, item))) continue
      chosen = candidate
      occupied.push(box)
      break
    }
    if (!chosen) {
      const fallbacks = [36, -36, 48, -48, 60, -60]
      for (const dy of fallbacks) {
        const candidate: PlacedLabel = { x: point.x, y: point.y + dy, anchor: 'middle' }
        const box = boxFor(candidate, width, height)
        const inside =
          box.x >= bounds.left &&
          box.x + box.width <= bounds.right &&
          box.y >= bounds.top &&
          box.y + box.height <= bounds.bottom
        if (!inside) continue
        if (occupied.some((item) => overlaps(box, item))) continue
        chosen = candidate
        break
      }
    }
    if (!chosen) {
      chosen = {
        x: point.x,
        y: Math.min(bounds.bottom - 2, Math.max(bounds.top + 12, point.y + 42)),
        anchor: 'middle',
      }
    }
    occupied.push(boxFor(chosen, width, height))
    placed.push(chosen)
  })

  return placed
}

export function trailFill(index: number, total: number): string {
  const t = total <= 1 ? 1 : index / (total - 1)
  const start = { r: 186, g: 198, b: 210 }
  const end = { r: 23, g: 48, b: 73 }
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t)
  return `rgb(${mix(start.r, end.r)}, ${mix(start.g, end.g)}, ${mix(start.b, end.b)})`
}
