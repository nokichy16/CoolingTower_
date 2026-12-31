# Custom eliminator editor

Up: [Flowchart overview](README.md)

You set the pressure loss $\Delta p$ in a field. You set the capture fraction $\varepsilon$ for each droplet size by dragging bars or by using the arrow keys. A drag sends many pointer events in one frame. The editor keeps only the newest value of each frame and sends it once. When the drag ends, it sends the last value at once. Each accepted change gives the app a new custom performance.

`src/components/CustomPerformanceEditor.tsx`

![Custom eliminator editor](images/flowchart-custom.png)

**Go to:** [App - state and solving](app-state.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Pointer and key events | - | user |
| Pressure loss field $\Delta p$ | Pa | user |
| Current $\varepsilon$ table | % | [App - state and solving](app-state.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Custom performance: pressure loss $\Delta p$ and $\varepsilon$ table | Pa, % | [App - state and solving](app-state.md) |

## Notes

- Each accepted value runs a solve and redraws both stage-2 graphs, so the editor sends at most one value per frame.
- The editor rounds each $\varepsilon$ value to a whole percent and limits it to $0 \ldots 100$.
- A value that did not change does not go to the app.
