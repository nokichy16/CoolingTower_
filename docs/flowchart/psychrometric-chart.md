# Psychrometric chart

Up: [Flowchart overview](README.md)

The app takes the plume state and the recovery outlet state from the results. It draws curves of constant relative humidity, lines of constant enthalpy and the cooling path. The path stays at the plume humidity ratio down to the dew point, then follows the saturation curve to the outlet. The chart finds no new model result.

`src/lib/psychrometric-chart.ts · src/components/PsychrometricChart.tsx`

```mermaid
flowchart TD
  P["From 1A<br/>temperature t, humidity ratio ω, RH,<br/>enthalpy h, dew point T_dew"]
  R["From stage 4<br/>outlet t, ω, h, condensed Δω,<br/>enthalpy removed Δh, feasible"]
  A["From moist air<br/>humidityRatio, omegaSat, enthalpy"]
  S["<b>The two states on the chart</b><br/>state 1 = plume: t, w = ω·1000, RH, h<br/>state 2 = recovery outlet: t, w = ω·1000, RH = 100, h<br/>(w is in g water per kg dry air)<br/>code: state1, state2"]
  X["<b>Axis range and sample points</b><br/>t range from the two state temperatures<br/>w from 0 to a maximum set by the larger state w<br/>161 equally spaced t values across the range<br/>code: minT, maxT, yMin, yMax, SAMPLES"]
  H["<b>Curves of constant RH</b><br/>RH = 10, 20, … 100 %<br/>w = humidityRatio(t, RH, P)·1000<br/>left out where w is above 1.05 × the maximum<br/>code: rhSeries"]
  E["<b>Lines of constant enthalpy</b><br/>ω = (h − 1.006 t)/(2501 + 1.86 t), w = ω·1000<br/>left out where ω is below 0 or w is above the maximum<br/>drawn only where ω ≤ ω_sat(t, P)<br/>h step: 10, 20, 40 or 100 kJ/kg, from the size of the h range<br/>code: enthalpySeries"]
  C["<b>Cooling path from state 1 to state 2</b><br/>lowest t = smaller of outlet t and T_dew<br/>no path for t above the plume t or below that lowest t<br/>t ≥ T_dew: w stays at the plume w<br/>t below T_dew: w = ω_sat(t, P)·1000<br/>code: process path"]
  N["<b>Numbers for the table</b><br/>water condensed = Δω·1000<br/>heat removed = Δh<br/>temperature drop = t1 − t2"]
  Q{"Draw the path?<br/>recovery feasible and<br/>t1 − t2 is not 0"}
  G["<b>Draw the chart</b><br/>lines for RH, enthalpy and the path,<br/>a dot for each state, an arrow on the path,<br/>a table of the two states<br/>code: PsychrometricChart"]
  P --> S
  R --> S
  P -->|T_dew| C
  S --> X
  S --> C
  X --> H
  X --> E
  A -.-> H
  A -.-> E
  R --> N
  N --> Q
  H --> G
  E --> G
  C --> G
  Q -->|yes: draw path and arrow| G
  Q -->|no: hide path| G
```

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

- State 2 always has $\mathrm{RH} = 100\ \%$, because the model saturates the recovery outlet.
- The axis ranges come from fixed rounding rules applied to the two state temperatures and humidity ratios.
- The app hides the path when the recovery is not feasible or the two temperatures are equal.
