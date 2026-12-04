/** Colours and Recharts props shared by every graph, so they look the same. */
import type { CSSProperties } from 'react'
import type { SelectionId } from '../lib/eliminators'

export const GRID_STROKE = '#dde1e5'
export const AXIS_STROKE = '#7f8790'
export const AXIS_TEXT = '#2b3138'
export const AXIS_FONT_SIZE = 13

export const AXIS_TICK = { fill: AXIS_TEXT, fontSize: AXIS_FONT_SIZE }

export const TOOLTIP_STYLE: CSSProperties = {
  background: '#ffffff',
  border: '1px solid #d8d3ca',
  borderRadius: 8,
  color: '#252525',
  fontSize: 13.5,
}

export const SERIES = {
  inlet: '#137f70',
  inletSoft: 'rgba(19, 127, 112, 0.28)',
  captured: '#b8641a',
  escaping: '#2a78d6',
  efficiency: '#6250d6',
} as const

export const ELIMINATOR_COLORS: Record<SelectionId, string> = {
  A: '#2a78d6',
  B: '#137f70',
  C: '#6250d6',
  D: '#b8641a',
  E: '#c0397a',
  F: '#6b7a1f',
  custom: '#252525',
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

/** Ticks every 50 µm from 0 to d_max. */
export const diameterTicks = (dMaxUm: number) =>
  Array.from({ length: Math.floor(dMaxUm / 50) + 1 }, (_, i) => i * 50)

/* ---- Research-style figures (preview branch) ---- */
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
