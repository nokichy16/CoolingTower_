/** Colours and Recharts props shared by every graph, so they look the same. */
import type { CSSProperties } from 'react'

export const GRID_STROKE = '#dde1e5'
export const AXIS_TEXT = '#2b3138'
export const AXIS_FONT_SIZE = 13

export const TOOLTIP_STYLE: CSSProperties = {
  background: '#ffffff',
  border: '1px solid #d8d3ca',
  borderRadius: 8,
  color: '#252525',
  fontSize: 13.5,
}

/** X-axis label under a chart. */
export const xLabel = (value: string) => ({
  value,
  position: 'insideBottom' as const,
  offset: -4,
  fill: AXIS_TEXT,
  fontSize: AXIS_FONT_SIZE,
})

/** Rotated Y-axis label. */
export const yLabel = (value: string, offset = 16) => ({
  value,
  angle: -90,
  position: 'insideLeft' as const,
  offset,
  fill: AXIS_TEXT,
  fontSize: AXIS_FONT_SIZE,
  style: { textAnchor: 'middle' as const },
})

/* ---- Research-style figures: ink axes, colour only on data ---- */
export const INK = '#16191d'
export const OKABE = { blue: '#0072B2', orange: '#D55E00', grey: '#8b9199' } as const
export const RESEARCH_TICK = { fill: INK, fontSize: AXIS_FONT_SIZE }
/** Ruiz measurement floor, shaded on droplet graphs. */
export const RUIZ_FLOOR_UM = 25
export const D_MIN_AXIS = 2
/** Log-axis props for droplet diameter, 2 µm to d_max. */
export const logDiameterAxis = (dMaxUm: number) => ({
  type: 'number' as const,
  scale: 'log' as const,
  domain: [D_MIN_AXIS, dMaxUm] as [number, number],
  ticks: [2, 5, 10, 25, 50, 100, 200, 300, 500, 1000].filter((t) => t <= dMaxUm),
  allowDataOverflow: true,
  tick: RESEARCH_TICK,
  stroke: INK,
  tickSize: 5,
})
/** Name drawn at the last point of a line instead of a legend entry. */
export const endLabel =
  (text: string, color: string, count: number, dy = 0) =>
  (p: { x?: number; y?: number; index?: number }) => (
    <text x={(p.x ?? 0) + 6} y={(p.y ?? 0) + 4 + dy} fill={color} fontSize={13} fontWeight={500}>
      {p.index === count - 1 ? text : ''}
    </text>
  )
/** Rotated count-axis title, N / N with a "max" subscript. */
export const countAxisLabel = ({ viewBox }: { viewBox?: { x?: number; y?: number; height?: number } }) => {
  const x = (viewBox?.x ?? 0) + 20
  const y = (viewBox?.y ?? 0) + (viewBox?.height ?? 0) / 2
  return (
    <text x={x} y={y} transform={`rotate(-90 ${x} ${y})`} textAnchor="middle" fill={AXIS_TEXT} fontSize={AXIS_FONT_SIZE}>
      N / N<tspan dy={4} fontSize={11}>max</tspan>
    </text>
  )
}
/** Text beside a point, with a white edge so a curve behind it does not strike it through. */
export const pointLabel =
  (text: string, color: string, dx: number, dy: number, anchor: 'start' | 'middle' | 'end', weight = 500) =>
  ({ viewBox }: { viewBox?: { x?: number; y?: number; width?: number; height?: number } }) => (
    <text
      x={(viewBox?.x ?? 0) + (viewBox?.width ?? 0) / 2 + dx}
      y={(viewBox?.y ?? 0) + (viewBox?.height ?? 0) / 2 + dy}
      textAnchor={anchor}
      fill={color}
      fontSize={AXIS_FONT_SIZE}
      fontWeight={weight}
      stroke="#ffffff"
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {text}
    </text>
  )
