/**
 * Recovery process plot.
 *
 * Ported from the original single-file Plotly webapp. The chart content is the
 * same — relative-humidity background curves, constant-enthalpy lines, and the
 * plume → recovery process path. It is drawn as plain SVG, not with Recharts:
 * the background curves are built again only when the axes, the pressure or the
 * size change, so a slider drag redraws only the path and the two points. The
 * numeric callouts are plain markup underneath the plot.
 */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TowerResults } from '../lib/model'
import {
  buildPsychrometricChart,
  chartInputs,
  type ChartInputs,
  type ChartRow,
  type PsychrometricChartData,
} from '../lib/psychrometric-chart'
import { fmt } from '../lib/format'
import { INK, OKABE, pointLabel } from './chartTheme'

// Research style: the chart's reference curves in ink and grey; colour only
// on the process path and its two states.
const LINE = INK
const RH_MAIN = INK
const RH_FAINT = 'rgba(22, 25, 29, 0.28)'
const ENTHALPY = 'rgba(22, 25, 29, 0.38)'
const PATH = OKABE.blue
const PLUME_COLOR = OKABE.orange
const RECOVERY_COLOR = OKABE.blue

function ticksBetween(min: number, max: number, step: number): number[] {
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    out.push(Number(v.toFixed(6)))
  }
  return out
}

interface TooltipProps {
  row: ChartRow
  chart: PsychrometricChartData
}

/**
 * Only the relative-humidity curves are reported. Listing every enthalpy line
 * as well turns the tooltip into a wall of numbers for no gain.
 */
function ChartTooltip({ row, chart }: TooltipProps) {
  const hoveredTemperature = row.t
  const stateThreshold = ((chart.maxT - chart.minT) / 80) * 1.25
  const nearestState = [chart.plume, chart.recovery]
    .map((state, index) => ({
      state,
      index: index + 1,
      distance: Math.abs(state.t - hoveredTemperature),
    }))
    .sort((a, b) => a.distance - b.distance)[0]

  if (nearestState && nearestState.distance <= stateThreshold) {
    const { state, index } = nearestState
    const name = index === 1 ? 'Recovery inlet' : 'Recovery state'
    return (
      <div className="psychro-tip is-state">
        <strong>State {index} · {name}</strong>
        <span>T = {fmt(state.t, 1)} °C</span>
        <span>{fmt(state.rh, 1)}% RH · {fmt(state.w, 2)} g/kg da</span>
      </div>
    )
  }

  const rows = chart.rhSeries.flatMap(({ key }) => {
    const w = row[key]
    return typeof w === 'number' ? [{ key, w }] : []
  })
  if (!rows.length) return null

  return (
    <div className="psychro-tip">
      <strong>T = {fmt(row.t, 1)} °C</strong>
      {rows.map((entry) => (
        <span key={entry.key}>
          {entry.key.replace('rh', '')} % RH ·{' '}
          {fmt(entry.w, 2)} g/kg da
        </span>
      ))}
    </div>
  )
}

