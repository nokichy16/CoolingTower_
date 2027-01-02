# Eliminator correlations

Up: [Flowchart overview](README.md)

The Ruiz correlations give the pressure loss coefficient $K_p$ from the Reynolds number and the eliminator shape. They give the capture fraction $\varepsilon$ from the Stokes number and the eliminator type. The app lists each input that is outside the tested range. A custom eliminator skips the correlations and uses your $\Delta p$ and your $\varepsilon$ table.

`src/lib/eliminators.ts`

![Eliminator correlations](images/flowchart-eliminators.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Eliminator choice | - | user |
| Air density $\rho_{\mathrm{pl}}$, face velocity $v$, air temperature $T$ | kg/m³, m/s, °C | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Droplet diameter $d$ | µm | [1B · Inlet drift droplets](1b-inlet-droplets.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Loss coefficient $K_p$, Reynolds number $\mathrm{Re}$, Stokes number $\mathrm{St}$, capture fraction $\varepsilon$ | - | [2 · Drift through the eliminator](2-eliminator.md) |
| Out-of-range lists for pressure loss and capture fraction | - | [Warnings](warnings.md) |

## Notes

- The Stokes number uses a fixed droplet density of 997 kg/m³.
- The 25 µm limit is a measurement floor, not a physical minimum.
- The code says the published sign of $\beta$ is not clear. The app uses the negative forms.
