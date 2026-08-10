import { formatCountdown, urgency, daysUntil } from '../lib/derive.js'
import { isBsmd } from '../data/schema.js'

export function TierChip({ tier }) {
  if (!tier) return null
  return <span className={`chip chip-tier-${tier}`}>{tier}</span>
}

export function BsmdChip({ college }) {
  if (!isBsmd(college)) return null
  const years = college.programLength ? `${college.programLength}yr` : null
  return (
    <span className="chip chip-bsmd" title={college.bsmdProgramName || 'Direct medical program'}>
      ⚕ {[college.category.startsWith('BS/DO') ? 'BS/DO' : 'BS/MD', years].filter(Boolean).join(' · ')}
    </span>
  )
}

export function StatusChip({ status }) {
  if (!status) return null
  const mod =
    status === 'Accepted' ? 'is-accepted'
    : status === 'Rejected' ? 'is-rejected'
    : ['Submitted', 'Interview invite'].includes(status) ? 'is-submitted'
    : ''
  return <span className={`chip chip-status ${mod}`}>{status}</span>
}

/**
 * Marks a deadline whose source has not been confirmed. Deliberately visible:
 * an unverified date that looks identical to a verified one is worse than no
 * date at all. Uses the reserved status-warning color WITH a glyph and a title,
 * never color alone.
 */
export function VerifyBadge({ college, compact = false }) {
  const hasDate = Boolean(
    college.edDeadline || college.eaDeadline || college.rdDeadline ||
    college.deadline || college.bsmdDeadline
  )
  if (!hasDate || college.datesVerified) return null
  return (
    <span
      className="chip chip-unverified"
      title="This deadline has not been checked against the college's official page. Open the official deadline page, confirm it, then tick “Deadlines checked on official site?”."
    >
      <span aria-hidden="true">⚠</span>
      {compact ? <span className="sr-only">Unverified deadline</span> : 'Unverified'}
    </span>
  )
}

// Status color is always paired with a glyph + the text label, never color alone.
const URGENCY_ICON = {
  overdue: '▲',
  critical: '▲',
  soon: '●',
  ok: '',
  done: '✓',
  none: '',
}

export function Countdown({ date, college }) {
  const level = college ? urgency(college) : date ? bareLevel(date) : 'none'
  const icon = URGENCY_ICON[level]
  const text = level === 'done' ? 'Submitted' : formatCountdown(date)
  return (
    <span className={`countdown ${level}`}>
      {icon && <span className="ico" aria-hidden="true">{icon}</span>}
      <span>{text}</span>
    </span>
  )
}

function bareLevel(date) {
  const d = daysUntil(date)
  if (d === null) return 'none'
  if (d < 0) return 'overdue'
  if (d <= 7) return 'critical'
  if (d <= 21) return 'soon'
  return 'ok'
}
