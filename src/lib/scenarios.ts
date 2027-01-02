/**
 * Save and load a scenario as a two-column CSV file (Quantity, Value).
 *
 * The file holds the inputs first, then the results. Only the inputs are read
 * back; the result rows are there for a person who opens the file in a
 * spreadsheet. The label tables below are the single source for both writing
 * and reading.
 */
import { CUSTOM_SIZES_UM, SELECTIONS, type SelectionId } from './eliminators.ts'
import {
  DEFAULT_INPUTS,
  distributionParams,
  type TowerInputs,
  type TowerResults,
} from './model.ts'
import { INPUT_LIMITS, type Limit } from './input-limits.ts'
import { INVALID, roundsToZero, small } from './format.ts'

const BOM = '﻿'
const HEADER = ['Quantity', 'Value'] as const
const ELIMINATOR_LABEL = 'Eliminator'

/** One input row: how to write it and how to apply a value read from a file. */
interface InputRow {
  label: string
  /** Written, and noted as missing, only for a custom eliminator. */
  customOnly: boolean
  text: (i: TowerInputs) => string
  /** Apply the text to the inputs; on failure, the reason for the note. */
  apply: (i: TowerInputs, text: string) => string | null
}

function numberRow(
  label: string,
  get: (i: TowerInputs) => number,
  set: (i: TowerInputs, v: number) => void,
  limit: Limit,
  customOnly = false,
): InputRow {
  return {
    label,
    customOnly,
    text: (i) => String(get(i)),
    apply: (i, text) => {
      // A spreadsheet set to a decimal comma saves 0.2 as "0,2".
      const t = text.trim()
      const v = t === '' ? NaN : Number(/^-?\d+,\d+$/.test(t) ? t.replace(',', '.') : t)
      if (!Number.isFinite(v)) return 'Not a valid value'
      if (v < limit.min || v > limit.max) {
        return `Value ${v} is not from ${limit.min} to ${limit.max}`
      }
      set(i, v)
      return null
    },
  }
}

const INPUT_ROWS: InputRow[] = [
  numberRow('Plume temperature T_pl (°C)', (i) => i.plumeTemperature, (i, v) => { i.plumeTemperature = v }, INPUT_LIMITS.plumeTemperature),
  numberRow('Relative humidity RH_pl (%)', (i) => i.plumeRh, (i, v) => { i.plumeRh = v }, INPUT_LIMITS.plumeRh),
  numberRow('Pressure P (Pa)', (i) => i.pressure, (i, v) => { i.pressure = v }, INPUT_LIMITS.pressure),
  numberRow('Flow area A (m²)', (i) => i.flowArea, (i, v) => { i.flowArea = v }, INPUT_LIMITS.flowArea),
  numberRow('Velocity u_pl (m/s)', (i) => i.plumeVelocity, (i, v) => { i.plumeVelocity = v }, INPUT_LIMITS.plumeVelocity),
  numberRow('Circulating water ṁ_circ (kg/s)', (i) => i.circulatingWaterFlow, (i, v) => { i.circulatingWaterFlow = v }, INPUT_LIMITS.circulatingWaterFlow),
  numberRow('Inlet drift rate D_in (%)', (i) => i.inletDriftRate, (i, v) => { i.inletDriftRate = v }, INPUT_LIMITS.inletDriftRate),
  numberRow('Mean diameter E (µm)', (i) => i.dropletMean, (i, v) => { i.dropletMean = v }, INPUT_LIMITS.dropletMean),
  numberRow('σ of ln d', (i) => i.dropletSigma, (i, v) => { i.dropletSigma = v }, INPUT_LIMITS.dropletSigma),
  numberRow('Largest droplet d_max (µm)', (i) => i.dropletDMax, (i, v) => { i.dropletDMax = v }, INPUT_LIMITS.dropletDMax),
  {
    label: ELIMINATOR_LABEL,
    customOnly: false,
    text: (i) => i.eliminatorId,
    apply: (i, text) => {
      const id = text.trim() as SelectionId
      if (!SELECTIONS.includes(id)) return 'Not a valid value'
      i.eliminatorId = id
      return null
    },
  },
  numberRow('Custom Δp (Pa)', (i) => i.customPerformance.pressureDropPa, (i, v) => { i.customPerformance.pressureDropPa = v }, INPUT_LIMITS.customPressureDrop, true),
  ...CUSTOM_SIZES_UM.map((d, k) =>
    numberRow(
      `Custom ε at ${d} µm (%)`,
      (i) => i.customPerformance.efficiencyPct[k],
      (i, v) => { i.customPerformance.efficiencyPct[k] = v },
      INPUT_LIMITS.customEfficiency,
      true,
    ),
  ),
  numberRow('Cooling below dew point ΔT_dew (°C)', (i) => i.coolingBelowDewPoint, (i, v) => { i.coolingBelowDewPoint = v }, INPUT_LIMITS.coolingBelowDewPoint),
  numberRow('Cycles of concentration CoC', (i) => i.cyclesOfConcentration, (i, v) => { i.cyclesOfConcentration = v }, INPUT_LIMITS.cyclesOfConcentration),
]

/** A result with no number: "invalid" for NaN (invalid input), else empty. */
const noNumber = (v: number) => (Number.isNaN(v) ? INVALID : '')
/** Fixed decimals, no thousands separator; a small value keeps its digits. */
const fixed = (v: number, k: number) =>
  !Number.isFinite(v) ? noNumber(v) : roundsToZero(v, k) ? small(v) : v.toFixed(k)
/** Significant figures. */
const sigFig = (v: number, k = 4) =>
  Number.isFinite(v) ? String(Number(v.toPrecision(k))) : noNumber(v)

