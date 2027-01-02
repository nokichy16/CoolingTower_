import { lazy, Suspense } from 'react'

// KaTeX is large, so the typeset symbols load after the page; until then
// each symbol shows as plain text.
const MathLabel = lazy(() => import('./MathLabel'))

/** The symbols with a subscript that appear inside labels, and their TeX. */
const SYMBOL_TEX: Record<string, string> = {
  'T_pl': 'T_{\\mathrm{pl}}',
  'RH_pl': '\\mathrm{RH}_{\\mathrm{pl}}',
  'u_pl': 'u_{\\mathrm{pl}}',
  'ω_pl': '\\omega_{\\mathrm{pl}}',
  'h_pl': 'h_{\\mathrm{pl}}',
  'T_rec': 'T_{\\mathrm{rec}}',
  'ω_rec': '\\omega_{\\mathrm{rec}}',
  'h_rec': 'h_{\\mathrm{rec}}',
  'j_g': 'j_g',
  'ṁ_da': '\\dot m_{\\mathrm{da}}',
  'ṁ_circ': '\\dot m_{\\mathrm{circ}}',
  'D_in': 'D_{\\mathrm{in}}',
  'μ_ln': '\\mu_{\\ln}',
  'd_med': 'd_{\\mathrm{med}}',
  'd_min': 'd_{\\mathrm{min}}',
  'd_max': 'd_{\\mathrm{max}}',
  'ΔT_dew': '\\Delta T_{\\mathrm{dew}}',
}

const SYMBOLS = new RegExp(`(${Object.keys(SYMBOL_TEX).join('|')})`)

/** A label in which each symbol with a subscript is shown as mathematics. */
export default function SymbolText({ text }: { text: string }) {
  return (
    <>
      {text.split(SYMBOLS).map((part, k) =>
        SYMBOL_TEX[part] ? (
          <Suspense key={k} fallback={part}>
            <MathLabel tex={SYMBOL_TEX[part]} text={part} />
          </Suspense>
        ) : (
          part
        ),
      )}
    </>
  )
}
