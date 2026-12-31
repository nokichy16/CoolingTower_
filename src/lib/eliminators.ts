/**
 * Ruiz et al. (2019) drift-eliminator correlations.
 *
 * Pressure drop:
 *   Kp = f(Re, geometry)
 *   Δp = Kp · ½ρv²
 *
 * Collection efficiency is evaluated by droplet diameter; the model integrates
 * (1 − ε(d)) over the inlet droplet distribution.
 */

export type EliminatorId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
/** A tested Ruiz eliminator, or a custom geometry using the same correlations. */
export type SelectionId = EliminatorId | 'custom'
export type EliminatorType = 'vane' | 'honeycomb' | 'wire-mesh' | 'custom'

export interface EliminatorSpec {
  id: SelectionId
  type: EliminatorType
  characteristicLength: number // b for vanes, hydraulic diameter otherwise (m)
  height: number // L (m)
  theta: number // cumulative change in direction (rad)
  measuredPressureCoefficient: number
}

/** Liquid water density used by the model, kg/m³. */
export const WATER_DENSITY = 997

export const RUIZ_LIMITS = {
  reynoldsMin: 2_000,
  reynoldsMax: 15_000,
  velocityMin: 0.443,
  velocityMax: 4.36,
  stokesMin: 0.2,
  stokesMax: 2,
  dropletDiameterMin: 25, // µm; measurement-method floor
  pitchRatioMin: 1 / 6,
  pitchRatioMax: 1 / 3,
  thetaMin: Math.PI / 4,
  thetaMax: (3 * Math.PI) / 4,
} as const

export const ELIMINATORS: Record<EliminatorId, EliminatorSpec> = {
  A: {
    id: 'A',
    type: 'vane',
    characteristicLength: 0.05,
    height: 0.15,
    theta: 0.3017 * Math.PI,
    measuredPressureCoefficient: 5.81,
  },
  B: {
    id: 'B',
    type: 'vane',
    characteristicLength: 0.032,
    height: 0.15,
    theta: 0.4967 * Math.PI,
    measuredPressureCoefficient: 7.2,
  },
  C: {
    id: 'C',
    type: 'vane',
    characteristicLength: 0.025,
    height: 0.15,
    theta: 0.2016 * Math.PI,
    measuredPressureCoefficient: 9.74,
  },
  D: {
    id: 'D',
    type: 'honeycomb',
    characteristicLength: 0.015,
    height: 0.165,
    theta: Math.PI,
    measuredPressureCoefficient: 4.94,
  },
  E: {
    id: 'E',
    type: 'wire-mesh',
    characteristicLength: 0.03479,
    height: 0.165,
    theta: Math.PI / 4,
    measuredPressureCoefficient: 8.77,
  },
  F: {
    id: 'F',
    type: 'wire-mesh',
    characteristicLength: 0.03479,
    height: 0.165,
    theta: (3 * Math.PI) / 4,
    measuredPressureCoefficient: 5.05,
  },
}

/**
 * Custom performance: no geometry and no correlation. The user sets the
 * pressure drop directly and the collection efficiency per droplet size.
 * ε is interpolated linearly in ln d between the set sizes and held constant
 * outside them. Neither value changes with velocity.
 */
export const CUSTOM_SIZES_UM = [5, 10, 20, 30, 50, 75, 100, 150, 200, 300] as const

export interface CustomPerformance {
  pressureDropPa: number
  efficiencyPct: number[] // one value per CUSTOM_SIZES_UM entry, 0–100
}

export const DEFAULT_CUSTOM_PERFORMANCE: CustomPerformance = {
  pressureDropPa: 30,
  efficiencyPct: [5, 15, 40, 60, 85, 95, 99, 100, 100, 100],
}

const CUSTOM_LN_SIZES = CUSTOM_SIZES_UM.map((d) => Math.log(d))

export function customEfficiency(dUm: number, c: CustomPerformance): number {
  const xs = CUSTOM_SIZES_UM
  const last = xs.length - 1
  const y = (i: number) => Math.min(100, Math.max(0, c.efficiencyPct[i])) / 100
  if (!(dUm > 0) || dUm <= xs[0]) return y(0)
  if (dUm >= xs[last]) return y(last)
  let i = 1
  while (xs[i] < dUm) i += 1
  const t =
    (Math.log(dUm) - CUSTOM_LN_SIZES[i - 1]) /
    (CUSTOM_LN_SIZES[i] - CUSTOM_LN_SIZES[i - 1])
  return y(i - 1) + t * (y(i) - y(i - 1))
}

