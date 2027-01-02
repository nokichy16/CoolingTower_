# 4 · Condensation recovery

Up: [Flowchart overview](README.md)

You set how far below the plume dew point the recovery outlet cools. The app takes the outlet air as saturated at that temperature. It finds the drop in humidity ratio and enthalpy from the plume to the outlet. It multiplies these by the dry-air mass flow to give the theoretical condensate and the air-side cooling duty.

`src/lib/model.ts · solveTower, recovery part`

![4 · Condensation recovery](images/flowchart-s4.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [Moist-air functions](moist-air.md) · [Psychrometric chart](psychrometric-chart.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Cooling below the dew point $\Delta T$ | °C | user |
| Cycles of concentration $\mathrm{CoC}$ | - | user |
| $\omega_{\mathrm{pl}}$, $h_{\mathrm{pl}}$, dew point $T_\mathrm{dew}$, $T_{\mathrm{pl}}$, $P$, dry-air mass flow $\dot m_\mathrm{da}$ | - | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Saturated humidity ratio, saturated enthalpy | - | [Moist-air functions](moist-air.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Recovery results ($T_{\mathrm{rec}}$, $\omega_{\mathrm{rec}}$, $h_{\mathrm{rec}}$, $\Delta\omega$, $\Delta h$, $e$, $\dot m_\mathrm{cond}$, $Q$, feasible) | - | [Psychrometric chart](psychrometric-chart.md), screen |
| Blowdown to evaporation ratio $B/E$ | - | screen |

## Notes

- The outlet temperature is held at 0 °C or above, the lower limit of the liquid-water range the app uses.
- Condensate and duty are theoretical screening values, not equipment sizing.
- $Q$ leaves out the enthalpy of the liquid condensate, about 3.9 % of $Q$ at the defaults (CODE_MAP finding 3).
