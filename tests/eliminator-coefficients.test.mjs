/**
 * Pins the eliminator numbers in src/lib/eliminators.ts, so that an accidental
 * change makes a test fail.
 *
 * The expected values are the values of the current code. They have NOT been
 * checked against the Ruiz et al. (2019) paper
 * (DOI 10.1016/j.applthermaleng.2018.12.023). A passing test means "unchanged",
 * not "correct". If you change a coefficient on purpose, update it here too.
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  airDynamicViscosity,
  collectionEfficiency,
  ELIMINATORS,
  RUIZ_LIMITS,
  ruizPressureCoefficient,
  stokesNumber,
} from '../src/lib/eliminators.ts'

const closeTo = (actual, expected, label) =>
  assert.ok(
    Math.abs(actual - expected) <= 1e-8 * Math.abs(expected),
    `${label}: got ${actual}, expected ${expected}`,
  )

// Geometry and measured pressure coefficient of each tested eliminator.
const SPECS = {
  A: ['vane', 0.05, 0.15, 0.3017, 5.81],
  B: ['vane', 0.032, 0.15, 0.4967, 7.2],
  C: ['vane', 0.025, 0.15, 0.2016, 9.74],
  D: ['honeycomb', 0.015, 0.165, 1, 4.94],
  E: ['wire-mesh', 0.03479, 0.165, 0.25, 8.77],
  F: ['wire-mesh', 0.03479, 0.165, 0.75, 5.05],
}

// Two points per curve, so a changed factor and a changed exponent both show.
const RE = [3000, 12000]
const ST = [0.3, 1.5]
const KP = {
  A: [5.540628064, 5.4598053725],
  B: [7.9109270225, 7.795528117],
  C: [9.6334297338, 9.4929041994],
  D: [5.0520742692, 4.8147999204],
  E: [8.6365007049, 9.0132467479],
  F: [5.0580109098, 5.2786541612],
}
const EFFICIENCY = {
  A: [0.4491798215, 0.8963000615],
  B: [0.7409223358, 0.9525126023],
  C: [0.8543759450, 0.9735737461],
  D: [0.8976393869, 0.9842445159],
  E: [0.9655541744, 0.9997025806],
  F: [0.8820253738, 0.9999140105],
}

test('eliminators A–F keep their geometry and measured coefficient', () => {
  const expected = Object.fromEntries(
    Object.entries(SPECS).map(
      ([id, [type, characteristicLength, height, turns, measured]]) => [
        id,
        {
          id,
          type,
          characteristicLength,
          height,
          theta: turns * Math.PI,
          measuredPressureCoefficient: measured,
        },
      ],
    ),
  )
  assert.deepEqual(ELIMINATORS, expected)
})

for (const id of Object.keys(SPECS)) {
  test(`eliminator ${id} keeps its pressure and collection coefficients`, () => {
    const spec = ELIMINATORS[id]
    RE.forEach((re, i) => {
      // With density 1 and viscosity 1, Re = velocity × characteristic length.
      const kp = ruizPressureCoefficient(spec, 1, re / spec.characteristicLength, 1)
      closeTo(kp, KP[id][i], `Kp at Re ${re}`)
    })
    ST.forEach((st, i) => {
      closeTo(collectionEfficiency(spec, st), EFFICIENCY[id][i], `ε at St ${st}`)
    })
  })
}

test('the air viscosity and water density used for Re and St are unchanged', () => {
  closeTo(airDynamicViscosity(35), 1.8843146984e-5, 'μ at 35 °C')
  closeTo(
    stokesNumber(ELIMINATORS.A, 2, airDynamicViscosity(35), 50),
    0.2939471254,
    'St',
  )
})

test('the Ruiz range limits are unchanged', () => {
  assert.deepEqual(RUIZ_LIMITS, {
    reynoldsMin: 2000,
    reynoldsMax: 15000,
    velocityMin: 0.443,
    velocityMax: 4.36,
    stokesMin: 0.2,
    stokesMax: 2,
    dropletDiameterMin: 25,
    pitchRatioMin: 1 / 6,
    pitchRatioMax: 1 / 3,
    thetaMin: Math.PI / 4,
    thetaMax: (3 * Math.PI) / 4,
  })
})
