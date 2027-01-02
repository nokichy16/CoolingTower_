# Display of results

Up: [Flowchart overview](README.md)

The app turns the solved results into named numbers for each stage. The stage list shows the key numbers of each stage. The calculated-values table lists every row with its formula, drawn with KaTeX when the formula has a TeX entry. The tower drawing shows one reading per stage, and a click on it selects that stage.

`src/lib/stage-outputs.ts · StageList · StageResults · TowerGraphic`

![Display of results](images/flowchart-display.png)

**Go to:** [App - state and solving](app-state.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Solved results $r$, selected stage | — | [App - state and solving](app-state.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Stage list, table of values, tower drawing | — | screen |
| Stage chosen by a click | — | [App - state and solving](app-state.md) |

## Notes

- This section only formats values from the solver. It calculates no new physics.
- A formula text with no TeX entry stays as plain text.
- The air arrows in the drawing do not move faster above $u_{\mathrm{pl}} = 10$ m/s.
