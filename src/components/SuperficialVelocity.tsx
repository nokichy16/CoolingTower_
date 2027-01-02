import { lazy, Suspense } from 'react'
import type { TowerResults } from '../lib/model'
import { fmt, sig } from '../lib/format'

// KaTeX loads after the first paint; the plain symbol shows until then.
const MathLabel = lazy(() => import('./MathLabel'))

const symbol = (tex: string, text: string) => (
  <Suspense fallback={text}>
    <MathLabel tex={tex} text={text} />
  </Suspense>
)

/** Superficial velocity of each phase, and flow quality, at the eliminator inlet and outlet. */
export default function SuperficialVelocity({
  droplets,
}: {
  droplets: TowerResults['droplets']
}) {
  const j = droplets.superficial
  // water values are tiny, so the row is shown in units of 1e-6 m/s
  const water = (v: number) => sig(v * 1e6, 3)
  return (
    <section className="eliminator-table superficial-table" aria-labelledby="superficial-title">
      <h3 className="input-group-title" id="superficial-title">
        Superficial velocity {symbol('j = Q/A', 'j = Q/A')} and quality
      </h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Quantity</th>
            <th scope="col" className="num">Inlet</th>
            <th scope="col" className="num">Outlet</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Air {symbol('j_g', 'j_g')} (m/s)</th>
            <td className="num">{fmt(j.airIn, 3)}</td>
            <td className="num">{fmt(j.airOut, 3)}</td>
          </tr>
          <tr>
            <th scope="row">Drift water {symbol('j_l', 'j_l')} (×10⁻⁶ m/s)</th>
            <td className="num">{water(j.waterIn)}</td>
            <td className="num">{water(j.waterOut)}</td>
          </tr>
          <tr>
            <th scope="row">Quality {symbol('x = \\dot m_G / (\\dot m_G + \\dot m_L)', 'x = ṁ_G / (ṁ_G + ṁ_L)')}</th>
            <td className="num">{fmt(droplets.quality.in, 4)}</td>
            <td className="num">{fmt(droplets.quality.out, 4)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}