/** True on phone widths: fewer curve labels so they do not overlap. */
function useNarrow(): boolean {
  const q = '(max-width: 600px)'
  const [narrow, setNarrow] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(q)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

/** Space around the plot area, px: the axis ticks and titles sit in it. */
const PAD = { left: 22, right: 62, top: 22, bottom: 46 }

type Scale = (v: number) => number

/** SVG path of one series; a null value breaks the line. */
function linePath(rows: ChartRow[], key: string, x: Scale, y: Scale): string {
  let d = ''
  let pen = false
  for (const row of rows) {
    const w = row[key]
    if (typeof w !== 'number') {
      pen = false
      continue
    }
    d += `${pen ? 'L' : 'M'}${x(row.t).toFixed(2)},${y(w).toFixed(2)}`
    pen = true
  }
  return d
}

/** Width and height of an element, followed as it changes. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

interface BackgroundProps {
  chart: PsychrometricChartData
  pressure: number
  w: number
  h: number
  narrow: boolean
}

/**
 * Axes, enthalpy lines, relative-humidity curves and their labels. They depend
 * only on the pressure, the axis ranges and the size, so React keeps them
 * unchanged while those stay the same.
 */
const Background = memo(
  function Background({ chart: c, w, h, narrow }: BackgroundProps) {
    const right = w - PAD.right
    const bottom = h - PAD.bottom
    const x: Scale = (t) => PAD.left + ((t - c.minT) / (c.maxT - c.minT)) * (right - PAD.left)
    const y: Scale = (v) => bottom - ((v - c.yMin) / (c.yMax - c.yMin)) * (bottom - PAD.top)
    const label = (key: string, text: string, color: string, t: number, v: number, dx: number, dy: number) => (
      <g key={key}>
        {pointLabel(text, color, dx, dy, 'end')({ viewBox: { x: x(t), y: y(v), width: 0, height: 0 } })}
      </g>
    )
    const yTicks = ticksBetween(c.yMin, c.yMax, 5)
    // Label every second humidity tick when the ticks are close together.
    const yEvery = (bottom - PAD.top) / (yTicks.length - 1) < 18 ? 2 : 1
    return (
      <g>
        <path d={`M${PAD.left},${bottom}H${right}V${PAD.top}`} fill="none" stroke={LINE} />
        {ticksBetween(c.minT, c.maxT, 5).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={bottom} y2={bottom + 5} stroke={LINE} />
            <text x={x(t)} y={bottom + 7} dy="0.71em" textAnchor="middle">{fmt(t, 0)}</text>
          </g>
        ))}
        {yTicks.map((v, i) => (
          <g key={v}>
            <line x1={right} x2={right + 5} y1={y(v)} y2={y(v)} stroke={LINE} />
            {i % yEvery === 0 && (
              <text x={right + 7} y={y(v)} dy="0.355em">{v}</text>
            )}
          </g>
        ))}
        <text className="psychro-axis-title" x={(PAD.left + right) / 2} y={bottom + 30} dy="0.71em" textAnchor="middle">
          Dry-bulb temperature T (°C)
        </text>
        <text
          className="psychro-axis-title"
          x={right + 58}
          y={(PAD.top + bottom) / 2}
          dy="0.355em"
          textAnchor="middle"
          transform={`rotate(90 ${right + 58} ${(PAD.top + bottom) / 2})`}
        >
          Humidity ratio ω (g/kg da)
        </text>

        <clipPath id="psychro-plot-area">
          <rect x={PAD.left} y={PAD.top} width={right - PAD.left} height={bottom - PAD.top} />
        </clipPath>
        <g clipPath="url(#psychro-plot-area)">
        {c.enthalpySeries.map((s) => (
          <path key={s.key} d={linePath(c.rows, s.key, x, y)} fill="none" stroke={ENTHALPY} strokeDasharray="5 4" />
        ))}
        {c.rhSeries.map((s) => (
          <path
            key={s.key}
            d={linePath(c.rows, s.key, x, y)}
            fill="none"
            stroke={s.key === 'rh100' ? RH_MAIN : RH_FAINT}
            strokeWidth={s.key === 'rh100' ? 1.6 : 0.9}
          />
        ))}
        </g>
        {c.enthalpySeries
          .filter((_, i) => !narrow || i % 2 === 1)
          .map((s) => label(s.key, s.label, '#5d646c', s.labelT, s.labelW, -5, -5))}
        {/* the saturation curve needs no label: it is the chart's edge */}
        {c.rhSeries.map((s) =>
          s.label && s.key !== 'rh100' && (!narrow || Number(s.key.slice(2)) % 20 === 0)
            ? label(s.key, s.label, '#3c434b', s.labelT, s.labelW, -4, 4)
            : null,
        )}
      </g>
    )
  },
  (a, b) =>
    a.pressure === b.pressure &&
    a.w === b.w &&
    a.h === b.h &&
    a.narrow === b.narrow &&
    a.chart.minT === b.chart.minT &&
    a.chart.maxT === b.chart.maxT &&
    a.chart.yMax === b.chart.yMax,
)

