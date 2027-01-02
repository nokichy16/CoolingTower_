# Psychrometric chart

Up: [Flowchart overview](README.md)

The app takes the plume state and the recovery outlet state from the results. It draws curves of constant relative humidity, lines of constant enthalpy and the cooling path. The path stays at the plume humidity ratio down to the dew point, then follows the saturation curve to the outlet. The chart finds no new model result.

`src/lib/psychrometric-chart.ts · src/components/PsychrometricChart.tsx`

![Psychrometric chart](images/flowchart-chart.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [4 · Condensation recovery](4-recovery.md) · [Moist-air functions](moist-air.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Plume state: temperature, humidity ratio $\omega$, $\mathrm{RH}$, enthalpy $h$, dew point | — | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Recovery state: temperature, $\omega$, $h$, condensed $\Delta\omega$, enthalpy removed $\Delta h$, feasible | — | [4 · Condensation recovery](4-recovery.md) |
| Humidity ratio, saturation humidity ratio, enthalpy | — | [Moist-air functions](moist-air.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Chart lines, the two states, the cooling path | g/kg da, °C | screen |

## Notes

- The recovery point always has $\mathrm{RH} = 100\ \%$, because the model saturates the recovery outlet.
- The axis ranges come from fixed rounding rules applied to the two state temperatures and humidity ratios.
- The app hides the path when the recovery is not feasible or the two temperatures are equal.
