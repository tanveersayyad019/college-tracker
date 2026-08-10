/**
 * Date helpers that stay in the user's LOCAL calendar.
 *
 * `new Date().toISOString().slice(0,10)` is wrong here: it converts to UTC
 * first, so local midnight in any positive-offset zone rolls back a day (and
 * a US evening rolls forward a day). Deadlines are calendar dates, not
 * instants — they must never shift because of a timezone.
 */

/** Local calendar date of a Date object as YYYY-MM-DD. */
export function toLocalIso(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Today, in the user's local calendar. */
export function todayIso() {
  return toLocalIso(new Date())
}

/** Parse a YYYY-MM-DD calendar date as local midnight (never UTC). */
export function fromIso(isoDate) {
  if (!isoDate) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}
