# 1B · Inlet drift droplets

Up: [Flowchart overview](README.md)

The app describes the drift that enters the eliminator as one log-normal distribution by mass. It builds the distribution from the mean size $E$, the spread $\sigma$ and the cut $d_\mathrm{max}$. It finds the cumulative function $F(d)$ and the drift mass flow that enters. Stage 2 uses both.

`src/lib/droplet-distribution.ts · src/lib/model.ts`

![1B · Inlet drift droplets](images/flowchart-s1b.png)

**Go to:** [2 · Drift through the eliminator](2-eliminator.md) · [Eliminator correlations](correlations.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Mean droplet size $E$ | µm | user |
| Spread $\sigma$ (standard deviation of $\ln d$) | - | user |
| Largest droplet $d_\mathrm{max}$ | µm | user |
| Circulating water flow $\dot m_\mathrm{circ}$ | kg/s | user |
| Drift that enters (inlet drift rate) | % | user |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Mass fraction below size $d$, $F(d)$, with $d_\mathrm{med}$, $d_\mathrm{min}$, $d_\mathrm{max}$ | µm, - | [2 · Drift through the eliminator](2-eliminator.md) |
| Mass median size $d_\mathrm{med}$ | µm | [Eliminator correlations](correlations.md) |
| Drift mass flow that enters | kg/s | [2 · Drift through the eliminator](2-eliminator.md) |

## Notes

- $d_\mathrm{max}$ only cuts the curve. It does not change $\mu_\mathrm{ln}$ or $\sigma$.
- $Z_{99} = 2.3263479$ is the 99 % point of the standard normal curve. It sets $d_\mathrm{min}$ as the 1 % mass point.
- The inlet shape is an assumption, fitted to Ruiz et al. (2013) data that were measured at the tower exit.
