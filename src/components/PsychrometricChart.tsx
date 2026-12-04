/**
 * Recovery process plot.
 *
 * Ported from the original single-file Plotly webapp. The chart content is the
 * same — relative-humidity background curves, constant-enthalpy lines, and the
 * state 1 → state 2 process path — but it is drawn with the Recharts primitives
 * this project already uses, so the app keeps one chart library and one visual
 * language. The numeric callouts that Plotly drew as paper annotations are
 * plain markup underneath the plot, where they stay legible at any width.
 */

import { memo, useEffect, useMemo, useState } from 'react'
import {
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TowerResults } from '../lib/model'
import {
  buildPsychrometricChart,
  type PsychrometricChartData,
} from '../lib/psychrometric-chart'
import { fmt } from '../lib/format'
import { INK, OKABE } from './chartTheme'

// Research style: the chart's reference curves in ink and grey; colour only
// on the process path and its two states.
const AXIS = INK
const LINE = INK
const RH_MAIN = INK
const RH_FAINT = 'rgba(22, 25, 29, 0.28)'
const ENTHALPY = 'rgba(22, 25, 29, 0.38)'
const PATH = OKABE.blue
const STATE_1 = OKABE.orange
const STATE_2 = OKABE.blue

function ticksBetween(min: number, max: number, step: number): number[] {
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    out.push(Number(v.toFixed(6)))
  }
  return out
}

interface TooltipEntry {
  dataKey?: string | number
  value?: number | string
  color?: string
}

interface TooltipProps {
  active?: boolean
  label?: number | string
  payload?: TooltipEntry[]
  chart: PsychrometricChartData
}

/**
 * Only the relative-humidity curves are reported. Listing every enthalpy line
 * as well turns the tooltip into a wall of numbers for no gain.
 */
