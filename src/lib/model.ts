/**
 * Direct plume water-recovery model.
 *
 * The user prescribes the exhaust plume leaving the cooling-tower fill instead
 * of asking this app to predict it from a simplified water-side model. Liquid
 * droplets and water vapour are then evaluated separately:
 *
 *   plume state → drift-eliminator reduction → fan air requirement
 *   → vapour condensation
 *
 * User-selected full-face area and plume velocity determine volumetric
 * flow. Dry-air mass flow is then derived so
 * total water (kg/s), air power, and cooling duty share one flow basis.
 */

import {
  density,
  dewPoint,
  enthalpy,
  hSat,
  humidityRatio,
  omegaSat,
  pSat,
  vapourPressure,
} from './psychrometrics.ts'
import {
  collectionEfficiency,
  customPressureDrop,
  evaluateRuizEliminator,
  stokesNumber,
  type EliminatorSpec,
  type SelectionId,
  type CustomPerformance,
  DEFAULT_CUSTOM_PERFORMANCE,
  customEfficiency,
  airDynamicViscosity,
  resolveSpec,
  type RuizEliminatorResult,
  WATER_DENSITY,
} from './eliminators.ts'
import {
  RUIZ_2013_RUN1_FIT,
  efficiencySplit,
  paramsFromMeanSigma,
  type DropletDistributionParams,
  type EfficiencySplit,
} from './droplet-distribution.ts'

export function distributionParams(
  inputs: Pick<TowerInputs, 'dropletMean' | 'dropletSigma' | 'dropletDMax'>,
): DropletDistributionParams {
  return paramsFromMeanSigma(
    inputs.dropletMean,
    inputs.dropletSigma,
    inputs.dropletDMax,
  )
}

export interface SolveIssue {
  code:
    | 'ruiz-pressure-extrapolation'
    | 'ruiz-collection-extrapolation'
    | 'recovery-temperature-limited'
    | 'no-condensation-depth'
    | 'flow-input-invalid'
    | 'cycles-invalid'
  severity: 'warning'
  title: string
  message: string
}

export interface TowerInputs {
  // Exhaust plume leaving the fill
  plumeTemperature: number // °C
  plumeRh: number // %
  pressure: number // Pa
  flowArea: number // m², selected full-face plume / eliminator area
  plumeVelocity: number // m/s selected bulk plume / eliminator face velocity

  // Liquid droplets / drift eliminator
  eliminatorId: SelectionId
  customPerformance: CustomPerformance
  circulatingWaterFlow: number // kg/s water through the fill
  inletDriftRate: number // % of circulating water carried as droplets into the eliminator
  dropletMean: number // mass-weighted mean diameter E = exp(μ + σ²/2), µm
  dropletSigma: number // σ, standard deviation of ln d (log-normal)
  dropletDMax: number // upper limit: no inlet droplets larger, µm

  // Vapour recovery
  coolingBelowDewPoint: number // °C temperature difference below plume dew point
  cyclesOfConcentration: number // dimensionless
}

export interface PlumeState {
  t: number // °C
  rh: number // %
  pSat: number // Pa, saturation vapour pressure at t
  pv: number // Pa, vapour partial pressure
  omega: number // kg water / kg dry air
  h: number // kJ / kg dry air
  rho: number // kg moist air / m³
  dewPoint: number // °C; NaN when the air holds no vapour
  vDot: number // m³/s moist air
  flowArea: number // m² selected full-face flow area
  velocity: number // m/s derived face velocity
  airMassFlow: number // kg/s dry air derived from the moist-air flow
}

export interface TowerResults {
  inputs: TowerInputs
  valid: boolean
  issues: SolveIssue[]
  plume: PlumeState
  eliminator: RuizEliminatorResult
  droplets: {
    pressureDrop: number // Pa
    /**
     * Ideal air power attributable to this eliminator alone. This is not
     * electrical motor power and does not represent the rest of the tower.
     */
    fanAirPower: number // kW
    equivalentArea: number // m², same flow area as the prescribed plume
    massEscaping: number // ∫(1 − ε) dF, inlet mass fraction that escapes
    massCaptured: number // ∫ε dF
    split: EfficiencySplit // cumulative inlet and escaping mass by diameter
    efficiency: (dUm: number) => number // ε(d) used for the selected eliminator
    driftInlet: number // kg/s liquid drift entering the eliminator
    driftEscaping: number // kg/s
    driftCaptured: number // kg/s
    /**
     * Superficial velocity j = Q / A: one phase's volume flow over the whole
     * flow area A, at the eliminator inlet and outlet. m/s.
     */
    superficial: {
      airIn: number
      airOut: number
      waterIn: number
      waterOut: number
    }
    /**
     * Flow quality x = ṁ_G / (ṁ_G + ṁ_L): moist-air mass flow over total mass
     * flow, at the eliminator inlet and outlet. Liquid is drift water only.
     */
    quality: { in: number; out: number }
  }
  recovery: {
    t: number // °C recovery outlet / coil target
    omega: number // kg/kg at saturated recovery outlet
    h: number // kJ/kg dry air at recovery outlet
    dOmega: number // kg water / kg dry air condensed
    dH: number // kJ / kg dry air removed
    e: number // kJ / kg water theoretically condensed
    mDotCond: number // kg/s theoretical condensate
    qDuty: number // kW approximate air-side cooling duty
    feasible: boolean
  }
  waterBalance: {
    blowdownToEvaporationRatio: number // B/E = 1 / (CoC - 1)
  }
}

