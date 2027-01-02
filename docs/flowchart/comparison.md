# Eliminator comparison

Up: [Flowchart overview](README.md)

The app runs the model once for each eliminator. It changes only the eliminator. It calculates the plume state once and uses it for all of them. It does this only when stage 3 (fan) is open, or when stage 2 is open and the eliminator is not custom. The fan table shows all seven rows. The eliminator table shows A to F. A click on a row selects that eliminator.

`src/lib/model.ts · compareEliminators · src/App.tsx`

![Eliminator comparison](images/flowchart-compare.png)

**Go to:** [App - state and solving](app-state.md) · [3 · Fan air power](3-fan.md) · [2 · Drift through the eliminator](2-eliminator.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Inputs for the graphs (deferred copy of your inputs) | - | [App - state and solving](app-state.md) |
| Open stage, selected eliminator | - | [App - state and solving](app-state.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Rows: loss coefficient $K_p$, pressure loss $\Delta p$, fan air power | -, Pa, kW | [3 · Fan air power](3-fan.md) |
| Rows: escaping fraction, drift out, drift caught | -, kg/s, kg/s | [2 · Drift through the eliminator](2-eliminator.md) |

## Notes

- The selected eliminator does not change the rows, because compareEliminators sets its own eliminator for each row.
- The custom row uses the custom performance that is already in your inputs.
- The check reads the live eliminator, not the deferred one (code comment in App.tsx).
