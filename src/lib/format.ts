/** Number formatting helpers for the readouts. */

export function fmt(value: number, digits = 1): string {
  if (!isFinite(value)) return '—'
  if (roundsToZero(value, digits)) return small(value)
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/**
 * True for a value that is not zero but would show as 0 with these decimals.
 * Below 1e-12 it is taken as round-off and shows as 0.
 */
export function roundsToZero(value: number, digits: number): boolean {
  const size = Math.abs(value)
  return size >= 1e-12 && size < 0.5 * 10 ** -digits
}

/** Two significant figures; powers of ten below 0.0001. */
export function small(value: number): string {
  return Math.abs(value) < 1e-4 ? value.toExponential(1) : value.toPrecision(2)
}

/** Fixed significant figures — good for small numbers like ω. */
export function sig(value: number, digits = 4): string {
  if (!isFinite(value)) return '—'
  return value.toPrecision(digits)
}
