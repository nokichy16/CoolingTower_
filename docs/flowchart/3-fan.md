# 3 · Fan air power

Up: [Flowchart overview](README.md)

The app finds the ideal air power as the air volume flow times the eliminator pressure loss. The fan graph repeats this at face velocities from 0.5 m/s (or from the current velocity, if it is lower) upward, for eliminators A to F and custom. A dot marks the current velocity. The table under the graph picks the eliminator and sets which lines show.

`src/lib/model.ts · src/components/FanChart.tsx · FanTable.tsx`

![3 · Fan air power](images/flowchart-s3.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [2 · Drift through the eliminator](2-eliminator.md) · [Eliminator correlations](correlations.md) · [Eliminator comparison](comparison.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Flow area $A$, velocity $u_{\mathrm{pl}}$, air density $\rho_{\mathrm{pl}}$, temperature $T_{\mathrm{pl}}$ | m², m/s, kg/m³, °C | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Pressure loss $\Delta p$ | Pa | [2 · Drift through the eliminator](2-eliminator.md) |
| Loss coefficient $K_p$, air viscosity $\mu$ | -, Pa·s | [Eliminator correlations](correlations.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Ideal fan air power $P_\mathrm{air}$ | kW | screen |
| Ideal fan air power $P_\mathrm{air}$ for each eliminator | kW | [Eliminator comparison](comparison.md) |

## Notes

- This is the ideal air power for the eliminator pressure loss only. It has no fan, motor or drive efficiency.
- The app does not feed pressure back into the moist-air calculation (code comment in solveTower).
- The custom eliminator keeps its set $\Delta p$ at every velocity.
