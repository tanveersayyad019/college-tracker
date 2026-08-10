import { FIELD_BY_KEY, isBsmd } from '../data/schema.js'
import { todayIso, fromIso } from './dates.js'

export { todayIso }

const DONE_STATUSES = new Set([
  'Submitted',
  'Interview invite',
  'Accepted',
  'Waitlisted',
  'Deferred',
  'Rejected',
  'Withdrawn',
])

export const isSubmitted = (c) => DONE_STATUSES.has(c.status)
export const isClosedOut = (c) => c.status === 'Withdrawn'

/** Whole days from today to an ISO date. Negative = past. null if no date. */
export function daysUntil(isoDate) {
  const target = fromIso(isoDate)
  if (!target) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  // Round, not floor: DST transitions make some spans 23 or 25 hours long.
  return Math.round((target - today) / 86400000)
}

/** Which per-round date the chosen round maps to. */
const ROUND_FIELD = {
  'Early Decision': 'edDeadline',
  'Early Decision II': 'edDeadline',
  'Early Action': 'eaDeadline',
  'Restrictive / Single-Choice EA': 'eaDeadline',
  'Regular Decision': 'rdDeadline',
  Rolling: 'eaDeadline',
}

/** The deadline for the round you're applying in, if you've picked one. */
export function roundDeadline(c) {
  const key = ROUND_FIELD[c.round]
  return (key && c[key]) || ''
}

/**
 * The deadline that actually matters for this row.
 *
 * If a round is chosen, that round's date wins — applying ED to a school whose
 * RD is in January must not show the January date. With no round chosen yet,
 * fall back to the earliest date on record so nothing silently disappears from
 * the dashboard. A BS/MD program deadline always competes, since it is often
 * earlier than the undergrad one and is the deadline people miss.
 */
export function effectiveDeadline(c) {
  const program = isBsmd(c) ? c.bsmdDeadline : ''
  const chosen = roundDeadline(c)
  if (chosen) return [chosen, program].filter(Boolean).sort()[0]

  const all = [c.edDeadline, c.eaDeadline, c.rdDeadline, program, c.deadline].filter(Boolean)
  return all.length ? all.sort()[0] : ''
}

export function urgency(c) {
  if (isSubmitted(c)) return 'done'
  const d = daysUntil(effectiveDeadline(c))
  if (d === null) return 'none'
  if (d < 0) return 'overdue'
  if (d <= 7) return 'critical'
  if (d <= 21) return 'soon'
  return 'ok'
}

export function formatDate(isoDate, opts = {}) {
  if (!isoDate) return ''
  const d = fromIso(isoDate)
  if (!d) return isoDate
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: opts.year === false ? undefined : 'numeric',
  })
}

export function formatCountdown(isoDate) {
  const d = daysUntil(isoDate)
  if (d === null) return '—'
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d < 0) return `${Math.abs(d)}d ago`
  return `${d}d`
}

/* ------------------------------- essays ------------------------------- */

export function essayProgress(c) {
  const total = c.essays?.length || 0
  const done = (c.essays || []).filter((e) => e.status === 'Done').length
  return { done, total }
}

/** Required-work checklist used by the detail panel and dashboard percentages. */
export function requirementChecklist(c) {
  const items = []
  if (c.personalStatementRequired) {
    const ps = (c.essays || []).find((e) => e.type === 'Personal Statement')
    items.push({ label: 'Personal statement', done: ps ? ps.status === 'Done' : false })
  }
  if (c.supplementsRequired) {
    const supps = (c.essays || []).filter((e) => e.type === 'Supplemental')
    items.push({
      label: `Supplemental essays${supps.length ? ` (${supps.filter((e) => e.status === 'Done').length}/${supps.length})` : ''}`,
      done: supps.length > 0 && supps.every((e) => e.status === 'Done'),
    })
  }
  if (isBsmd(c)) {
    const bs = (c.essays || []).filter((e) => e.type === 'BS/MD Program')
    items.push({
      label: `BS/MD program essays${bs.length ? ` (${bs.filter((e) => e.status === 'Done').length}/${bs.length})` : ''}`,
      done: bs.length > 0 && bs.every((e) => e.status === 'Done'),
    })
  }
  if (c.recsRequired) items.push({ label: `Recommendations: ${c.recsRequired}`, done: false, manual: true })
  items.push({ label: 'Application submitted', done: isSubmitted(c) })
  return items
}

export function completionPercent(c) {
  if (isSubmitted(c)) return 100
  const items = requirementChecklist(c).filter((i) => !i.manual)
  if (!items.length) return 0
  return Math.round((items.filter((i) => i.done).length / items.length) * 100)
}

/* ------------------------------ aggregates ------------------------------ */

