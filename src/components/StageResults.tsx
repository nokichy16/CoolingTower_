import { distributionParams, type TowerResults } from '../lib/model'
import { CUSTOM_SIZES_UM, describeSpec, RUIZ_LIMITS, selectionName } from '../lib/eliminators'
import type { StageId, StagePath } from '../lib/stages'
import { fmt, sig, INVALID } from '../lib/format'
import { lazy, Suspense } from 'react'
import SymbolText from './SymbolText'

// KaTeX is large, so the maths notation loads after the page; until then
// each formula shows as plain text.
const Formula = lazy(() => import('./Formula'))

interface Row {
  label: string
  formula: string
  value: string
  unit: string
  kind?: 'input' | 'result'
  /** [size, value] pairs, shown as a grid under the label in place of `value` */
  pairs?: [string, string][]
}

interface StageBlock {
  id: StageId
  index: string
  name: string
  path: StagePath
  rows: Row[]
  notes?: string[]
}

const input = (label: string, value: string, unit: string): Row => ({
  label,
  formula: 'input',
  value,
  unit,
  kind: 'input',
})

/**
 * Every calculated value, grouped by stage and always visible. Each row shows
 * the quantity, the formula used and the value; input rows are greyed.
 */
export default function StageResults({
  r,
  selected,
  onSelect,
}: {
  r: TowerResults
  selected: StageId
  onSelect: (id: StageId) => void
}) {
  const i = r.inputs
  const d = r.droplets
  const p = distributionParams(i)

  const blocks: StageBlock[] = [
    {
      id: 'plume',
      index: '1A',
      name: 'Inlet · Plume & airflow',
      path: 'air',
      rows: [
        input('Plume temperature T_pl', fmt(i.plumeTemperature, 1), '°C'),
        input('Relative humidity RH_pl', fmt(i.plumeRh, 0), '%'),
        input('Atmospheric pressure P', fmt(i.pressure / 1000, 1), 'kPa'),
        input('Flow area A', fmt(i.flowArea, 2), 'm²'),
        input('Superficial air velocity u_pl = j_g', fmt(i.plumeVelocity, 3), 'm/s'),
        { label: 'Saturation pressure', formula: 'p_sat = 610.94·exp(17.625T / (T + 243.04))', value: fmt(r.plume.pSat, 0), unit: 'Pa' },
        { label: 'Vapour pressure', formula: 'p_v = RH·p_sat', value: fmt(r.plume.pv, 0), unit: 'Pa' },
        { label: 'Humidity ratio ω_pl', formula: 'ω = 0.622·p_v / (P − p_v)', value: sig(r.plume.omega, 4), unit: 'kg/kg da' },
        { label: 'Dew point', formula: 'T_dew : p_sat(T_dew) = p_v', value: Number.isNaN(r.plume.dewPoint) ? '—' : fmt(r.plume.dewPoint, 1), unit: '°C' },
        { label: 'Enthalpy h_pl', formula: 'h = 1.006T + ω(2501 + 1.86T)', value: fmt(r.plume.h, 1), unit: 'kJ/kg da' },
        { label: 'Moist-air density ρ', formula: 'ρ = (1 + ω)P / (R_da·T(1 + 1.608ω))', value: fmt(r.plume.rho, 3), unit: 'kg/m³' },
        { label: 'Volumetric flow V̇', formula: 'V̇ = A·u', value: fmt(r.plume.vDot, 1), unit: 'm³/s' },
        { label: 'Dry-air mass flow ṁ_da', formula: 'ṁ_da = ρV̇ / (1 + ω)', value: fmt(r.plume.airMassFlow, 1), unit: 'kg/s' },
      ],
    },
    {
      id: 'drift',
      index: '1B',
      name: 'Inlet · Drift droplets',
      path: 'liquid',
      rows: [
        input('Circulating water ṁ_circ', fmt(i.circulatingWaterFlow, 0), 'kg/s'),
        input('Inlet drift rate D_in', fmt(i.inletDriftRate, 2), '%'),
        input('Mean diameter E (by mass)', fmt(i.dropletMean, 1), 'µm'),
        input('Std. deviation of ln d σ', fmt(i.dropletSigma, 3), ''),
        input('Smallest d_min (1 %), linked to σ', fmt(p.dMinUm, 1), 'µm'),
        input('Largest d_max (100 %)', fmt(i.dropletDMax, 0), 'µm'),
        { label: 'Drift entering eliminator', formula: 'ṁ_drift,in = ṁ_circ·D_in / 100', value: sig(d.driftInlet, 3), unit: 'kg/s' },
        { label: 'Log mean μ_ln', formula: 'μ_ln = ln E − σ²/2', value: fmt(Math.log(p.dMedUm), 3), unit: '' },
        { label: 'Median d_med', formula: 'd_med = e^μ_ln', value: fmt(p.dMedUm, 1), unit: 'µm' },
      ],
      notes: ['Defaults are a fit to Ruiz et al. (2013) outlet data; the inlet shape and D_in are assumptions.'],
    },
    {
      id: 'droplets',
      index: '2',
      name: 'Drift eliminator',
      path: 'liquid',
      rows: [
        input('Eliminator', selectionName(r.eliminator.spec.id), ''),
        ...(r.eliminator.spec.id === 'custom'
          ? [input('Set pressure drop Δp', fmt(i.customPerformance.pressureDropPa, 1), 'Pa'),
             {
               ...input('Set ε at each droplet size', '', ''),
               pairs: CUSTOM_SIZES_UM.map((size, k): [string, string] => [`${size} µm`, `${fmt(i.customPerformance.efficiencyPct[k], 0)} %`]),
             }]
          : []),
        ...(r.eliminator.spec.id === 'custom'
          ? []
          : [
          { label: 'Type', formula: describeSpec(r.eliminator.spec), value: r.eliminator.spec.type, unit: '' },
          { label: 'Air viscosity μ', formula: 'Sutherland: μ = 1.458e-6·T^1.5 / (T + 110.4)', value: sig(r.eliminator.dynamicViscosity, 4), unit: 'Pa·s' },
          { label: 'Reynolds number', formula: 'Re = ρuL / μ', value: fmt(r.eliminator.reynolds, 0), unit: '' },
          { label: 'Loss coefficient Kp', formula: 'Kp = f(Re, geometry)  (Ruiz 2019)', value: fmt(r.eliminator.pressureCoefficient, 2), unit: '' },
          { label: 'Stokes number at d_med (range check)', formula: 'St = ρ_w·u·d² / (18μL)', value: fmt(r.eliminator.stokes, 3), unit: '' },
          { label: 'Pressure drop Δp', formula: 'Δp = Kp·½ρu²', value: fmt(d.pressureDrop, 1), unit: 'Pa' },
            ]),
        { label: 'Mass fraction escaping', formula: 'η_esc = ∫(1 − ε(d)) dF(d)', value: fmt(100 * d.massEscaping, 1), unit: '%' },
        { label: 'Mass fraction captured', formula: '1 − η_esc = ∫ε(d) dF(d)', value: fmt(100 * d.massCaptured, 1), unit: '%' },
        { label: 'Drift escaping', formula: 'ṁ_esc = ṁ_drift,in·η_esc', value: sig(d.driftEscaping, 3), unit: 'kg/s' },
        { label: 'Drift captured', formula: 'ṁ_cap = ṁ_drift,in·(1 − η_esc)', value: sig(d.driftCaptured, 3), unit: 'kg/s' },
        // not shown for a custom eliminator
        ...(r.eliminator.spec.id === 'custom' ? [] : [
          { label: 'Superficial air velocity, inlet = outlet', formula: 'j_g = V̇ / A', value: fmt(d.superficial.airIn, 3), unit: 'm/s' },
          { label: 'Superficial water velocity, inlet', formula: 'j_l,in = ṁ_drift,in / (ρ_w·A)', value: sig(d.superficial.waterIn * 1e6, 3), unit: '×10⁻⁶ m/s' },
          { label: 'Superficial water velocity, outlet', formula: 'j_l,out = ṁ_esc / (ρ_w·A)', value: sig(d.superficial.waterOut * 1e6, 3), unit: '×10⁻⁶ m/s' },
          { label: 'Quality, inlet', formula: 'x_in = ρV̇ / (ρV̇ + ṁ_drift,in)', value: fmt(d.quality.in, 4), unit: '' },
          { label: 'Quality, outlet', formula: 'x_out = ρV̇ / (ρV̇ + ṁ_esc)', value: fmt(d.quality.out, 4), unit: '' },
        ]),
      ],
      notes: [
        ...r.eliminator.pressureRangeIssues.map((t) => `Outside the Ruiz pressure-correlation range: ${t}.`),
        `Ruiz tested ${RUIZ_LIMITS.velocityMin}–${RUIZ_LIMITS.velocityMax} m/s and droplets ≥ ${RUIZ_LIMITS.dropletDiameterMin} µm.`,
        r.eliminator.spec.id === 'custom' ? 'Custom: Δp and ε(d) are set directly; ε is interpolated in ln d between the set sizes.' : 'Every size is partly captured, by ε(d).',
        ...(r.eliminator.spec.id === 'custom' ? [] : ['Superficial velocity is over the whole area A. Water uses ρ_w = 997 kg/m³ and counts drift droplets only.']),
      ],
    },
    {
      id: 'fan',
      index: '3',
      name: 'Fan',
      path: 'air',
      rows: [
        { label: 'Volumetric flow V̇', formula: 'from stage 1 (inlet)', value: fmt(r.plume.vDot, 1), unit: 'm³/s' },
        { label: 'Eliminator pressure drop Δp', formula: 'from stage 2', value: fmt(d.pressureDrop, 1), unit: 'Pa' },
        { label: 'Ideal fan air power', formula: 'P = V̇·Δp', value: fmt(d.fanAirPower, 2), unit: 'kW' },
      ],
      notes: ['Eliminator loss only; no fan, motor or drive efficiency.'],
    },
    {
      id: 'recovery',
      index: '4',
      name: 'Condensation recovery',
      path: 'air',
      rows: [
        input('Cooling below dew point ΔT_dew', fmt(i.coolingBelowDewPoint, 1), '°C'),
        input('Cycles of concentration CoC', fmt(i.cyclesOfConcentration, 1), ''),
        { label: 'Recovery outlet T_rec', formula: 'T_rec = T_dew − ΔT_dew  (saturated)', value: fmt(r.recovery.t, 1), unit: '°C' },
        { label: 'Outlet humidity ratio ω_rec', formula: 'ω_rec = ω_sat(T_rec)', value: sig(r.recovery.omega, 4), unit: 'kg/kg da' },
        { label: 'Outlet enthalpy h_rec', formula: 'h_rec = h_sat(T_rec)', value: fmt(r.recovery.h, 1), unit: 'kJ/kg da' },
        { label: 'Humidity condensed Δω', formula: 'Δω = ω_pl − ω_rec', value: sig(r.recovery.dOmega, 4), unit: 'kg/kg da' },
        { label: 'Enthalpy removed Δh', formula: 'Δh = h_pl − h_rec', value: fmt(r.recovery.dH, 1), unit: 'kJ/kg da' },
        { label: 'Water recovered', formula: 'ṁ_cond = ṁ_da·Δω', value: fmt(r.recovery.mDotCond, 3), unit: 'kg/s' },
        { label: 'Cooling duty', formula: 'Q = ṁ_da·Δh', value: fmt(r.recovery.qDuty, 0), unit: 'kW' },
        { label: 'Energy per kilogram', formula: 'e = Δh / Δω', value: r.recovery.feasible ? fmt(r.recovery.e, 0) : '—', unit: 'kJ/kg' },
        { label: 'Blowdown / evaporation', formula: 'B/E = 1 / (CoC − 1)', value: fmt(100 * r.waterBalance.blowdownToEvaporationRatio, 1), unit: '%' },
      ],
      notes: ['Theoretical condensate and air-side duty; not equipment sizing.'],
    },
  ]

  const rowsOf = (b: StageBlock) => (
    <ul className="stage-result-rows">
      {b.rows.map((row) => (
        <li key={row.label} className={[row.kind === 'input' && 'is-input', row.pairs && 'has-pairs'].filter(Boolean).join(' ')}>
          <span className="row-label">
            <span>
              <SymbolText text={row.label} />
              {row.kind === 'input' && <em className="input-tag">input</em>}
            </span>
            {row.kind !== 'input' && (
              <Suspense fallback={<span className="formula-text">{row.formula}</span>}>
                <Formula text={row.formula} />
              </Suspense>
            )}
          </span>
          {row.pairs ? (
            <dl className="row-pairs">
              {row.pairs.map(([size, value]) => (
                <div key={size}>
                  <dt>{size}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <span className="row-value">
              <strong>{row.value}</strong>
              {row.unit && row.value !== INVALID && <small>{row.unit}</small>}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
  const notesOf = (b: StageBlock) =>
    b.notes && b.notes.length > 0 ? (
      <ul className="stage-result-notes">
        {b.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    ) : null
  const current = blocks.find((b) => b.id === selected) ?? blocks[0]

  return (
    <section className="stage-results" aria-labelledby="stage-results-title">
      {/* the open stage first */}
      <div className="output-section-head">
        <h2 id="stage-results-title">Calculated values · {current.name}</h2>
      </div>
      <div className={`stage-result is-current is-${current.path}`}>
        {rowsOf(current)}
        {notesOf(current)}
      </div>

      {/* every stage, on request */}
      <details className="all-calculations">
        <summary>View all calculations</summary>
        <div className="stage-result-grid">
          {blocks.map((b) => (
            <section key={b.id} className={`stage-result is-${b.path}`}>
              <header className="stage-result-head">
                <span className="stage-result-index">{b.index}</span>
                <strong>{b.name}</strong>
                <button
                  type="button"
                  className="stage-result-edit"
                  onClick={() => onSelect(b.id)}
                >
                  Open stage
                </button>
              </header>
              {rowsOf(b)}
              {notesOf(b)}
            </section>
          ))}
        </div>
      </details>
    </section>
  )
}
