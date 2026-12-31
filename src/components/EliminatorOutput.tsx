import {
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { memo, useMemo } from 'react'
import type { TowerInputs, TowerResults } from '../lib/model'
import { fmt, sig } from '../lib/format'
import {
  D_MIN_AXIS,
  endLabel,
  INK,
  logDiameterAxis,
  OKABE,
  RESEARCH_TICK,
  RUIZ_FLOOR_UM,
  TOOLTIP_STYLE,
  xLabel,
  yLabel,
} from './chartTheme'

interface EliminatorOutputProps {
  inputs: TowerInputs
  droplets: TowerResults['droplets']
}

/**
 * Drift eliminator output: cumulative drift mass below each diameter for the
 * inlet, the captured part and the escaping part, all on the same basis (no
 * rescaling), so captured + escaping = inlet at every d.
 *   inlet(d)    = ṁ_drift,in · F(d)
 *   escaping(d) = ṁ_drift,in · Σ (1 − ε) ΔF   up to d
 *   captured(d) = inlet(d) − escaping(d) = ṁ_drift,in · Σ ε ΔF
 * Shown in kg/s.
 */
function EliminatorOutput({
  inputs,
  droplets,
}: EliminatorOutputProps) {
  const dMaxUm = inputs.dropletDMax
  const { split, driftInlet } = droplets
  // Every second class edge is enough for a smooth line.
  const data = useMemo(() => {
    const rows = []
    for (let i = 1; i < split.diameters.length; i += 2) {
      if (split.diameters[i] < D_MIN_AXIS) continue
      const inlet = split.inletCumulative[i]
      const escaping = split.escapingCumulative[i]
      rows.push({
        d: split.diameters[i],
        inlet: driftInlet * inlet,
        captured: driftInlet * (inlet - escaping),
        escaping: driftInlet * escaping,
      })
    }
    return rows
  }, [split, driftInlet])
  // Captured and escaping can end close together: push their names apart.
  const lastRow = data[data.length - 1]
  const capturedBelow = !lastRow || lastRow.captured <= lastRow.escaping
  const show = (v: number) => `${sig(v, 3)} kg/s`

  // NaN: the velocity is invalid, so only the inlet line has values
  const valid = !Number.isNaN(droplets.massEscaping)

  return (
    <section className="eliminator-output" aria-labelledby="eliminator-output-title">
      <h3 className="input-group-title" id="eliminator-output-title">
        Cumulative drift mass below <i>d</i>
      </h3>
      <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 16, right: 78, bottom: 8, left: 0 }}>
          <ReferenceArea x1={D_MIN_AXIS} x2={Math.min(RUIZ_FLOOR_UM, dMaxUm)} fill={INK} fillOpacity={0.06} stroke="none"
            label={{ value: '< 25 µm', position: 'insideTopLeft', fill: '#4b525a', fontSize: 13 }} />
          <XAxis
            dataKey="d"
            {...logDiameterAxis(dMaxUm)}
            label={xLabel('d  (µm)')}
          />
          <YAxis
            domain={[0, 'auto']}
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            width={64}
            tickFormatter={(v: number) => fmt(v, 3)}
            label={yLabel('ṁ below d  (kg/s)', 12)}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value: number, name: string) => [
              show(value),
              name === 'inlet' ? 'Inlet' : name === 'captured' ? 'Captured' : 'Escaping',
            ]}
            labelFormatter={(d) => `Below ${fmt(Number(d), 1)} µm`}
          />
          <Line dataKey="inlet" type="monotone" stroke={INK} strokeWidth={1.8} dot={false} isAnimationActive={false}
            label={endLabel('Inlet', INK, data.length)} />
          {valid && <Line dataKey="captured" type="monotone" stroke={OKABE.orange} strokeWidth={1.8} strokeDasharray="6 4" dot={false} isAnimationActive={false}
            label={endLabel('Captured', OKABE.orange, data.length, capturedBelow ? 7 : -7)} />}
          {valid && <Line dataKey="escaping" type="monotone" stroke={OKABE.blue} strokeWidth={1.8} dot={false} isAnimationActive={false}
            label={endLabel('Escaping', OKABE.blue, data.length, capturedBelow ? -7 : 7)} />}
        </ComposedChart>
      </ResponsiveContainer>
      </div>
      {!valid && <p className="card-note">Captured and escaping: invalid.</p>}
    </section>
  )
}

// Skips re-rendering while its props are the same objects (see App: the
// graphs get deferred results, so a slider drag does not wait for them).
export default memo(EliminatorOutput)
