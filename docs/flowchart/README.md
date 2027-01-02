# Flowchart overview

You set the plume, the drift and the recovery inputs. Stage 1A finds the state of the air. Stage 1B finds the liquid drift. Stage 2 uses both to find the eliminator pressure loss and the drift that escapes. Stage 3 finds the fan air power. Stage 4 finds the water that condenses. The air and vapour path and the liquid drift path stay separate.

`Whole model`

![Flowchart overview](images/flowchart-main.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [1B · Inlet drift droplets](1b-inlet-droplets.md) · [2 · Drift through the eliminator](2-eliminator.md) · [3 · Fan air power](3-fan.md) · [4 · Condensation recovery](4-recovery.md) · [Display of results](display.md)

## All charts

- [1A · Plume state and flow basis](1a-plume-and-flow.md)
- [1B · Inlet drift droplets](1b-inlet-droplets.md)
- [2 · Drift through the eliminator](2-eliminator.md)
- [3 · Fan air power](3-fan.md)
- [4 · Condensation recovery](4-recovery.md)
- [Moist-air functions](moist-air.md)
- [Eliminator correlations](correlations.md)
- [App - state and solving](app-state.md)
- [Eliminator comparison](comparison.md)
- [Custom eliminator editor](custom-eliminator.md)
- [Psychrometric chart](psychrometric-chart.md)
- [Warnings](warnings.md)
- [Display of results](display.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Plume temperature $T_{\mathrm{pl}}$, relative humidity $\mathrm{RH}_{\mathrm{pl}}$, pressure $P$, flow area $A$, plume velocity $u_{\mathrm{pl}}$ | °C, %, Pa, m², m/s | user |
| Circulating water flow $\dot m_\mathrm{circ}$, drift that enters $D_\mathrm{in}$, mean droplet size $E$, spread $\sigma$, largest droplet $d_\mathrm{max}$ | kg/s, %, µm, —, µm | user |
| Eliminator A–F or custom | — | user |
| Cooling below the dew point $\Delta T_\mathrm{dew}$, cycles of concentration $\mathrm{CoC}$ | °C, — | user |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Drift that escapes and drift that is caught | kg/s | screen |
| Ideal fan air power $P_\mathrm{air}$ | kW | screen |
| Condensate $\dot m_\mathrm{cond}$, cooling duty $Q$, blowdown to evaporation ratio $B/E$ | kg/s, kW, — | screen |

## Notes

- Each chart shows one part of the code. Blue arrow shapes name values that come from, or go to, another chart.
- If you change a calculation, change its chart too.