/** Custom Δp as used by the model: never negative. */
export function customPressureDrop(c: CustomPerformance): number {
  return Number.isFinite(c.pressureDropPa) ? Math.max(0, c.pressureDropPa) : 0
}

export const CUSTOM_SPEC: EliminatorSpec = {
  id: 'custom',
  type: 'custom',
  characteristicLength: Number.NaN,
  height: Number.NaN,
  theta: Number.NaN,
  measuredPressureCoefficient: Number.NaN,
}

export function resolveSpec(id: SelectionId | EliminatorSpec): EliminatorSpec {
  if (typeof id !== 'string') return id
  return id === 'custom' ? CUSTOM_SPEC : ELIMINATORS[id]
}

export interface RuizEliminatorResult {
  spec: EliminatorSpec
  velocity: number
  dynamicViscosity: number
  reynolds: number
  stokes: number
  pressureCoefficient: number
  collectionEfficiency: number
  pressureRangeIssues: string[]
  collectionRangeIssues: string[]
  pressureSupported: boolean
  collectionSupported: boolean
}

/** Dynamic viscosity of air from Sutherland's law, kg/(m·s). */
export function airDynamicViscosity(tC: number): number {
  const tK = tC + 273.15
  return (1.458e-6 * tK ** 1.5) / (tK + 110.4)
}

function pressureCoefficient(spec: EliminatorSpec, reynolds: number): number {
  if (spec.type === 'vane') {
    const pitchRatio = spec.characteristicLength / spec.height
    return 2.51 * reynolds ** -0.0106 * pitchRatio ** -0.798
  }
  if (spec.type === 'honeycomb') {
    return 6.67 * reynolds ** -0.0347
  }
  return 6 * reynolds ** 0.0308 * spec.theta ** -0.487
}

/**
 * Single-size collection efficiency fitted to Figure 8 / Table 4.
 *
 * The published typesetting around β is sign-ambiguous. These signed forms are
 * the monotonic curves consistent with the plotted fits and Table 4:
 * - vane/honeycomb: Eq. 10 with negative β;
 * - wire mesh: exponential in St using the signed negative β coefficient.
 */
export function collectionEfficiency(
  spec: EliminatorSpec,
  stokes: number,
): number {
  if (spec.type === 'wire-mesh') {
    // Fitted separately for θ = 45° (E) and 135° (F); no interpolation.
    const small = spec.theta <= Math.PI / 2
    const alpha = small ? 0.113 : 0.718
    const beta = small ? -3.96 : -6.02
    return 1 - alpha * Math.exp(beta * stokes)
  }

  const pitchRatio = spec.characteristicLength / spec.height
  const alpha =
    spec.type === 'vane' ? 2.66 * pitchRatio - 0.284 : 0.112
  const beta =
    spec.type === 'vane' ? -(2.52 - 0.702 * pitchRatio) : -3.08
  const exponent = -(stokes ** 2) * (1 - Math.exp(beta / stokes))
  return 1 - alpha * Math.exp(exponent)
}

/**
 * Ruiz loss coefficient Kp at one velocity, without the range checks.
 * Use this for sweeps; `evaluateRuizEliminator` gives the full result.
 */
export function ruizPressureCoefficient(
  spec: EliminatorSpec,
  rhoAir: number,
  velocity: number,
  dynamicViscosity: number,
): number {
  return pressureCoefficient(
    spec,
    (rhoAir * velocity * spec.characteristicLength) / dynamicViscosity,
  )
}

function outside(value: number, min: number, max: number): boolean {
  return !Number.isFinite(value) || value < min || value > max
}

export function stokesNumber(
  spec: EliminatorSpec,
  velocity: number,
  dynamicViscosity: number,
  dropletDiameterUm: number,
): number {
  const dropletDiameter = dropletDiameterUm * 1e-6
  return (
    (WATER_DENSITY * velocity * dropletDiameter ** 2) /
    (18 * dynamicViscosity * spec.characteristicLength)
  )
}

