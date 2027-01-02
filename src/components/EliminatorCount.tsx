import {
  Area,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { memo, useMemo } from 'react'
import { distributionParams, type TowerInputs, type TowerResults } from '../lib/model'
import { logClasses } from './logBins'
import { fmt, sig } from '../lib/format'
import {
  countAxisLabel,
  D_MIN_AXIS,
  INK,
  logDiameterAxis,
  OKABE,
  RESEARCH_TICK,
  RUIZ_FLOOR_UM,
  TOOLTIP_STYLE,
  xLabel,
} from './chartTheme'

interface EliminatorOutputProps {
  inputs: TowerInputs
  droplets: TowerResults['droplets']
}

/**
 * Drift eliminator output: relative number of droplets per size class of equal log width
 * entering (light) and escaping (solid) the eliminator, with the capture
 * efficiency ε(d) on the right axis.
 *   escaping mass in a class = (1 − ε(d_mid)) · inlet mass in the class
 *   count ∝ mass / d_mid³, scaled so the inlet peak is 1
 */
function EliminatorCount({
  inputs,
  droplets,
}: EliminatorOutputProps) {
  const { dropletMean, dropletSigma, dropletDMax } = inputs
  const { efficiency, driftInlet } = droplets
  const data = useMemo(() => {
    const p = distributionParams({ dropletMean, dropletSigma, dropletDMax })
    return logClasses(p, efficiency).map((r) => ({ ...r, escKgs: driftInlet * r.escMass }))
  }, [dropletMean, dropletSigma, dropletDMax, efficiency, driftInlet])

  // NaN: the velocity is invalid, so there is no capture to draw
  const valid = !Number.isNaN(droplets.massEscaping)

  return (
    <section className="stage-graph" aria-labelledby="eliminator-count-title">
      <h3 className="input-group-title" id="eliminator-count-title">
        Droplet count per size class
      </h3>
      <div className="chart-legend-row">
        <span><i style={{ background: 'transparent', border: `1px solid ${OKABE.grey}` }} />Inlet</span>
        <span><i style={{ background: OKABE.blue }} />{valid ? 'Escaping' : 'Escaping: invalid'}</span>
        <span><i className="is-dash is-dotted" style={{ color: INK }} />{valid ? 'ε(d)' : 'ε(d): invalid'}</span>
      </div>
      <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 16, right: 4, bottom: 8, left: -6 }}
        >
          <ReferenceArea yAxisId="n" x1={D_MIN_AXIS} x2={Math.min(RUIZ_FLOOR_UM, dropletDMax)} fill={INK} fillOpacity={0.06} stroke="none"
            label={{ value: '< 25 µm', position: 'insideTopLeft', fill: '#4b525a', fontSize: 13 }} />
          <XAxis dataKey="d" {...logDiameterAxis(dropletDMax)} padding={{ right: 10 }} label={xLabel('d  (µm), classes of equal log width')} />
          <YAxis
            yAxisId="n"
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            width={56}
            label={countAxisLabel}
          />
          <YAxis
            yAxisId="e"
            orientation="right"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            width={52}
            label={{ value: 'ε (%)', angle: 90, position: 'insideRight', fill: INK, fontSize: 13 }}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value: number, name: string, item) =>
              name === 'eps'
                ? [`${fmt(value, 1)} %`, 'Capture ε']
                : name === 'escaping'
                  ? [`${fmt(value, 3)}  (${sig(item.payload.escKgs, 3)} kg/s)`, 'Escaping']
                  : [fmt(value, 3), 'Inlet']
            }
            labelFormatter={(_d, items) => {
              const r = items?.[0]?.payload
              return r ? `${fmt(r.a, 1)}–${fmt(r.b, 1)} µm` : ''
            }}
          />
          {/* one bar per class; the invisible area only feeds the tooltip */}
          {data.slice(0, -1).map((r) => (
            <ReferenceArea key={`in${r.a}`} yAxisId="n" x1={r.a} x2={r.b} y1={0} y2={r.inlet}
              fill="#ffffff" fillOpacity={0} stroke={OKABE.grey} strokeWidth={0.9} ifOverflow="hidden" />
          ))}
          {valid && data.slice(0, -1).map((r) => (
            <ReferenceArea key={`es${r.a}`} yAxisId="n" x1={r.a} x2={r.b} y1={0} y2={r.escaping}
              fill={OKABE.blue} fillOpacity={0.85} stroke="#ffffff" strokeWidth={0.8} ifOverflow="hidden" />
          ))}
          <Area yAxisId="n" dataKey="inlet" type="stepAfter" fill="none" stroke="none" isAnimationActive={false} />
          <Area yAxisId="n" dataKey="escaping" type="stepAfter" fill="none" stroke="none" isAnimationActive={false} />
          <Line
            yAxisId="e"
            dataKey="eps"
            type="monotone"
            stroke={INK}
            strokeWidth={1.3}
            strokeDasharray="2 3"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </section>
  )
}

// Skips re-rendering while its props are the same objects (see App: the
// graphs get deferred results, so a slider drag does not wait for them).
export default memo(EliminatorCount)