function ChartTooltip({ active, label, payload, chart }: TooltipProps) {
  if (!active || !payload?.length) return null

  const hoveredTemperature = Number(label)
  const stateThreshold = ((chart.maxT - chart.minT) / 80) * 1.25
  const nearestState = [chart.state1, chart.state2]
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

  const rows = payload.filter(
    (entry) =>
      typeof entry.dataKey === 'string' &&
      entry.dataKey.startsWith('rh') &&
      typeof entry.value === 'number',
  )
  if (!rows.length) return null

  return (
    <div className="psychro-tip">
      <strong>T = {fmt(Number(label), 1)} °C</strong>
      {rows.map((entry) => (
        <span key={String(entry.dataKey)}>
          {String(entry.dataKey).replace('rh', '')} % RH ·{' '}
          {fmt(Number(entry.value), 2)} g/kg da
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

function PsychrometricChart({ r }: { r: TowerResults }) {
  const c = useMemo(() => buildPsychrometricChart(r), [r])
  const narrow = useNarrow()
  const processPoints = c.rows.flatMap((row) => {
    const w = row[c.processKey]
    return typeof w === 'number' ? [{ x: row.t, y: w }] : []
  })
  const arrowEndIndex = Math.floor((processPoints.length - 1) / 2)
  const arrowStartIndex = Math.min(
    processPoints.length - 1,
    arrowEndIndex + 5,
  )
  const processArrow = processPoints.length > 1
    ? {
        start: processPoints[arrowStartIndex],
        end: processPoints[arrowEndIndex],
      }
    : null

  return (
    <section className="process-chart" aria-labelledby="process-chart-title">
      <h3 className="input-group-title" id="process-chart-title">
        Recovery process
      </h3>
      <div className="chart-legend-row" aria-label="Chart legend">
        <span><i className="is-dash" style={{ borderColor: ENTHALPY }} />Enthalpy h (kJ/kg da)</span>
        <span><i className="is-line" style={{ color: PATH }} />Process path</span>
        <span><i className="is-dot is-filled" style={{ background: STATE_1 }} />1 · Recovery inlet</span>
        <span><i className="is-dot is-filled" style={{ background: STATE_2 }} />2 · Recovery state</span>
      </div>

      <div
        className="chart"
        role="img"
        aria-label={`Recovery process from the inlet plume state at ${fmt(c.state1.t, 1)} degrees Celsius and ${fmt(c.state1.rh, 1)} percent relative humidity to the calculated saturated recovery state at ${fmt(c.state2.t, 1)} degrees Celsius. Humidity ratio decreases from ${fmt(c.state1.w, 2)} to ${fmt(c.state2.w, 2)} grams of water per kilogram of dry air.`}
      >
        <div className="chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={c.rows}
            margin={{ top: 22, right: 4, bottom: 16, left: 22 }}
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
            <XAxis
              dataKey="t"
              type="number"
              domain={[c.minT, c.maxT]}
              ticks={ticksBetween(c.minT, c.maxT, 5)}
              allowDataOverflow
              tick={{ fill: AXIS, fontSize: 12 }}
              tickSize={5}
              stroke={LINE}
              tickFormatter={(v: number) => `${fmt(v, 0)}`}
              label={{
                value: 'Dry-bulb temperature T (°C)',
                position: 'bottom',
                offset: 0,
                fill: AXIS,
                fontSize: 12,
              }}
            />
            <YAxis
              type="number"
              domain={[c.yMin, c.yMax]}
              ticks={ticksBetween(c.yMin, c.yMax, 5)}
              allowDataOverflow
              orientation="right"
              width={58}
              tick={{ fill: AXIS, fontSize: 12 }}
              tickSize={5}
              stroke={LINE}
              label={{
                value: 'Humidity ratio W (g/kg da)',
                angle: 90,
                position: 'insideRight',
                offset: 0,
                fill: AXIS,
                fontSize: 12,
                style: { textAnchor: 'middle' },
              }}
            />
            <Tooltip content={<ChartTooltip chart={c} />} />

            {c.enthalpySeries.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={ENTHALPY}
                strokeWidth={1}
                strokeDasharray="5 4"
                dot={false}
                activeDot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}

            {c.rhSeries.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={s.key === 'rh100' ? RH_MAIN : RH_FAINT}
                strokeWidth={s.key === 'rh100' ? 1.6 : 0.9}
                dot={false}
                activeDot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}

            {c.enthalpySeries.filter((_, i) => !narrow || i % 2 === 1).map((s) => (
              <ReferenceDot
                key={`label-${s.key}`}
                x={s.labelT}
                y={s.labelW}
                r={0}
                label={{
                  value: s.label,
                  position: 'left',
                  offset: 6,
                  fill: '#5d646c',
                  fontSize: 11.5,
                }}
              />
            ))}

            {/* the saturation curve needs no label: it is the chart's edge */}
            {c.rhSeries.map((s) =>
              s.label && s.key !== 'rh100' && (!narrow || Number(s.key.slice(2)) % 20 === 0) ? (
                <ReferenceDot
                  key={`label-${s.key}`}
                  x={s.labelT}
                  y={s.labelW}
                  r={0}
                  label={{
                    value: s.label,
                    position: 'left',
                    offset: 4,
                    fill: '#3c434b',
                    fontSize: 11.5,
                  }}
                />
              ) : null,
            )}

            {c.hasProcess && (
              <Line
                type="monotone"
                dataKey={c.processKey}
                stroke={PATH}
                strokeWidth={2.2}
                dot={false}
                activeDot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            )}

            {c.hasProcess && processArrow && (
              <ReferenceLine
                segment={[processArrow.start, processArrow.end]}
                stroke={PATH}
                strokeWidth={2.2}
                markerEnd="url(#psychro-process-arrow)"
              />
            )}

            <ReferenceDot
              x={c.state1.t}
              y={c.state1.w}
              r={5.5}
              fill={STATE_1}
              stroke="#ffffff"
              strokeWidth={2}
              label={{
                value: '1',
                position: 'top',
                fill: STATE_1,
                fontSize: 13.5,
              }}
            />
            <ReferenceDot
              x={c.state2.t}
              y={c.state2.w}
              r={5.5}
              fill={STATE_2}
              stroke="#ffffff"
              strokeWidth={2}
              label={{
                value: '2',
                position: 'bottom',
                fill: STATE_2,
                fontSize: 13.5,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      </div>

      <div className="psychro-table-wrap">
        {/* quantities down, states across: three columns fit a phone */}
        <table className="psychro-table">
          <thead>
            <tr>
              <th>State</th>
              <th><span className="psychro-key" style={{ background: STATE_1 }} />1 · Recovery inlet</th>
              <th><span className="psychro-key" style={{ background: STATE_2 }} />2 · Recovery state</th>
            </tr>
          </thead>
          <tbody>
            {/* units in the row name, so values never wrap */}
            <tr><th>Temperature <small>°C</small></th><td>{fmt(c.state1.t, 1)}</td><td>{fmt(c.state2.t, 1)}</td></tr>
            <tr><th>Relative humidity <small>%</small></th><td>{fmt(c.state1.rh, 1)}</td><td>100</td></tr>
            <tr><th>Humidity ratio <small>g/kg da</small></th><td>{fmt(c.state1.w, 2)}</td><td>{fmt(c.state2.w, 2)}</td></tr>
            <tr><th>Enthalpy <small>kJ/kg da</small></th><td>{fmt(c.state1.h, 2)}</td><td>{fmt(c.state2.h, 2)}</td></tr>
          </tbody>
        </table>
      </div>

    </section>
  )
}

// Skips re-rendering while its props are the same objects (see App: the
// graphs get deferred results, so a slider drag does not wait for them).
export default memo(PsychrometricChart)