export function collectionEfficiencyAtDiameter(
  id: SelectionId | EliminatorSpec,
  velocity: number,
  tAir: number,
  dropletDiameterUm: number,
): number {
  const spec = resolveSpec(id)
  const dynamicViscosity = airDynamicViscosity(tAir)
  const stokes = stokesNumber(
    spec,
    velocity,
    dynamicViscosity,
    dropletDiameterUm,
  )
  return collectionEfficiency(spec, stokes)
}

export function evaluateRuizEliminator(
  id: SelectionId | EliminatorSpec,
  rhoAir: number,
  velocity: number,
  tAir: number,
  dropletDiameterUm: number,
): RuizEliminatorResult {
  const spec = resolveSpec(id)
  const dynamicViscosity = airDynamicViscosity(tAir)
  const reynolds =
    (rhoAir * velocity * spec.characteristicLength) / dynamicViscosity
  const stokes = stokesNumber(
    spec,
    velocity,
    dynamicViscosity,
    dropletDiameterUm,
  )
  const kp = pressureCoefficient(spec, reynolds)
  const efficiency = collectionEfficiency(spec, stokes)

  const pressureRangeIssues: string[] = []
  const collectionRangeIssues: string[] = []

  if (
    outside(
      reynolds,
      RUIZ_LIMITS.reynoldsMin,
      RUIZ_LIMITS.reynoldsMax,
    )
  ) {
    pressureRangeIssues.push(
      `Re ${reynolds.toFixed(0)} is outside 2,000–15,000`,
    )
  }
  if (
    outside(
      velocity,
      RUIZ_LIMITS.velocityMin,
      RUIZ_LIMITS.velocityMax,
    )
  ) {
    pressureRangeIssues.push(
      `face velocity ${velocity.toFixed(2)} m/s is outside 0.443–4.36 m/s`,
    )
  }
  if (outside(stokes, RUIZ_LIMITS.stokesMin, RUIZ_LIMITS.stokesMax)) {
    collectionRangeIssues.push(
      `St ${stokes.toFixed(2)} is outside 0.2–2`,
    )
  }
  if (dropletDiameterUm < RUIZ_LIMITS.dropletDiameterMin) {
    collectionRangeIssues.push(
      `droplet diameter ${dropletDiameterUm.toFixed(0)} µm is below the 25 µm measurement floor`,
    )
  }

  if (spec.type === 'vane') {
    const pitchRatio = spec.characteristicLength / spec.height
    if (
      outside(
        pitchRatio,
        RUIZ_LIMITS.pitchRatioMin - 1e-9,
        RUIZ_LIMITS.pitchRatioMax + 1e-9,
      )
    ) {
      const issue = `b/L ${pitchRatio.toFixed(3)} is outside 1/6–1/3`
      pressureRangeIssues.push(issue)
      collectionRangeIssues.push(issue)
    }
  }
  if (
    spec.type === 'wire-mesh' &&
    outside(spec.theta, RUIZ_LIMITS.thetaMin, RUIZ_LIMITS.thetaMax)
  ) {
    pressureRangeIssues.push(
      `θ ${(spec.theta / Math.PI).toFixed(3)}π is outside π/4–3π/4`,
    )
  }

  return {
    spec,
    velocity,
    dynamicViscosity,
    reynolds,
    stokes,
    pressureCoefficient: kp,
    collectionEfficiency: efficiency,
    pressureRangeIssues,
    collectionRangeIssues,
    pressureSupported: pressureRangeIssues.length === 0,
    collectionSupported: collectionRangeIssues.length === 0,
  }
}

/** All selectable eliminators: the six tested designs plus the custom one. */
export const SELECTIONS: SelectionId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'custom']

export function selectionName(id: SelectionId): string {
  return id === 'custom' ? 'Custom' : id
}

export function describeSpec(spec: EliminatorSpec): string {
  const mm = (m: number) => `${Number((m * 1000).toFixed(2))} mm`
  if (spec.type === 'custom') return 'Δp and ε set directly'
  if (spec.type === 'vane') {
    return `${mm(spec.characteristicLength)} gap · ${mm(spec.height)} height · b/h ${(spec.characteristicLength / spec.height).toFixed(3)}`
  }
  if (spec.type === 'honeycomb') return `${mm(spec.characteristicLength)} hydraulic diameter`
  return `${mm(spec.characteristicLength)} characteristic length · ${Math.round((spec.theta * 180) / Math.PI)}° turn`
}
