import { memo, useMemo } from 'react'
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
import type { TowerInputs, TowerResults } from '../lib/model'
import {
  airDynamicViscosity,
  customPressureDrop,
  resolveSpec,
  ruizPressureCoefficient,
  RUIZ_LIMITS,
  SELECTIONS,
  selectionName,
  type SelectionId,
} from '../lib/eliminators'
import { fmt } from '../lib/format'
import {
  endLabel,
  INK,
  OKABE,
  RESEARCH_TICK,
  TOOLTIP_STYLE,
  xLabel,
  yLabel,
} from './chartTheme'

const IDS = SELECTIONS
const U_MIN = 0.5
const STEPS = 120

/**
 * Curves, axis range and current point of the fan graph. The SVG chart and
 * the canvas test chart both use it, so both draw the same numbers.
 */
export function useFanCurves(r: TowerResults, inputs: TowerInputs, showAll: boolean) {
  const { rho, t, flowArea, velocity } = r.plume
  const customDp = customPressureDrop(inputs.customPerformance)
  const selected = r.eliminator.spec.id
  const view: 'all' | SelectionId = showAll ? 'all' : selected
  const shown = view === 'all' ? IDS : [view]
  const dotId = view === 'all' ? selected : view
  // Axis covers 0.5–6 m/s, extended to include the current velocity.
  const rawMax = Math.max(6, velocity * 1.15)
  const tickStep = rawMax <= 6 ? 1 : rawMax <= 15 ? 2 : rawMax <= 40 ? 5 : 10
  const uMax = Math.ceil(rawMax / tickStep) * tickStep
  const xTicks = Array.from({ length: uMax / tickStep }, (_, i) => (i + 1) * tickStep)
  // Start lower when the current velocity is below U_MIN, so its dot shows.
  const uMin = velocity > 0 ? Math.min(U_MIN, velocity) : U_MIN

  const { data, powerAt } = useMemo(() => {
    const mu = airDynamicViscosity(t)
    // Ideal air power P = A·u·Δp; the custom option keeps its set Δp at every u.
    const powerAt = (id: SelectionId, u: number) => {
      const dp =
        id === 'custom'
          ? customDp
          : ruizPressureCoefficient(resolveSpec(id), rho, u, mu) * 0.5 * rho * u * u
      return (flowArea * u * dp) / 1000
    }
    const rows = Array.from({ length: STEPS + 1 }, (_, i) => {
      const u = uMin + (i * (uMax - uMin)) / STEPS
      const row: Record<string, number> = { u: Number(u.toFixed(4)) }
      for (const id of IDS) row[id] = powerAt(id, u)
      return row
    })
    return { data: rows, powerAt }
  }, [rho, t, flowArea, customDp, uMin, uMax])
  // Outside the memo: selecting an eliminator moves the dot, not the curves.
  const dotPower = powerAt(dotId, velocity)

  return { velocity, selected, view, shown, uMin, uMax, xTicks, data, dotPower }
}

/**
 * Ideal fan air power against face velocity for all Ruiz eliminators A–F,
 * P = A·u·Δp with Δp = Kp(Re)·½ρu², at the current plume state. The selected
 * eliminator is drawn bold. The table under the graph is its legend and
 * filter: "All" shows every line, a selected row shows that line alone.
 */
function FanChart({
  r,
  inputs,
  showAll,
}: {
  r: TowerResults
  inputs: TowerInputs
  /** true: every eliminator; false: the selected eliminator only */
  showAll: boolean
}) {
  const { velocity, selected, view, shown, uMin, uMax, xTicks, data, dotPower } =
    useFanCurves(r, inputs, showAll)

  // End labels: spread names that would overlap (at least 14 px apart; the scale here is set low so short plots are safe).
  const labelShift = useMemo(() => {
    const last = data[data.length - 1]
    const top = Math.max(...shown.map((id) => last[id]))
    const px = (v: number) => (1 - v / (top || 1)) * 200
    const ends = shown.map((id) => ({ id, y: px(last[id]) })).sort((a, b) => a.y - b.y)
    const out: Record<string, number> = {}
    let prev = -Infinity
    for (const e of ends) {
      const y = Math.max(e.y, prev + 14)
      out[e.id] = y - e.y
      prev = y
    }
    return out
  }, [data, shown])

  return (
    <section className="stage-graph" aria-labelledby="fan-chart-title">
      <h3 className="input-group-title" id="fan-chart-title">
        Ideal fan air power{view === 'all' ? ', eliminators A–F and custom' : ` · ${selectionName(view)}`}
      </h3>
      <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 14, right: 58, bottom: 8, left: 0 }}>
          <XAxis
            dataKey="u"
            type="number"
            domain={[uMin, uMax]}
            ticks={xTicks}
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            label={xLabel('u  (m/s)')}
          />
          <YAxis
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            width={72}
            tickFormatter={(v: number) => fmt(v, 0)}
            label={yLabel('P  (kW)')}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value: number, name: string) => [`${fmt(value, 2)} kW`, name]}
            labelFormatter={(u) => `u = ${fmt(Number(u), 1)} m/s`}
            itemSorter={(item) => -(item.value as number)}
          />
          {/* the selected line last, so it is drawn on top */}
          {[...shown.filter((id) => id !== selected), ...shown.filter((id) => id === selected)].map((id) => {
            const sel = id === selected || view !== 'all'
            const color = sel ? OKABE.blue : OKABE.grey
            return (
              <Line
                key={id}
                dataKey={id}
                type="monotone"
                stroke={color}
                strokeWidth={sel ? 2.2 : 1.1}
                strokeOpacity={sel ? 1 : 0.6}
                dot={false}
                isAnimationActive={false}
                label={endLabel(selectionName(id), sel ? OKABE.blue : '#5d646c', data.length, labelShift[id] ?? 0)}
              />
            )
          })}
          {velocity >= uMin && (
            <ReferenceLine x={velocity} stroke="#4b525a" strokeDasharray="4 4" />
          )}
          {velocity >= uMin && (
            <ReferenceDot
              x={velocity}
              y={dotPower}
              r={5}
              fill={OKABE.blue}
              stroke="#fff"
              strokeWidth={2}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
      </div>
      <p className="card-note">
        No inputs here: velocity is from stage 1, the eliminator from stage 2.
        P = A·u·Δp, Δp = Kp(Re)·½ρu² (Ruiz et al., 2019). Ideal air power for
        the eliminator only. Ruiz tested {RUIZ_LIMITS.velocityMin}–
        {RUIZ_LIMITS.velocityMax} m/s.
      </p>
    </section>
  )
}

// Skips re-rendering while its props are the same objects (see App: the
// graphs get deferred results, so a slider drag does not wait for them).
export default memo(FanChart)