export function dryAirMassFlowFromVelocity(
  rho: number,
  flowArea: number,
  velocity: number,
  omega: number,
): number {
  return (rho * flowArea * velocity) / (1 + omega)
}

export function velocityFromDryAirMassFlow(
  dryAirMassFlow: number,
  rho: number,
  flowArea: number,
  omega: number,
): number {
  return (dryAirMassFlow * (1 + omega)) / (rho * flowArea)
}

/**
 * Moist-air state of the plume. It depends only on plume temperature, RH and
 * pressure, so it is the same for every eliminator.
 */
export function plumeAirState(
  inputs: Pick<TowerInputs, 'plumeTemperature' | 'plumeRh' | 'pressure'>,
): Pick<PlumeState, 'omega' | 'h' | 'rho' | 'dewPoint'> {
  const omega = humidityRatio(
    inputs.plumeTemperature,
    inputs.plumeRh,
    inputs.pressure,
  )
  return {
    omega,
    h: enthalpy(inputs.plumeTemperature, omega),
    rho: density(inputs.plumeTemperature, omega, inputs.pressure),
    dewPoint: dewPoint(omega, inputs.pressure),
  }
}

/** `air` must be the plume state of these inputs; pass it to reuse it. */
export function solveTower(
  inputs: TowerInputs,
  air = plumeAirState(inputs),
): TowerResults {
  const { omega: omegaPl, h: hPl, rho: rhoPl, dewPoint: tDew } = air
  const flowAreaValid = Number.isFinite(inputs.flowArea) && inputs.flowArea > 0
  const velocityValid =
    Number.isFinite(inputs.plumeVelocity) && inputs.plumeVelocity > 0
  // An invalid input is NaN here, so every result that depends on it is NaN
  // and shows as "invalid". Results that do not depend on it keep their value.
  const faceVelocity = velocityValid ? inputs.plumeVelocity : Number.NaN
  const area = flowAreaValid ? inputs.flowArea : Number.NaN
  const vDot = area * faceVelocity
  const airMassFlow = dryAirMassFlowFromVelocity(rhoPl, area, faceVelocity, omegaPl)

  const distribution = distributionParams(inputs)
  // Pressure loss depends only on Reynolds; the representative droplet size
  // (inlet mass median) only sets the reported Stokes number.
  const eliminatorSpec: EliminatorSpec = resolveSpec(inputs.eliminatorId)
  const isCustom = inputs.eliminatorId === 'custom'
  const custom = inputs.customPerformance
  const customDp = customPressureDrop(custom)
  const dynamicViscosity = airDynamicViscosity(inputs.plumeTemperature)
  const eliminator: RuizEliminatorResult = isCustom
    ? {
        spec: eliminatorSpec,
        velocity: faceVelocity,
        dynamicViscosity,
        reynolds: Number.NaN,
        stokes: Number.NaN,
        // Equivalent loss coefficient of the chosen Δp at this velocity
        pressureCoefficient:
          customDp / (0.5 * rhoPl * faceVelocity ** 2),
        collectionEfficiency: customEfficiency(distribution.dMedUm, custom),
        pressureRangeIssues: [],
        collectionRangeIssues: [],
        pressureSupported: true,
        collectionSupported: true,
      }
    : evaluateRuizEliminator(
        eliminatorSpec,
        rhoPl,
        faceVelocity,
        inputs.plumeTemperature,
        distribution.dMedUm,
      )
  // Without a velocity there is no Re or St to check against the Ruiz range.
  if (!velocityValid) {
    const known = (issue: string) => !issue.includes('NaN')
    eliminator.pressureRangeIssues = eliminator.pressureRangeIssues.filter(known)
    eliminator.collectionRangeIssues = eliminator.collectionRangeIssues.filter(known)
    eliminator.pressureSupported = eliminator.pressureRangeIssues.length === 0
    eliminator.collectionSupported = eliminator.collectionRangeIssues.length === 0
  }
  // Grade efficiency: every size is partly captured, by ε(d).
  const efficiency = (d: number) =>
    isCustom
      ? customEfficiency(d, custom)
      : collectionEfficiency(
          eliminatorSpec,
          stokesNumber(eliminatorSpec, faceVelocity, dynamicViscosity, d),
        )
  const split = efficiencySplit(distribution, efficiency)
  const massEscaping = split.escaping
  const massCaptured = 1 - massEscaping
  // Liquid drift mass balance (kept separate from vapour recovery):
  // ṁ_drift,in = ṁ_circ · drift rate / 100
  const driftInlet =
    Math.max(0, inputs.circulatingWaterFlow) *
    (Math.max(0, inputs.inletDriftRate) / 100)
  // Superficial velocities j = Q / A. The air state and A do not change across
  // the eliminator in this model, so j_g is the same at inlet and outlet.
  const superficialAir = vDot / area
  const superficialWater = (massFlow: number) => massFlow / (WATER_DENSITY * area)
  // Flow quality x = ṁ_G / (ṁ_G + ṁ_L). The gas is moist air (vapour included).
  // An invalid velocity or area makes ṁ_G, and so x, NaN.
  const gasMassFlow = rhoPl * vDot
  const quality = (liquid: number) => gasMassFlow / (gasMassFlow + liquid)
  const collectionRangeIssues = eliminator.collectionRangeIssues
  // A custom Δp is set directly, so it does not depend on the velocity.
  const pressureDrop = isCustom
    ? customDp
    : eliminator.pressureCoefficient * 0.5 * rhoPl * faceVelocity ** 2
  const equivalentArea = inputs.flowArea
  // Ideal air power P_air = V̇·Δp. Pressure is not fed back into the
  // psychrometrics because the eliminator loss is tiny relative to atmospheric
  // pressure. Electrical or shaft power would require a fan efficiency.
  const fanAirPower = (vDot * pressureDrop) / 1000

  // Recovery temperature is expressed relative to dew point so the control
  // answers the useful question directly: how far into the condensing region
  // does the recovery device cool the plume?
  // Air with no vapour (RH = 0) has no dew point: nothing can condense, so the
  // outlet is held at the plume temperature and Δω = Δh = 0.
  const hasDewPoint = Number.isFinite(tDew)
  const requestedTRec = hasDewPoint
    ? tDew - inputs.coolingBelowDewPoint
    : inputs.plumeTemperature
  const tRec = Math.max(0, requestedTRec)
  const omegaRec = omegaSat(tRec, inputs.pressure)
  const hRec = hSat(tRec, inputs.pressure)
  const dOmega =
    hasDewPoint && inputs.coolingBelowDewPoint > 0
      ? Math.max(0, omegaPl - omegaRec)
      : 0
  const dH = hasDewPoint ? Math.max(0, hPl - hRec) : 0
  const feasible = inputs.coolingBelowDewPoint > 0 && dOmega > 1e-9
  const e = feasible ? dH / dOmega : 0
  const mDotCond = airMassFlow * dOmega
  const qDuty = airMassFlow * dH
  const cyclesValid =
    Number.isFinite(inputs.cyclesOfConcentration) &&
    inputs.cyclesOfConcentration > 1
  const blowdownToEvaporationRatio = cyclesValid
    ? 1 / (inputs.cyclesOfConcentration - 1)
    : Number.NaN

  const issues: SolveIssue[] = []
  if (!flowAreaValid) {
    issues.push({
      code: 'flow-input-invalid',
      severity: 'warning',
      title: 'Flow area is invalid',
      message: 'The full-face flow area must be a positive finite value.',
    })
  }
  if (!velocityValid) {
    issues.push({
      code: 'flow-input-invalid',
      severity: 'warning',
      title: 'Plume velocity is invalid',
      message: 'The selected plume velocity must be a positive finite value.',
    })
  }
  if (!cyclesValid) {
    issues.push({
      code: 'cycles-invalid',
      severity: 'warning',
      title: 'Cycles of concentration are invalid',
      message: 'Cycles of concentration must be greater than 1.',
    })
  }
  if (!eliminator.pressureSupported) {
    issues.push({
      code: 'ruiz-pressure-extrapolation',
      severity: 'warning',
      title: 'Eliminator pressure result is extrapolated',
      message: `${eliminator.pressureRangeIssues.join(
        '; ',
      )}. Pressure loss remains visible but is outside the paper-supported range.`,
    })
  }
  if (collectionRangeIssues.length > 0) {
    issues.push({
      code: 'ruiz-collection-extrapolation',
      severity: 'warning',
      title: 'Droplet prediction is extrapolated',
      message: `${collectionRangeIssues.join(
        '; ',
      )}. The result remains visible but is outside the paper-supported range.`,
    })
  }
  if (requestedTRec < 0) {
    issues.push({
      code: 'recovery-temperature-limited',
      severity: 'warning',
      title: 'Recovery outlet limited to 0 °C',
      message:
        'The requested cooling would go below the liquid-water range used by this model. The recovery calculation is therefore held at 0 °C.',
    })
  }
  if (!feasible) {
    issues.push({
      code: 'no-condensation-depth',
      severity: 'warning',
      title: 'The plume is only cooled to its dew point',
      message:
        'Increase cooling below dew point to condense water. Reaching the dew point starts condensation but does not yet produce a finite condensate flow.',
    })
  }

  return {
    inputs,
    valid: flowAreaValid && velocityValid && cyclesValid,
    issues,
    plume: {
      t: inputs.plumeTemperature,
      rh: inputs.plumeRh,
      pSat: pSat(inputs.plumeTemperature),
      pv: vapourPressure(omegaPl, inputs.pressure),
      omega: omegaPl,
      h: hPl,
      rho: rhoPl,
      dewPoint: tDew,
      vDot,
      flowArea: inputs.flowArea,
      velocity: faceVelocity,
      airMassFlow,
    },
    eliminator,
    droplets: {
      pressureDrop,
      fanAirPower,
      equivalentArea,
      massEscaping,
      massCaptured,
      split,
      efficiency,
      driftInlet,
      driftEscaping: driftInlet * massEscaping,
      driftCaptured: driftInlet * massCaptured,
      superficial: {
        airIn: superficialAir,
        airOut: superficialAir,
        waterIn: superficialWater(driftInlet),
        waterOut: superficialWater(driftInlet * massEscaping),
      },
      quality: {
        in: quality(driftInlet),
        out: quality(driftInlet * massEscaping),
      },
    },
    recovery: {
      t: tRec,
      omega: omegaRec,
      h: hRec,
      dOmega,
      dH,
      e,
      mDotCond,
      qDuty,
      feasible,
    },
    waterBalance: {
      blowdownToEvaporationRatio,
    },
  }
}

