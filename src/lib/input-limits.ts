/**
 * Allowed range of each input, in model units (TowerInputs). The on-screen
 * fields and the CSV load both use this table, so a loaded file cannot hold a
 * value that cannot be set on screen.
 */
export interface Limit {
  min: number
  max: number
}

export const INPUT_LIMITS = {
  plumeTemperature: { min: 5, max: 80 }, // °C
  plumeRh: { min: 5, max: 100 }, // %
  pressure: { min: 80_000, max: 105_000 }, // Pa (the field shows kPa)
  flowArea: { min: 5, max: 250 }, // m²
  plumeVelocity: { min: 0.1, max: 100 }, // m/s
  circulatingWaterFlow: { min: 1, max: 2000 }, // kg/s
  inletDriftRate: { min: 0, max: 5 }, // %
  dropletMean: { min: 2, max: 300 }, // µm
  dropletSigma: { min: 0.05, max: 1.5 },
  dropletDMax: { min: 10, max: 1000 }, // µm
  customPressureDrop: { min: 0, max: 300 }, // Pa
  customEfficiency: { min: 0, max: 100 }, // %
  coolingBelowDewPoint: { min: 0, max: 25 }, // °C
  cyclesOfConcentration: { min: 2, max: 15 },
} satisfies Record<string, Limit>

export function clampToLimit(value: number, { min, max }: Limit): number {
  return Math.min(max, Math.max(min, value))
}
