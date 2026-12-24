import { cumulativeFunction, type DropletDistributionParams } from '../lib/droplet-distribution'

/**
 * Size classes of equal width in ln d, from 2 µm to d_max. Count per class
 * ∝ mass in the class / d³ at the geometric mid. Rows sit at each class's
 * lower edge (`escMass` is the escaping fraction of the inlet mass), plus a closing row at d_max, for step drawing on a log axis.
 */
export function logClasses(
  p: DropletDistributionParams,
  efficiency?: (d: number) => number,
  classes = 28,
) {
  const F = cumulativeFunction(p)
  const lo = 2
  const q = (p.dMaxUm / lo) ** (1 / classes)
  const rows: { d: number; inlet: number; escaping: number; eps: number; escMass: number; a: number; b: number }[] = []
  for (let i = 0; i < classes; i += 1) {
    const a = lo * q ** i
    const b = a * q
    const mid = Math.sqrt(a * b)
    const mass = F(b) - F(a)
    const n = mass / mid ** 3
    const eps = efficiency ? Math.min(1, Math.max(0, efficiency(mid))) : 0
    rows.push({ d: a, a, b, inlet: n, escaping: n * (1 - eps), eps: 100 * eps, escMass: mass * (1 - eps) })
  }
  const peak = rows.reduce((m, r) => Math.max(m, r.inlet), 0) || 1
  const out = rows.map((r) => ({ ...r, inlet: r.inlet / peak, escaping: r.escaping / peak }))
  const last = out[out.length - 1]
  out.push({ ...last, d: p.dMaxUm })
  return out
}
