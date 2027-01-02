import assert from 'node:assert/strict'
import test from 'node:test'
import { fmt } from '../src/lib/format.ts'

test('a small value that is not zero does not show as 0', () => {
  assert.equal(fmt(0.0312, 1), '0.031')
  assert.equal(fmt(0.000145, 2), '0.00015')
  assert.equal(fmt(-0.0312, 1), '-0.031')
  assert.equal(fmt(3.1e-8, 2), '3.1e-8')
})

test('zero, round-off and normal values keep their format', () => {
  assert.equal(fmt(0, 2), '0.00')
  assert.equal(fmt(1e-17, 2), '0.00')
  assert.equal(fmt(0.05, 1), '0.1')
  assert.equal(fmt(3.0416, 1), '3.0')
  assert.equal(fmt(4883, 1), '4,883.0')
})
