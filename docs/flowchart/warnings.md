# Warnings

Up: [Flowchart overview](README.md)

The solver adds a warning for each invalid input, each result outside the Ruiz range and each limited recovery state. The app links each warning code to the stage that causes it. The header banner shows the first warning that is not a Ruiz range warning. The stage list marks each stage that has one or more warnings, Ruiz warnings included.

`src/lib/model.ts · src/lib/eliminators.ts · src/App.tsx`

![Warnings](images/flowchart-warnings.png)

**Go to:** [4 · Condensation recovery](4-recovery.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Inputs and eliminator range checks | — | [App - state and solving](app-state.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| First warning to show (title and message) | text | screen |
| Number of warnings for each stage | count | screen |

## Notes

- The Ruiz range warnings show on the stage list but not in the header banner.
- Every warning has severity 'warning'. The code has no other severity.
- The stage list shows only a '!' mark, not the count.