const RESULT_ROWS: Array<[label: string, text: (r: TowerResults) => string]> = [
  ['Saturation pressure (Pa)', (r) => fixed(r.plume.pSat, 0)],
  ['Vapour pressure (Pa)', (r) => fixed(r.plume.pv, 0)],
  ['Humidity ratio ω_pl (kg/kg da)', (r) => sigFig(r.plume.omega)],
  ['Dew point (°C)', (r) => (Number.isNaN(r.plume.dewPoint) ? '' : fixed(r.plume.dewPoint, 1))],
  ['Enthalpy h_pl (kJ/kg da)', (r) => fixed(r.plume.h, 1)],
  ['Density ρ (kg/m³)', (r) => fixed(r.plume.rho, 3)],
  ['Volume flow V̇ (m³/s)', (r) => fixed(r.plume.vDot, 1)],
  ['Dry-air mass flow ṁ_da (kg/s)', (r) => fixed(r.plume.airMassFlow, 1)],
  ['Drift entering (kg/s)', (r) => sigFig(r.droplets.driftInlet, 3)],
  ['Median d_med (µm)', (r) => fixed(distributionParams(r.inputs).dMedUm, 1)],
  ['Smallest d_min, 1 % point (µm)', (r) => fixed(distributionParams(r.inputs).dMinUm, 1)],
  ['Reynolds number', (r) => (r.inputs.eliminatorId === 'custom' ? '' : fixed(r.eliminator.reynolds, 0))],
  ['Loss coefficient Kp', (r) => fixed(r.eliminator.pressureCoefficient, 2)],
  ['Pressure drop Δp (Pa)', (r) => fixed(r.droplets.pressureDrop, 1)],
  ['Mass escaping (%)', (r) => fixed(100 * r.droplets.massEscaping, 1)],
  ['Drift escaping (kg/s)', (r) => sigFig(r.droplets.driftEscaping, 3)],
  ['Drift captured (kg/s)', (r) => sigFig(r.droplets.driftCaptured, 3)],
  ['Ideal air power (kW)', (r) => fixed(r.droplets.fanAirPower, 2)],
  ['Outlet T_rec (°C)', (r) => fixed(r.recovery.t, 1)],
  ['Humidity condensed Δω (kg/kg da)', (r) => sigFig(r.recovery.dOmega)],
  ['Enthalpy removed Δh (kJ/kg da)', (r) => fixed(r.recovery.dH, 1)],
  ['Water recovered (kg/s)', (r) => fixed(r.recovery.mDotCond, 3)],
  ['Cooling duty (kW)', (r) => fixed(r.recovery.qDuty, 0)],
  ['Energy per kilogram (kJ/kg)', (r) => fixed(r.recovery.e, 0)],
  ['Blowdown / evaporation (%)', (r) => fixed(100 * r.waterBalance.blowdownToEvaporationRatio, 1)],
]

/**
 * Label key for reading: lower-case ASCII letters and digits only. A file that
 * Excel saved in the Windows code page turns ₄, µ, ṁ, Δ and σ into "?"; the
 * key ignores them, so such a file still loads.
 */
export const labelKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]/g, '')

function quote(field: string): string {
  return /[",\r\n]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field
}

export function scenarioToCsv(results: TowerResults): string {
  const inputs = results.inputs
  const rows: string[][] = [[...HEADER]]
  for (const row of INPUT_ROWS) {
    if (row.customOnly && inputs.eliminatorId !== 'custom') continue
    rows.push([row.label, row.text(inputs)])
  }
  for (const [label, text] of RESULT_ROWS) rows.push([label, text(results)])
  return BOM + rows.map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n'
}

/** Split CSV text into rows of fields. Handles quotes, CRLF and LF. */
function splitCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let k = 0; k < text.length; k += 1) {
    const c = text[k]
    if (inQuotes) {
      if (c === '"') {
        if (text[k + 1] === '"') {
          field += '"'
          k += 1
        } else inQuotes = false
      } else field += c
    } else if (c === '"') inQuotes = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[k + 1] === '\n') k += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

export function parseScenarioCsv(text: string): { inputs: TowerInputs; notes: string[] } {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r\n|\n|\r/, 1)[0] ?? ''
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ','
  const values = new Map<string, string>()
  for (const row of splitCsv(clean, delimiter)) {
    if (row.length < 2) continue
    const key = labelKey(row[0])
    if (!values.has(key)) values.set(key, row[1])
  }

  if (!INPUT_ROWS.some((row) => values.has(labelKey(row.label)))) {
    throw new Error('No input rows found. Use a file saved with "Save CSV".')
  }

  const inputs: TowerInputs = {
    ...DEFAULT_INPUTS,
    customPerformance: {
      ...DEFAULT_INPUTS.customPerformance,
      efficiencyPct: [...DEFAULT_INPUTS.customPerformance.efficiencyPct],
    },
  }
  const notes: string[] = []
  // The eliminator is read first: it decides whether the custom rows count.
  const ordered = [...INPUT_ROWS].sort(
    (a, b) => Number(b.label === ELIMINATOR_LABEL) - Number(a.label === ELIMINATOR_LABEL),
  )
  for (const row of ordered) {
    if (row.customOnly && inputs.eliminatorId !== 'custom') continue
    // Files saved before the names changed hold T₄, RH₄ and u₄, not T_pl, RH_pl and u_pl.
    const raw = values.get(labelKey(row.label)) ?? values.get(labelKey(row.label.replace('_pl', '')))
    if (raw === undefined) {
      notes.push(`Not in the file, default used: ${row.label}`)
    } else {
      const reason = row.apply(inputs, raw)
      if (reason) notes.push(`${reason}, default used: ${row.label}`)
    }
  }
  return { inputs, notes }
}
