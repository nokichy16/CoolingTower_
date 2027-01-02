# App · state and solving

Up: [Flowchart overview](README.md)

The app keeps all inputs in one place. It solves the tower again on every change and sends the results to the screen. The Scenario menu saves the inputs and results to a CSV file, loads the inputs from one, or resets all inputs. The graphs and the comparison table use delayed copies, so the sliders stay smooth. The seven comparison solves run only on the fan stage and on the droplets stage with a non-custom eliminator.

`src/App.tsx`

![App · state and solving](images/flowchart-app.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [Eliminator comparison](comparison.md) · [Warnings](warnings.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Edits to the inputs | mixed | user |
| Scenario menu choice and CSV file to load | — | user |
| Selected stage | — | user |
| Air density $\rho_{\mathrm{pl}}$, humidity ratio $\omega_{\mathrm{pl}}$ | kg/m³, kg/kg | [1A · Plume state and flow basis](1a-plume-and-flow.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Solved results for all stages | — | [1A · Plume state and flow basis](1a-plume-and-flow.md), [2 · Drift through the eliminator](2-eliminator.md), [4 · Condensation recovery](4-recovery.md), [Warnings](warnings.md), [Display of results](display.md) |
| Comparison rows | — | [Eliminator comparison](comparison.md), [Display of results](display.md) |
| Warnings for each stage, first warning | — | [Warnings](warnings.md), screen |
| Dry-air mass flow limits | kg/s | screen |
| Scenario CSV file (Save CSV) | — | screen |

## Notes

- The comparison rows do not depend on the selected eliminator, because the comparison sets its own eliminator for each row.
- The test for the comparison table uses the live eliminator, not the delayed copy.
- The header warning hides the warnings that start with 'ruiz-', but each stage still counts them.
