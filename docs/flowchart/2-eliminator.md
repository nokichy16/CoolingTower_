# 2 · Drift through the eliminator

Up: [Flowchart overview](README.md)

The eliminator catches part of the droplets of each size. The app finds this capture fraction $\varepsilon$ for each droplet size $d$, from your table or from the Ruiz correlation. It adds up the part that escapes over all sizes. It multiplies the escaping and captured parts by the drift that enters. It also finds the pressure loss and sends it to the fan stage.

`src/lib/model.ts · solveTower, eliminator part · efficiencySplit`

![2 · Drift through the eliminator](images/flowchart-s2.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [1B · Inlet drift droplets](1b-inlet-droplets.md) · [Eliminator correlations](correlations.md) · [3 · Fan air power](3-fan.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Eliminator, circulating water flow $\dot m_\mathrm{circ}$, drift that enters | —, kg/s, % | user |
| Air density $\rho_{\mathrm{pl}}$, temperature $T_{\mathrm{pl}}$, face velocity $v$ | kg/m³, °C, m/s | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Droplet size spread $F(d)$, largest size $d_\mathrm{max}$ | —, µm | [1B · Inlet drift droplets](1b-inlet-droplets.md) |
| Ruiz capture $\varepsilon(\mathrm{St})$, Stokes number $\mathrm{St}$, loss coefficient $K_p$ | — | [Eliminator correlations](correlations.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Pressure loss $\Delta p$ | Pa | [3 · Fan air power](3-fan.md) |
| Escaping and captured fractions of the drift mass | — | screen |
| Drift in, drift out, drift caught | kg/s | screen |

## Notes

- The app finds $\varepsilon$ at the middle of each of 600 equal size bands from 0 to $d_\mathrm{max}$.
- If $v$ is not valid, the Ruiz $\Delta p$ and capture fraction are invalid. A custom $\Delta p$ and $\varepsilon$ do not use $v$ and stay.
- The drift that enters and the droplet size spread are assumptions, not measurements.
