import assert from 'node:assert/strict'
import test from 'node:test'

import { compareEliminators, DEFAULT_INPUTS } from '../src/lib/model.ts'
import { SELECTIONS } from '../src/lib/eliminators.ts'

// App.tsx does not run the comparison again when only the selection changes.
test('comparison rows do not depend on the selected eliminator', () => {
  const rows = compareEliminators(DEFAULT_INPUTS, SELECTIONS)
  for (const eliminatorId of SELECTIONS) {
    assert.deepEqual(compareEliminators({ ...DEFAULT_INPUTS, eliminatorId }, SELECTIONS), rows)
  }
})