export interface EliminatorComparisonRow {
  id: SelectionId
  type: EliminatorSpec['type']
  pressureCoefficient: number
  pressureDrop: number // Pa
  fanAirPower: number // kW
  massEscaping: number // fraction of inlet drift mass
  driftEscaping: number // kg/s
  driftCaptured: number // kg/s
}

/**
 * The model run once per eliminator, with only the eliminator changed. The
 * plume state is calculated once and used for all of them.
 */
export function compareEliminators(
  inputs: TowerInputs,
  ids: readonly SelectionId[],
): EliminatorComparisonRow[] {
  const air = plumeAirState(inputs)
  return ids.map((id) => {
    const r = solveTower({ ...inputs, eliminatorId: id }, air)
    return {
      id,
      type: r.eliminator.spec.type,
      pressureCoefficient: r.eliminator.pressureCoefficient,
      pressureDrop: r.droplets.pressureDrop,
      fanAirPower: r.droplets.fanAirPower,
      massEscaping: r.droplets.massEscaping,
      driftEscaping: r.droplets.driftEscaping,
      driftCaptured: r.droplets.driftCaptured,
    }
  })
}

export const DEFAULT_INPUTS: TowerInputs = {
  plumeTemperature: 40,
  plumeRh: 95,
  pressure: 101_300,
  flowArea: 46.55,
  plumeVelocity: 3,

  eliminatorId: 'A',
  customPerformance: DEFAULT_CUSTOM_PERFORMANCE,
  circulatingWaterFlow: 150, // placeholder, roughly L/G ≈ 1 with the default airflow
  inletDriftRate: 0.2, // placeholder assumption: drift entering the eliminator
  // One log-normal fitted to Ruiz et al. (2013) Fig. 9(a), run 1, measured
  // at the tower exit: d_med 35 µm, σ = 0.555, so E = d_med·e^(σ²/2) = 40.8 µm
  dropletMean: 40.8,
  dropletSigma: 0.555,
  dropletDMax: RUIZ_2013_RUN1_FIT.dMaxUm,

  coolingBelowDewPoint: 10,
  cyclesOfConcentration: 6,
}
