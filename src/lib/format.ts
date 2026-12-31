/** Number formatting helpers for the readouts. */

/** Shown for a result that depends on an invalid input (NaN in the model). */
export const INVALID = 'invalid'

export function fmt(value: number, digits = 1): string {
  if (Number.isNaN(value)) return INVALID
  if (!isFinite(value)) return '—'
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** Fixed significant figures — good for small numbers like ω. */
export function sig(value: number, digits = 4): string {
  if (Number.isNaN(value)) return INVALID
  if (!isFinite(value)) return '—'
  return value.toPrecision(digits)
}

/** A value with its unit; an invalid value has no unit. */
export function withUnit(value: number, digits: number, unit: string): string {
  const text = fmt(value, digits)
  return text === INVALID ? text : `${text} ${unit}`
}
