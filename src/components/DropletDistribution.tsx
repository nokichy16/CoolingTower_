import { memo } from 'react'
import {
  Area,
  ComposedChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { distributionParams, type TowerInputs, type TowerResults } from '../lib/model'
import {
  massAboveCut,
  minimumFromSigma,
  sigmaFromMinimum,
} from '../lib/droplet-distribution'
import { fmt } from '../lib/format'
import Field from './Field'
import { clampToLimit, INPUT_LIMITS } from '../lib/input-limits'
import {
  countAxisLabel,
  INK,
  logDiameterAxis,
  RESEARCH_TICK,
  TOOLTIP_STYLE,
  xLabel,
} from './chartTheme'
import { logClasses } from './logBins'

interface DropletDistributionProps {
  inputs: TowerInputs
  droplets: TowerResults['droplets']
  onChange: (patch: Partial<TowerInputs>) => void
}

/**
 * Inlet drift droplets (graph 1): relative number of droplets per size
 * class of equal log width, in the style of Ruiz et al. (2013) Fig. 8. The shape comes from the
 * log-normal mass distribution set by the inputs.
 */
export default function DropletDistribution({
  inputs,
  droplets,
  onChange,
}: DropletDistributionProps) {
  const p = distributionParams(inputs)

  return (
    <section className="input-group is-wide" aria-labelledby="group-droplets">
      <h3 className="input-group-title" id="group-droplets">
        Drift droplets at the eliminator inlet
      </h3>
      <p className="stage-note">
        Liquid drift leaving the fill. Kept separate from the water vapour in
        the plume.
      </p>

      <div className="droplet-layout">
        <div className="droplet-fields">
          <Field
            label="Circulating water flow"
            sym="ṁ_circ"
            unit="kg/s"
            value={inputs.circulatingWaterFlow}
            {...INPUT_LIMITS.circulatingWaterFlow}
            step={1}
            digits={0}
            onChange={(value) => onChange({ circulatingWaterFlow: value })}
          />
          <Field
            label="Drift rate at eliminator inlet"
            sym="D_in"
            unit="%"
            value={inputs.inletDriftRate}
            {...INPUT_LIMITS.inletDriftRate}
            step={0.01}
            digits={2}
            onChange={(value) => onChange({ inletDriftRate: value })}
          />
          <dl className="droplet-derived">
            <div>
              <dt>Drift entering eliminator</dt>
              <dd>{fmt(droplets.driftInlet, 3)} kg/s</dd>
            </div>
          </dl>
          <Field
            label="Mean diameter (by mass)"
            sym="E"
            unit="µm"
            value={inputs.dropletMean}
            {...INPUT_LIMITS.dropletMean}
            step={0.5}
            digits={1}
            onChange={(value) => onChange({ dropletMean: value })}
          />
          <Field
            label="Standard deviation of ln d"
            sym="σ"
            unit=""
            value={inputs.dropletSigma}
            {...INPUT_LIMITS.dropletSigma}
            step={0.005}
            digits={3}
            onChange={(value) => onChange({ dropletSigma: value })}
          />
          <Field
            label="Smallest droplets (1 %)"
            sym="d_min"
            unit="µm"
            value={Number(p.dMinUm.toFixed(1))}
            min={Math.max(0.1, Number(minimumFromSigma(inputs.dropletMean, INPUT_LIMITS.dropletSigma.max).toFixed(1)))}
            max={Number(minimumFromSigma(inputs.dropletMean, INPUT_LIMITS.dropletSigma.min).toFixed(1))}
            step={0.1}
            digits={1}
            onChange={(value) =>
              onChange({
                // d_min bounds are rounded to 0.1 µm, so keep σ in its range.
                dropletSigma: clampToLimit(
                  Number(sigmaFromMinimum(value, inputs.dropletMean).toFixed(4)),
                  INPUT_LIMITS.dropletSigma,
                ),
              })
            }
          />
          <Field
            label="Largest droplets (100 %)"
            sym="d_max"
            unit="µm"
            value={inputs.dropletDMax}
            {...INPUT_LIMITS.dropletDMax}
            step={10}
            digits={0}
            onChange={(value) => onChange({ dropletDMax: value })}
          />
          <dl className="droplet-derived">
            <div>
              <dt>Median d_med = e^μ_ln</dt>
              <dd>{fmt(p.dMedUm, 1)} µm</dd>
            </div>
            <div>
              <dt>Mass removed by the cut at d_max</dt>
              <dd>{fmt(100 * massAboveCut(p), 2)} %</dd>
            </div>
          </dl>
        </div>

        <InletCountChart
          dropletMean={inputs.dropletMean}
          dropletSigma={inputs.dropletSigma}
          dropletDMax={inputs.dropletDMax}
        />
      </div>
    </section>
  )
}

/** Inlet count graph. Re-renders only when E, σ or d_max changes. */
const InletCountChart = memo(function InletCountChart(
  inputs: Pick<TowerInputs, 'dropletMean' | 'dropletSigma' | 'dropletDMax'>,
) {
  const p = distributionParams(inputs)
  const bins = logClasses(p)
  return (
    <div className="droplet-result">
      <span className="droplet-chart-title">
        Inlet: relative number of droplets per size class (equal log width)
      </span>
      <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={bins}
          margin={{ top: 12, right: 14, bottom: 8, left: -6 }}
        >
          <XAxis dataKey="d" {...logDiameterAxis(p.dMaxUm)} label={xLabel('d  (µm)')} />
          <YAxis
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tick={RESEARCH_TICK}
            stroke={INK}
            tickSize={5}
            width={60}
            label={countAxisLabel}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value: number) => [fmt(value, 3), 'Relative count']}
            labelFormatter={(_d, items) => {
              const r = items?.[0]?.payload
              return r ? `${fmt(r.a, 1)}–${fmt(r.b, 1)} µm` : ''
            }}
          />
          {bins.slice(0, -1).map((r) => (
            <ReferenceArea key={r.a} x1={r.a} x2={r.b} y1={0} y2={r.inlet}
              fill={INK} fillOpacity={0.14} stroke={INK} strokeWidth={0.9} ifOverflow="hidden" />
          ))}
          <Area dataKey="inlet" type="stepAfter" fill="none" stroke="none" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </div>
  )
})
