# Moist-air functions

Up: [Flowchart overview](README.md)

These functions find the properties of moist air from temperature, relative humidity and pressure. The saturation vapour pressure uses a Magnus formula. The other stages call them for humidity ratio, enthalpy, density and dew point. The functions keep no state.

`src/lib/psychrometrics.ts`

![Moist-air functions](images/flowchart-psychro.png)

**Go to:** [1A · Plume state and flow basis](1a-plume-and-flow.md) · [4 · Condensation recovery](4-recovery.md) · [Psychrometric chart](psychrometric-chart.md)

## Inputs

| Value | Unit | From |
|---|---|---|
| Temperature $T$ | °C | [1A · Plume state and flow basis](1a-plume-and-flow.md), [4 · Condensation recovery](4-recovery.md), [Psychrometric chart](psychrometric-chart.md) |
| Relative humidity $\mathrm{RH}$ | % | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Total pressure $P$ | Pa | [1A · Plume state and flow basis](1a-plume-and-flow.md) |

## Outputs

| Value | Unit | Used by |
|---|---|---|
| Humidity ratio $\omega_{\mathrm{pl}}$, enthalpy $h_{\mathrm{pl}}$, density $\rho_{\mathrm{pl}}$, dew point $T_\mathrm{dew}$, vapour pressure $p_v$ | kg/kg, kJ/kg da, kg/m³, °C, Pa | [1A · Plume state and flow basis](1a-plume-and-flow.md) |
| Saturation humidity ratio $\omega_\mathrm{sat}$, saturation enthalpy $h_\mathrm{sat}$ | kg/kg, kJ/kg da | [4 · Condensation recovery](4-recovery.md), [Psychrometric chart](psychrometric-chart.md) |

## Notes

- The code comment says the Magnus formula is within 0.5 % from 0 to 80 °C. Against IAPWS-IF97 the error reaches 0.5 % at about 63 °C and 1.3 % at 80 °C (CODE_MAP finding 8).
- The code does not check that $P$ is above $p_v$. If it is not, the humidity ratio divides by zero or by a negative number.
- The app uses the pressure as given. The density formula treats the air as an ideal gas with $R_\mathrm{DA} = 287.055$ J/(kg·K).
