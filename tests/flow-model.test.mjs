import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DEFAULT_INPUTS,
  solveTower,
  velocityFromDryAirMassFlow,
} from '../src/lib/model.ts'

const closeTo = (actual, expected, relativeTolerance = 1e-8) => {
  const scale = Math.max(1, Math.abs(expected))
  assert.ok(
    Math.abs(actual - expected) <= relativeTolerance * scale,
    `${actual} was not within ${relativeTolerance} relative tolerance of ${expected}`,
  )
}

test('selected velocity drives the Ruiz pressure loss for all six eliminators', () => {
  for (const eliminatorId of ['A', 'B', 'C', 'D', 'E', 'F']) {
    const result = solveTower({ ...DEFAULT_INPUTS, eliminatorId })
    const expectedPressure =
      result.eliminator.pressureCoefficient *
      0.5 *
      result.plume.rho *
      result.inputs.plumeVelocity ** 2

    assert.equal(result.valid, true)
    closeTo(result.eliminator.velocity, result.inputs.plumeVelocity)
    closeTo(result.droplets.pressureDrop, expectedPressure)
  }
})

test('adjustable-area plume flow conserves moist and dry-air mass', () => {
  const result = solveTower(DEFAULT_INPUTS)

  closeTo(
    result.plume.vDot,
    result.inputs.flowArea * result.inputs.plumeVelocity,
  )
  closeTo(
    result.plume.airMassFlow,
    (result.plume.rho * result.plume.vDot) / (1 + result.plume.omega),
  )
})

test('editable dry-air mass flow maps to velocity on the same fixed-area basis', () => {
  const base = solveTower(DEFAULT_INPUTS)
  const targetDryAirMassFlow = 200
  const linkedVelocity = velocityFromDryAirMassFlow(
    targetDryAirMassFlow,
    base.plume.rho,
    DEFAULT_INPUTS.flowArea,
    base.plume.omega,
  )
  const result = solveTower({
    ...DEFAULT_INPUTS,
    plumeVelocity: linkedVelocity,
  })

  closeTo(result.plume.airMassFlow, targetDryAirMassFlow)
  closeTo(result.plume.flowArea, DEFAULT_INPUTS.flowArea)
  closeTo(result.plume.velocity, linkedVelocity)
})

test('eliminator and fan outputs use the same velocity and flow basis', () => {
  const result = solveTower(DEFAULT_INPUTS)

  closeTo(result.plume.velocity, result.inputs.plumeVelocity)
  closeTo(result.droplets.equivalentArea, result.inputs.flowArea)
  closeTo(
    result.droplets.fanAirPower,
    (result.plume.vDot * result.droplets.pressureDrop) / 1000,
  )
})

test('recovery scales with dry-air flow derived from adjustable area', () => {
  const base = solveTower(DEFAULT_INPUTS)
  const doubled = solveTower({
    ...DEFAULT_INPUTS,
    flowArea: DEFAULT_INPUTS.flowArea * 2,
  })

  closeTo(doubled.plume.velocity, base.plume.velocity)
  closeTo(doubled.plume.airMassFlow, base.plume.airMassFlow * 2)
  closeTo(doubled.recovery.mDotCond, base.recovery.mDotCond * 2)
  closeTo(doubled.recovery.qDuty, base.recovery.qDuty * 2)
})

test('higher selected velocity increases pressure, power, and total recovery', () => {
  const low = solveTower({ ...DEFAULT_INPUTS, plumeVelocity: 1.5 })
  const high = solveTower({ ...DEFAULT_INPUTS, plumeVelocity: 3 })

  assert.ok(high.droplets.pressureDrop > low.droplets.pressureDrop)
  assert.ok(high.droplets.fanAirPower > low.droplets.fanAirPower)
  closeTo(high.recovery.mDotCond, low.recovery.mDotCond * 2)
})

test('cycles of concentration sets the blowdown-to-evaporation ratio', () => {
  const result = solveTower({ ...DEFAULT_INPUTS, cyclesOfConcentration: 6 })

  closeTo(result.waterBalance.blowdownToEvaporationRatio, 1 / 5)
})

test('escaping and captured fractions close the mass balance', () => {
  const result = solveTower({ ...DEFAULT_INPUTS, eliminatorId: 'A' })
  closeTo(result.droplets.massEscaping + result.droplets.massCaptured, 1)
})

test('drift mass flows follow circulating water, drift rate and capture', () => {
  const result = solveTower({
    ...DEFAULT_INPUTS,
    eliminatorId: 'A',
    circulatingWaterFlow: 100,
    inletDriftRate: 0.5,
  })
  closeTo(result.droplets.driftInlet, 0.5)
  closeTo(
    result.droplets.driftEscaping + result.droplets.driftCaptured,
    result.droplets.driftInlet,
  )
  closeTo(result.droplets.driftEscaping, 0.5 * result.droplets.massEscaping)
})

