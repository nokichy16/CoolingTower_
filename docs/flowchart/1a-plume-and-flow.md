# 1A · Plume state and flow basis

Up: [Flowchart overview](README.md)

You set the plume state that leaves the fill: temperature, humidity, pressure, flow area and velocity. The app finds the humidity ratio $\omega$, enthalpy $h$, density $\rho$ and dew point with the moist-air functions. It then finds the air volume flow and the dry-air mass flow from area and velocity. All later stages use this one flow basis.

`src/lib/model.ts · solveTower, plume part`

![1A · Plume state and flow basis](images/flowchart-s1a.png)

**Go to:** [Moist-air functions](moist-air.md) · [App - state and solving](app-state.md) · [2 · Drift through the eliminator](2-eliminator.md) · [4 · Condensation recovery](4-recovery.md) · [3 · Fan air power](3-fan.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Plume temperature $T_{\mathrm{pl}}$, relative humidity $\mathrm{RH}_{\mathrm{pl}}$, pressure $P$ | °C, %, Pa | user |
| Flow area $A$, plume velocity $v$ | m², m/s | user |
| Humidity ratio $\omega$, enthalpy $h$, density $\rho$, dew point $T_\mathrm{dew}$ | - | [Moist-air functions](moist-air.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Dry-air mass flow $\dot m_\mathrm{da}$ | kg/s | [4 · Condensation recovery](4-recovery.md), [App - state and solving](app-state.md) |
| Air volume flow $\dot V$ | m³/s | [3 · Fan air power](3-fan.md) |
| Velocity for the eliminator, air density $\rho_{\mathrm{pl}}$, temperature $T_{\mathrm{pl}}$ | m/s, kg/m³, °C | [2 · Drift through the eliminator](2-eliminator.md) |
| Plume state | - | [Psychrometric chart](psychrometric-chart.md), screen |

## Notes

- The calculation boundary is the plume state that you prescribe at the fill exit. The app does not predict it.
- If $v$ or $A$ is not valid, each result that uses it is invalid and the screen shows "invalid". Other results stay.
- The $\dot m_\mathrm{da}$ slider in the app uses the velocity formula to set $v$.