export function summarize(colleges) {
  const active = colleges.filter((c) => !isClosedOut(c))
  const submitted = active.filter(isSubmitted)
  const essays = colleges.flatMap((c) => c.essays || [])

  const byKey = (key) =>
    active.reduce((acc, c) => {
      const k = c[key] || 'Unspecified'
      acc[k] = (acc[k] || 0) + 1
      return acc
    }, {})

  const upcoming = active
    .filter((c) => !isSubmitted(c) && effectiveDeadline(c))
    .map((c) => ({ college: c, date: effectiveDeadline(c), days: daysUntil(effectiveDeadline(c)) }))
    .sort((a, b) => a.date.localeCompare(b.date))

  const avgCompletion = active.length
    ? Math.round(active.reduce((s, c) => s + completionPercent(c), 0) / active.length)
    : 0

  return {
    total: colleges.length,
    active: active.length,
    submitted: submitted.length,
    remaining: active.length - submitted.length,
    bsmdCount: active.filter(isBsmd).length,
    byTier: byKey('tier'),
    byRound: byKey('round'),
    byPlatform: byKey('platform'),
    byStatus: byKey('status'),
    essayTotal: essays.length,
    essayDone: essays.filter((e) => e.status === 'Done').length,
    essayWords: essays.reduce((s, e) => s + (Number(e.wordLimit) || 0), 0),
    essayWordsRemaining: essays
      .filter((e) => e.status !== 'Done')
      .reduce((s, e) => s + (Number(e.wordLimit) || 0), 0),
    upcoming,
    overdue: upcoming.filter((u) => u.days !== null && u.days < 0),
    avgCompletion,
    totalFees: active.reduce((s, c) => s + (c.feeWaiver ? 0 : Number(c.appFee) || 0), 0),
  }
}

/* ------------------------- filtering and sorting ------------------------- */

export function filterColleges(colleges, { search, category, tier, platform, round, status, hideSubmitted }) {
  const q = (search || '').toLowerCase().trim()
  return colleges.filter((c) => {
    if (hideSubmitted && isSubmitted(c)) return false
    if (category && c.category !== category) return false
    if (tier && c.tier !== tier) return false
    if (platform && c.platform !== platform) return false
    if (round && c.round !== round) return false
    if (status && c.status !== status) return false
    if (!q) return true
    const haystack = [c.name, c.major, c.bsmdProgramName, c.location, c.notes, c.medSchoolPartner]
      .concat((c.essays || []).map((e) => e.label))
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
}

const TIER_ORDER = { Reach: 0, Target: 1, Safety: 2 }

export function sortColleges(colleges, key, dir) {
  const mult = dir === 'desc' ? -1 : 1
  const field = FIELD_BY_KEY[key]

  return [...colleges].sort((a, b) => {
    let av = a[key]
    let bv = b[key]

    if (key === 'effectiveDeadline') {
      av = effectiveDeadline(a)
      bv = effectiveDeadline(b)
    }
    if (key === 'completion') {
      return (completionPercent(a) - completionPercent(b)) * mult
    }
    if (key === 'tier') {
      return ((TIER_ORDER[av] ?? 9) - (TIER_ORDER[bv] ?? 9)) * mult
    }
    if (field?.type === 'number') {
      const an = Number(av)
      const bn = Number(bv)
      const aEmpty = av === '' || Number.isNaN(an)
      const bEmpty = bv === '' || Number.isNaN(bn)
      if (aEmpty && bEmpty) return 0
      if (aEmpty) return 1
      if (bEmpty) return -1
      return (an - bn) * mult
    }
    if (field?.type === 'bool') {
      return ((av ? 1 : 0) - (bv ? 1 : 0)) * mult
    }
    // strings and dates: empties always sink to the bottom
    const as = String(av ?? '')
    const bs = String(bv ?? '')
    if (!as && !bs) return 0
    if (!as) return 1
    if (!bs) return -1
    return as.localeCompare(bs, undefined, { numeric: true }) * mult
  })
}

/* ------------------------------- timeline ------------------------------- */

/** Groups every dated obligation into calendar months for the timeline view. */
export function buildTimeline(colleges) {
  const events = []
  for (const c of colleges) {
    if (isClosedOut(c)) continue
    // Only the round you're applying in, so the timeline isn't cluttered with
    // dates that don't apply to you. No round chosen yet => show them all,
    // labelled, so you can see what you'd be committing to.
    const chosen = roundDeadline(c)
    if (chosen) {
      events.push({ college: c, date: chosen, kind: `${c.round} deadline` })
    } else {
      if (c.edDeadline) events.push({ college: c, date: c.edDeadline, kind: 'ED deadline (round not chosen)' })
      if (c.eaDeadline) events.push({ college: c, date: c.eaDeadline, kind: 'EA deadline (round not chosen)' })
      if (c.rdDeadline) events.push({ college: c, date: c.rdDeadline, kind: 'RD deadline (round not chosen)' })
      if (c.deadline) events.push({ college: c, date: c.deadline, kind: 'Application deadline' })
    }
    if (isBsmd(c) && c.bsmdDeadline) events.push({ college: c, date: c.bsmdDeadline, kind: 'BS/MD deadline' })
    if (c.plannedSubmission && !isSubmitted(c)) {
      events.push({ college: c, date: c.plannedSubmission, kind: 'Planned submission' })
    }
    if (c.decisionDate) events.push({ college: c, date: c.decisionDate, kind: 'Decision released' })
  }
  events.sort((a, b) => a.date.localeCompare(b.date))

  const months = new Map()
  for (const e of events) {
    const key = e.date.slice(0, 7)
    if (!months.has(key)) months.set(key, [])
    months.get(key).push(e)
  }
  return [...months.entries()].map(([month, items]) => ({
    month,
    label: fromIso(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    items,
  }))
}