/** The process path, the two state points and the hover box. */
function Plot({ chart: c, pressure }: { chart: PsychrometricChartData; pressure: number }) {
  const [ref, { w, h }] = useSize()
  const narrow = useNarrow()
  const [hover, setHover] = useState<{ i: number; px: number; py: number } | null>(null)

  const right = w - PAD.right
  const bottom = h - PAD.bottom
  const x: Scale = (t) => PAD.left + ((t - c.minT) / (c.maxT - c.minT)) * (right - PAD.left)
  const y: Scale = (v) => bottom - ((v - c.yMin) / (c.yMax - c.yMin)) * (bottom - PAD.top)

  const processPoints = c.rows.flatMap((row) => {
    const v = row[c.processKey]
    return typeof v === 'number' ? [{ x: row.t, y: v }] : []
  })
  const arrowEndIndex = Math.floor((processPoints.length - 1) / 2)
  const arrowStartIndex = Math.min(processPoints.length - 1, arrowEndIndex + 5)
  const processArrow = processPoints.length > 1
    ? { start: processPoints[arrowStartIndex], end: processPoints[arrowEndIndex] }
    : null

  const onMove = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - box.left
    const py = e.clientY - box.top
    if (px < PAD.left || px > right || py < PAD.top || py > bottom) return setHover(null)
    const i = Math.round(((px - PAD.left) / (right - PAD.left)) * (c.rows.length - 1))
    setHover({ i, px, py })
  }
  const row = hover ? c.rows[hover.i] : null

  const point = (state: { t: number; w: number }, text: string, color: string) => (
    <g>
      <circle cx={x(state.t)} cy={y(state.w)} r={5.5} fill={color} stroke="#ffffff" strokeWidth={2} />
      {pointLabel(text, color, 8, 18, 'start', 700)({ viewBox: { x: x(state.t), y: y(state.w), width: 0, height: 0 } })}
    </g>
  )

  return (
    <div className="chart-box" ref={ref}>
      {w > 0 && h > 0 && (
        <svg
          className="psychro-svg"
          width={w}
          height={h}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <marker
              id="psychro-process-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={PATH} />
            </marker>
          </defs>
          <Background chart={c} pressure={pressure} w={w} h={h} narrow={narrow} />
          {c.hasProcess && (
            <path d={linePath(c.rows, c.processKey, x, y)} clipPath="url(#psychro-plot-area)" fill="none" stroke={PATH} strokeWidth={2.2} />
          )}
          {c.hasProcess && processArrow && (
            <line
              x1={x(processArrow.start.x)}
              y1={y(processArrow.start.y)}
              x2={x(processArrow.end.x)}
              y2={y(processArrow.end.y)}
              stroke={PATH}
              strokeWidth={2.2}
              markerEnd="url(#psychro-process-arrow)"
            />
          )}
          {point(c.plume, 'pl', PLUME_COLOR)}
          {point(c.recovery, 'rec', RECOVERY_COLOR)}
          {row && <line x1={x(row.t)} x2={x(row.t)} y1={PAD.top} y2={bottom} stroke="#cccccc" />}
        </svg>
      )}
      {hover && row && (
        <div
          className="psychro-hover"
          style={{
            top: hover.py + 10,
            ...(hover.px > w / 2 ? { right: w - hover.px + 10 } : { left: hover.px + 10 }),
            ...(hover.py > h / 2 ? { top: 'auto', bottom: h - hover.py + 10 } : {}),
          }}
        >
          <ChartTooltip row={row} chart={c} />
        </div>
      )}
    </div>
  )
}

function Chart(input: ChartInputs) {
  const c = useMemo(() => buildPsychrometricChart(input), [input])

  return (
    <section className="process-chart" aria-labelledby="process-chart-title">
      <h3 className="input-group-title" id="process-chart-title">
        Recovery process
      </h3>
      <div className="chart-legend-row" aria-label="Chart legend">
        <span><i className="is-dash" style={{ borderColor: ENTHALPY }} />Enthalpy h (kJ/kg da)</span>
        <span><i className="is-line" style={{ color: PATH }} />Process path</span>
        <span><i className="is-dot is-filled" style={{ background: PLUME_COLOR }} />pl · Recovery inlet</span>
        <span><i className="is-dot is-filled" style={{ background: RECOVERY_COLOR }} />rec · Recovery state</span>
      </div>

      <div
        className="chart"
        role="img"
        aria-label={`Recovery process from the inlet plume state at ${fmt(c.plume.t, 1)} degrees Celsius and ${fmt(c.plume.rh, 1)} percent relative humidity to the calculated saturated recovery state at ${fmt(c.recovery.t, 1)} degrees Celsius. Humidity ratio decreases from ${fmt(c.plume.w, 2)} to ${fmt(c.recovery.w, 2)} grams of water per kilogram of dry air.`}
      >
        <Plot chart={c} pressure={input.pressure} />
      </div>
    </section>
  )
}

// Re-renders only when a value the chart uses changes, so an input such as
// cycles of concentration does not rebuild it.
const MemoChart = memo(Chart)

export default function PsychrometricChart({ r }: { r: TowerResults }) {
  return <MemoChart {...chartInputs(r)} />
}

/** The two states of the chart, as numbers. */
export function PsychrometricTable({ r }: { r: TowerResults }) {
  const c = buildPsychrometricChart(chartInputs(r))
  return (
    <div className="psychro-table-wrap">
      {/* quantities down, states across: three columns fit a phone */}
      <table className="psychro-table">
        <thead>
          <tr>
            <th>State</th>
            <th><span className="psychro-key" style={{ background: PLUME_COLOR }} />pl · Recovery inlet</th>
            <th><span className="psychro-key" style={{ background: RECOVERY_COLOR }} />rec · Recovery state</th>
          </tr>
        </thead>
        <tbody>
          {/* units in the row name, so values never wrap */}
          <tr><th>Temperature <small>°C</small></th><td>{fmt(c.plume.t, 1)}</td><td>{fmt(c.recovery.t, 1)}</td></tr>
          <tr><th>Relative humidity <small>%</small></th><td>{fmt(c.plume.rh, 1)}</td><td>100</td></tr>
          <tr><th>Humidity ratio <small>g/kg da</small></th><td>{fmt(c.plume.w, 2)}</td><td>{fmt(c.recovery.w, 2)}</td></tr>
          <tr><th>Enthalpy <small>kJ/kg da</small></th><td>{fmt(c.plume.h, 2)}</td><td>{fmt(c.recovery.h, 2)}</td></tr>
        </tbody>
      </table>
    </div>
  )
}