test('every eliminator reports drift from the full ε(d) curve', () => {
  const result = solveTower({ ...DEFAULT_INPUTS, eliminatorId: 'B' })

  assert.ok(result.droplets.massEscaping > 0 && result.droplets.massEscaping < 1)
  closeTo(result.droplets.massEscaping + result.droplets.massCaptured, 1)
})

test('escaping fraction equals the integral of (1 − ε) over the inlet distribution', () => {
  const result = solveTower({ ...DEFAULT_INPUTS, eliminatorId: 'A' })
  const { split, massEscaping } = result.droplets
  closeTo(split.escapingCumulative.at(-1), split.escaping)
  closeTo(split.inletCumulative.at(-1), 1)
  assert.ok(massEscaping > 0.3 && massEscaping < 0.7)
})

test('invalid area, velocity, or cycles are reported without negative airflow', () => {
  for (const { inputs, zeroFlow } of [
    { inputs: { ...DEFAULT_INPUTS, flowArea: -1 }, zeroFlow: true },
    { inputs: { ...DEFAULT_INPUTS, plumeVelocity: 0 }, zeroFlow: true },
    {
      inputs: { ...DEFAULT_INPUTS, cyclesOfConcentration: 1 },
      zeroFlow: false,
    },
  ]) {
    const result = solveTower(inputs)
    assert.equal(result.valid, false)
    if (zeroFlow) assert.ok(Number.isNaN(result.plume.vDot))
    else assert.ok(Number.isNaN(result.waterBalance.blowdownToEvaporationRatio))
    assert.ok(
      result.issues.some(
        (issue) =>
          issue.code === 'flow-input-invalid' || issue.code === 'cycles-invalid',
      ),
    )
  }
})

test('custom performance: set Δp and ε are used directly', () => {
  const base = { ...DEFAULT_INPUTS, eliminatorId: 'custom' }
  const none = solveTower({ ...base, customPerformance: { pressureDropPa: 40, efficiencyPct: Array(10).fill(0) } })
  closeTo(none.droplets.massEscaping, 1)
  closeTo(none.droplets.pressureDrop, 40)
  closeTo(none.droplets.fanAirPower, (none.plume.vDot * 40) / 1000)
  const all = solveTower({ ...base, customPerformance: { pressureDropPa: 40, efficiencyPct: Array(10).fill(100) } })
  assert.ok(all.droplets.massEscaping < 1e-12)
  const half = solveTower({ ...base, customPerformance: { pressureDropPa: 40, efficiencyPct: Array(10).fill(50) } })
  closeTo(half.droplets.massEscaping, 0.5, 1e-9)
})

test('tested vanes A-C are inside the Ruiz b/h range (no rounding warning)', () => {
  for (const id of ['A', 'B', 'C']) {
    const r = solveTower({ ...DEFAULT_INPUTS, eliminatorId: id })
    assert.ok(!r.eliminator.pressureRangeIssues.some((t) => t.includes('b/L')))
  }
})

test('dry air (RH 0) has no dew point and gives zero recovery, not NaN', () => {
  const r = solveTower({ ...DEFAULT_INPUTS, plumeRh: 0 })
  assert.ok(Number.isNaN(r.plume.dewPoint))
  for (const key of ['t', 'omega', 'h', 'dOmega', 'dH', 'e', 'mDotCond', 'qDuty']) {
    assert.ok(Number.isFinite(r.recovery[key]), key)
  }
  assert.equal(r.recovery.mDotCond, 0)
  assert.equal(r.recovery.qDuty, 0)
  assert.equal(r.recovery.feasible, false)
})

test('a negative or invalid custom Δp is treated as zero everywhere', () => {
  for (const pressureDropPa of [-20, Number.NaN]) {
    const r = solveTower({
      ...DEFAULT_INPUTS,
      eliminatorId: 'custom',
      customPerformance: { ...DEFAULT_INPUTS.customPerformance, pressureDropPa },
    })
    assert.equal(r.droplets.pressureDrop, 0)
    assert.equal(r.eliminator.pressureCoefficient, 0)
    assert.equal(r.droplets.fanAirPower, 0)
  }
})

test('eliminator comparison rows match a full solve for each eliminator', async () => {
  const { compareEliminators } = await import('../src/lib/model.ts')
  const { SELECTIONS } = await import('../src/lib/eliminators.ts')
  const rows = compareEliminators(DEFAULT_INPUTS, SELECTIONS)
  assert.equal(rows.length, SELECTIONS.length)
  for (const row of rows) {
    const r = solveTower({ ...DEFAULT_INPUTS, eliminatorId: row.id })
    assert.equal(row.pressureDrop, r.droplets.pressureDrop)
    assert.equal(row.fanAirPower, r.droplets.fanAirPower)
    assert.equal(row.massEscaping, r.droplets.massEscaping)
    closeTo(row.driftEscaping + row.driftCaptured, r.droplets.driftInlet)
  }
})

test('plume vapour pressures are consistent with RH', () => {
  const r = solveTower(DEFAULT_INPUTS)
  closeTo(r.plume.pv, (r.plume.rh / 100) * r.plume.pSat)
})

test('the sweep loss coefficient equals the full Ruiz evaluation', async () => {
  const { ruizPressureCoefficient, evaluateRuizEliminator, airDynamicViscosity, ELIMINATORS } =
    await import('../src/lib/eliminators.ts')
  for (const spec of Object.values(ELIMINATORS)) {
    for (const u of [0.5, 2, 4.3]) {
      closeTo(
        ruizPressureCoefficient(spec, 1.1, u, airDynamicViscosity(35)),
        evaluateRuizEliminator(spec, 1.1, u, 35, 50).pressureCoefficient,
      )
    }
  }
})

test('results that depend on an invalid velocity are NaN, the others stay', () => {
  const r = solveTower({ ...DEFAULT_INPUTS, plumeVelocity: 0 })
  for (const v of [
    r.plume.velocity, r.plume.vDot, r.plume.airMassFlow, r.droplets.pressureDrop,
    r.droplets.fanAirPower, r.droplets.massEscaping, r.droplets.driftEscaping,
    r.droplets.driftCaptured, r.eliminator.reynolds, r.eliminator.pressureCoefficient,
    r.recovery.mDotCond, r.recovery.qDuty,
  ]) assert.ok(Number.isNaN(v))
  assert.ok(Number.isFinite(r.droplets.driftInlet))
  assert.ok(Number.isFinite(r.plume.rho))
  assert.ok(Number.isFinite(r.recovery.dOmega))
  assert.ok(!r.issues.some((i) => i.message.includes('NaN')))
})

test('an invalid area leaves the eliminator results, which do not use it', () => {
  const ok = solveTower(DEFAULT_INPUTS)
  const r = solveTower({ ...DEFAULT_INPUTS, flowArea: 0 })
  assert.equal(r.droplets.pressureDrop, ok.droplets.pressureDrop)
  assert.equal(r.droplets.massEscaping, ok.droplets.massEscaping)
  for (const v of [
    r.plume.vDot, r.plume.airMassFlow, r.droplets.fanAirPower,
    r.recovery.mDotCond, r.recovery.qDuty,
  ]) assert.ok(Number.isNaN(v))
})

test('a custom Δp and ε do not depend on the velocity', () => {
  const r = solveTower({ ...DEFAULT_INPUTS, eliminatorId: 'custom', plumeVelocity: 0 })
  assert.equal(r.droplets.pressureDrop, DEFAULT_INPUTS.customPerformance.pressureDropPa)
  assert.ok(Number.isFinite(r.droplets.massEscaping))
  assert.ok(Number.isNaN(r.droplets.fanAirPower))
})

test('superficial velocity is phase volume flow over the whole area', () => {
  const r = solveTower(DEFAULT_INPUTS)
  const { airIn, airOut, waterIn, waterOut } = r.droplets.superficial
  closeTo(airIn, 3)
  closeTo(airOut, 3)
  // 150 kg/s x 0.2 % = 0.3 kg/s; 0.3 / (997 x 46.55) = 6.464e-6 m/s
  closeTo(waterIn * 1e6, 0.3e6 / (997 * 46.55))
  closeTo(waterOut / waterIn, r.droplets.massEscaping)
})

test('flow quality is gas mass flow over total mass flow', () => {
  const r = solveTower(DEFAULT_INPUTS)
  const gas = r.plume.rho * r.plume.vDot
  closeTo(r.droplets.quality.in, gas / (gas + 0.3))
  closeTo(r.droplets.quality.out, gas / (gas + r.droplets.driftEscaping))
  const wet = solveTower({ ...DEFAULT_INPUTS, circulatingWaterFlow: 2000, inletDriftRate: 5 })
  closeTo(wet.droplets.quality.in, gas / (gas + 100))
  for (const bad of [{ plumeVelocity: 0 }, { flowArea: 0 }]) {
    const { quality } = solveTower({ ...DEFAULT_INPUTS, ...bad }).droplets
    assert.ok(Number.isNaN(quality.in) && Number.isNaN(quality.out))
  }
})

test('superficial velocity is NaN when it uses an invalid input', () => {
  const noVelocity = solveTower({ ...DEFAULT_INPUTS, plumeVelocity: 0 }).droplets.superficial
  assert.ok(Number.isNaN(noVelocity.airIn) && Number.isNaN(noVelocity.airOut))
  assert.ok(Number.isNaN(noVelocity.waterOut))
  assert.ok(Number.isFinite(noVelocity.waterIn))
  const noArea = solveTower({ ...DEFAULT_INPUTS, flowArea: 0 }).droplets.superficial
  for (const v of Object.values(noArea)) assert.ok(Number.isNaN(v))
})
