import { FIELDS, FIELD_BY_KEY, blankCollege, blankEssay, newId } from './schema.js'
import { triggerDownload, todayStamp } from './storage.js'
import { toLocalIso } from '../lib/dates.js'

/* ------------------------------ parsing ------------------------------ */

/** Detect whether pasted text is tab-separated (Google Sheets copy) or comma CSV. */
export function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || ''
  const tabs = (firstLine.match(/\t/g) || []).length
  const commas = (firstLine.match(/,/g) || []).length
  const semis = (firstLine.match(/;/g) || []).length
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t'
  if (semis > commas) return ';'
  return ','
}

/** RFC4180-ish parser: handles quoted fields, embedded delimiters and newlines. */
export function parseDelimited(text, delimiter) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  const src = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  row.push(field)
  rows.push(row)

  return rows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c !== ''))
}

/* --------------------------- header matching --------------------------- */

// Extra phrasings a Google Sheet is likely to use, mapped to our field keys.
const HEADER_ALIASES = {
  name: ['college', 'college name', 'school', 'school name', 'university', 'institution'],
  category: ['category', 'type', 'program type', 'track', 'bs/md or premed'],
  tier: ['tier', 'reach/target/safety', 'reach target safety', 'likelihood', 'chance'],
  platform: ['application platform', 'platform', 'app platform', 'application portal', 'apply via', 'common app or coalition'],
  major: ['major', 'intended major', 'prospective major', 'program of study'],
  bsmdProgramName: ['bs/md program name', 'bsmd program', 'program name', 'bs/md name', 'direct med program'],
  programLength: ['program length', 'length', 'years', 'duration', 'program length (years)', '# of years'],
  seatsAvailable: ['seats available', 'seats', 'number of seats', '# of seats', 'cohort size', 'class size'],
  medSchoolPartner: ['partner medical school', 'med school', 'medical school', 'affiliated med school'],
  mcatRequirement: ['mcat requirement', 'mcat', 'mcat required', 'mcat req', 'mcat required?'],
  personalStatementRequired: ['personal statement required?', 'personal statement', 'personal statement required', 'ps required', 'ps'],
  supplementsRequired: ['supplemental essays required?', 'supplemental essays', 'supplements', 'supplemental essays required', 'supps', 'supplemental'],
  round: ['applying in (round)', 'decision round', 'round', 'ed/ea/rd', 'application type', 'decision plan', 'early decision/early action/regular decision', 'ed ea rd'],
  // The whole prose cell ("Nov 1 (ED) / Jan 5 (RD)") lands here and is then
  // split into the per-round date fields by splitDeadlineText().
  deadlineRaw: ['application deadline (typical)', 'application deadline', 'deadline', 'deadlines', 'due date', 'due', 'app deadline', 'deadline (typical)', 'typical deadline'],
  edDeadline: ['ed / early deadline', 'ed deadline', 'early decision deadline'],
  eaDeadline: ['ea / priority deadline', 'ea deadline', 'early action deadline', 'priority deadline'],
  rdDeadline: ['rd deadline', 'regular decision deadline'],
  minor: ['minor', 'intended minor', 'secondary major'],
  bsmdAvailable: ['bs/md available', 'bsmd available', 'bs/md available?', 'direct med available'],
  psDetails: ['personal statement details', 'ps details', 'personal statement notes'],
  suppDetails: ['supplemental essay details', 'supplemental details', 'supp details', 'supplemental essay notes'],
  essayTiming: ['essay submission mechanics (1-step vs 2-step)', 'essay submission timing', 'submission mechanics', 'essay timing', 'one-step or two-step', 'secondary application timing'],
  essaysWritten: ['completed', 'complete', 'done', 'finished', 'essays written'],
  plannedSubmission: ['planned submission date', 'planned submission', 'target submit date', 'when to submit'],
  bsmdDeadline: ['bs/md program deadline', 'bsmd deadline', 'program deadline', 'secondary deadline'],
  submittedOn: ['actually submitted on', 'submitted on', 'date submitted', 'submitted date'],
  decisionDate: ['decision release date', 'decision date', 'notification date', 'decision released'],
  avgGpa: ['avg gpa (admitted)', 'avg gpa', 'average gpa', 'gpa', 'mean gpa'],
  avgSat: ['avg sat (admitted)', 'avg sat', 'average sat', 'sat', 'mean sat'],
  avgAct: ['avg act (admitted)', 'avg act', 'average act', 'act'],
  admitRate: ['acceptance rate (%)', 'acceptance rate', 'admit rate', 'admission rate', 'selectivity'],
  statsNotes: ['average stats for admitted students', 'admit stats', 'average stats', 'stats'],
  status: ['status', 'application status', 'progress', 'completed', 'complete?', 'done', 'submitted?'],
  location: ['location', 'city', 'city/state', 'state'],
  portalUrl: ['applicant portal url', 'portal', 'portal url', 'link', 'website', 'url'],
  notes: ['notes', 'note', 'comments', 'other', 'misc'],
  appFee: ['application fee ($)', 'application fee', 'fee', 'app fee'],
  feeWaiver: ['fee waiver applied?', 'fee waiver', 'waiver'],
  testPolicy: ['sat/act policy', 'test policy', 'testing policy', 'test optional'],
  recsRequired: ['letters of rec required', 'letters of rec', 'recs', 'recommendations', 'lors'],
  interviewRequired: ['interview required?', 'interview', 'interview required'],
  bsmdNotes: ['program notes / conditions', 'program notes', 'bsmd notes', 'conditions', 'retention requirements'],
  essays: ['bs/md program essays', 'bsmd essays', 'essays', 'essay prompts', 'additional essays', 'program essays'],
}

const norm = (s) => String(s || '').toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim()

/** Best-guess field key for a spreadsheet column header. Returns '' if unsure. */
export function guessField(header) {
  const h = norm(header)
  if (!h) return ''

  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.some((a) => norm(a) === h)) return key
  }
  for (const f of FIELDS) {
    if (norm(f.label) === h) return f.key
  }
  // Loose containment, last resort. Guarded by length so a two-letter header
  // can't accidentally land inside a long alias.
  if (h.length >= 3) {
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.some((a) => norm(a).length >= 3 && (h.includes(norm(a)) || norm(a).includes(h)))) {
        return key
      }
    }
  }
  return ''
}

/* ---------------------------- value coercion ---------------------------- */

const TRUTHY = ['yes', 'y', 'true', '1', 'x', '✓', '✔', 'required', 'req', 'done', 'complete', 'completed', 'submitted']
const FALSY = [
  'no', 'n', 'false', '0', '-', 'none', 'not required', 'n/a', 'na', 'optional',
  // "No/Minimal" must not read as true just because the cell is non-empty.
  'no/minimal', 'none/minimal', 'minimal', 'no or minimal',
]

export function coerceValue(field, raw) {
  const value = String(raw ?? '').trim()
  if (!field) return value

  switch (field.type) {
    case 'bool': {
      const v = norm(value)
      if (TRUTHY.includes(v)) return true
      if (FALSY.includes(v)) return false
      return Boolean(v)
    }
    case 'number': {
      const num = value.replace(/[^0-9.\-]/g, '')
      return num === '' ? '' : num
    }
    case 'date':
      return parseDateish(value)
    case 'select':
      return matchOption(field.options, value)
    default:
      return value
  }
}

// Abbreviations people actually type in a tracker sheet. These are checked
// BEFORE any substring matching: "EA" is a substring of "Early Decision", so a
// loose pass would silently turn Early Action into Early Decision.
const SHORTHAND = {
  ed: 'Early Decision',
  ed1: 'Early Decision',
  'ed i': 'Early Decision',
  'ed 1': 'Early Decision',
  ed2: 'Early Decision II',
  'ed ii': 'Early Decision II',
  'ed 2': 'Early Decision II',
  edii: 'Early Decision II',
  ea: 'Early Action',
  rea: 'Restrictive / Single-Choice EA',
  scea: 'Restrictive / Single-Choice EA',
  eda: 'Early Action',
  rd: 'Regular Decision',
  reg: 'Regular Decision',
  regular: 'Regular Decision',
  rolling: 'Rolling',
  'bs/md': 'BS/MD (Direct Med)',
  bsmd: 'BS/MD (Direct Med)',
  'bs md': 'BS/MD (Direct Med)',
  'ba/md': 'BS/MD (Direct Med)',
  'bs/do': 'BS/DO (Direct Med)',
  bsdo: 'BS/DO (Direct Med)',
  premed: 'Traditional Pre-Med',
  'pre med': 'Traditional Pre-Med',
  traditional: 'Traditional Pre-Med',
  common: 'Common App',
  commonapp: 'Common App',
  'common app': 'Common App',
  ca: 'Common App',
  coalition: 'Coalition',
  uc: 'UC Application',
  r: 'Reach',
  t: 'Target',
  s: 'Safety',
}

/** Every dash variant and underscore becomes a plain separator, so
    "Required - min", "Required — min" and "Required_min" all converge. */
const looseNorm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[-‐‑‒–—―_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Map free text onto one of our enum options; keeps raw text if nothing matches. */
function matchOption(options = [], value) {
  if (!value) return ''
  const v = norm(value)

  // 1. exact
  const exact = options.find((o) => norm(o) === v)
  if (exact) return exact

  // 2. known abbreviation — must beat substring matching
  const mapped = SHORTHAND[v]
  if (mapped && options.includes(mapped)) return mapped

  // 3. exact once dashes/spacing are normalized ("Required - min" -> "Required — min")
  const lv = looseNorm(value)
  const loose = options.find((o) => looseNorm(o) === lv)
  if (loose) return loose

  // 4. substring, but only for values long enough not to collide by accident
  if (v.length >= 4) {
    const partial = options.find((o) => looseNorm(o).includes(lv) || lv.includes(looseNorm(o)))
    if (partial) return partial
  }

  // 5. give up and keep what they wrote — the select renders it as an extra option
  return value
}

/** Accepts 2026-11-01, 11/1/2026, 11/1, "Nov 1 2026", "Nov 1". */
export function parseDateish(value) {
  if (!value) return ''
  const v = value.trim()

  // Already a calendar date. Rebuild from parts rather than via Date(): a bare
  // "2026-11-01" is parsed as UTC midnight and would shift a day in the US.
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return iso(+m[1], +m[2], +m[3])

  const cycleYear = defaultCycleYear()

  m = v.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/)
  if (m) {
    const month = +m[1]
    const day = +m[2]
    let year = m[3] ? +m[3] : guessYearForMonth(month, cycleYear)
    if (year < 100) year += 2000
    return iso(year, month, day)
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  m = v.match(/^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?$/i)
  if (m) {
    const idx = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase())
    if (idx >= 0) {
      const month = idx + 1
      const year = m[3] ? +m[3] : guessYearForMonth(month, cycleYear)
      return iso(year, month, +m[2])
    }
  }

  const parsed = new Date(v)
  if (!Number.isNaN(parsed.getTime())) return toLocalIso(parsed)
  return ''
}

function iso(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** The fall in which the current application cycle's deadlines start. */
function defaultCycleYear() {
  const now = new Date()
  // Deadlines from Jan–Jul belong to the cycle that opened the previous August.
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1
}

/** Aug–Dec => cycle year; Jan–Jul => year after. */
function guessYearForMonth(month, cycleYear) {
  return month >= 8 ? cycleYear : cycleYear + 1
}

/* --------------------------- deadline prose --------------------------- */

const MONTH_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/gi
const NUMERIC_RE = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g

/** Which round buckets a label like "(ED I/EA)" or "priority" refers to. */
function roundsInLabel(label) {
  const out = new Set()
  const L = label || ''
  if (/\bED\s*(?:I{1,2}|[12])?\b/i.test(L) && !/\bREA\b/i.test(L.replace(/\bED\b/gi, ''))) {
    if (/\bED\b|\bED\s*I\b|\bEDI\b|\bED\s*II\b|\bEDII\b|\bED\s*[12]\b/i.test(L)) out.add('edDeadline')
  }
  if (/\bSCEA\b|\bREA\b/i.test(L)) out.add('eaDeadline')
  // Plain "EA" — but REA/SCEA already handled, and don't let them re-trigger.
  if (/\bEA\b/i.test(L.replace(/\bREA\b|\bSCEA\b/gi, ''))) out.add('eaDeadline')
  if (/\bRD\b|\bRA\b|regular/i.test(L)) out.add('rdDeadline')
  if (/priorit/i.test(L)) out.add('eaDeadline')
  if (/rolling/i.test(L)) out.add('eaDeadline')
  return out
}

/**
 * Split a published-deadline cell into per-round dates.
 *
 * Real inputs this handles:
 *   "Nov 1 (ED) / Jan 5 (RD)"          -> ed Nov 1,  rd Jan 5
 *   "Nov 1 (ED/EA) / Feb 1 (RD & ...)" -> ed+ea Nov 1, rd Feb 1
 *   "Nov 1 priority"                   -> ea Nov 1
 *   "Regular Decision only (~Jan 5)"   -> rd Jan 5
 *   "Nov 1 (EA) / Jan 4 (RA)"          -> ea Nov 1, rd Jan 4   (MIT Regular Action)
 *   "Nov 30"                           -> deadline Nov 30      (untagged)
 *   "Varies by school"                 -> nothing, text preserved in deadlineRaw
 *
 * Each date takes the label from the text around it: whatever follows it up to
 * the next date, plus any words before it (for "Regular Decision only (~Jan 5)"
 * and "Priority Dec 1", where the tag leads).
 */
export function splitDeadlineText(text) {
  const out = {}
  if (!text) return out

  const hits = []
  for (const re of [MONTH_RE, NUMERIC_RE]) {
    re.lastIndex = 0
    for (const m of text.matchAll(re)) {
      const iso = parseDateish(m[0])
      if (iso) hits.push({ iso, start: m.index, end: m.index + m[0].length })
    }
  }
  if (!hits.length) return out
  hits.sort((a, b) => a.start - b.start)

  hits.forEach((hit, i) => {
    const before = text.slice(i === 0 ? 0 : hits[i - 1].end, hit.start)
    const after = text.slice(hit.end, i + 1 < hits.length ? hits[i + 1].start : text.length)
    const buckets = roundsInLabel(`${before} ${after}`)

    if (!buckets.size) {
      // Untagged. A lone date is the single deadline; if there are several and
      // only some are tagged, don't invent a round for the rest.
      if (hits.length === 1) out.deadline = hit.iso
      return
    }
    for (const b of buckets) {
      // Keep the earliest if a bucket is hit twice.
      if (!out[b] || hit.iso < out[b]) out[b] = hit.iso
    }
  })

  return out
}

/* ------------------------------ essays text ------------------------------ */

/** "Why us? (250) [Drafting]; Adversity (500)" -> essay objects */
export function parseEssaysCell(text, defaultType = 'Supplemental') {
  if (!text) return []
  return text
    .split(/[;\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((chunk) => {
      const status = chunk.match(/\[([^\]]+)\]/)
      const words = chunk.match(/\((\d+)\s*(?:words?|w)?\)/i)
      const label = chunk
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\((\d+)\s*(?:words?|w)?\)/i, '')
        .trim()
      return blankEssay({
        label: label || chunk,
        type: defaultType,
        wordLimit: words ? words[1] : '',
        status: status ? matchOption(['Not started', 'Outlining', 'Drafting', 'Revising', 'Done'], status[1]) : 'Not started',
      })
    })
}

export function essaysToCell(essays = []) {
  return essays
    .map((e) => `${e.label}${e.wordLimit ? ` (${e.wordLimit}w)` : ''} [${e.status}]`)
    .join('; ')
}

/* ------------------------------- importing ------------------------------- */

/**
 * @param rows   parsed rows including the header row
 * @param mapping array of field keys (or '') aligned to header columns
 */
export function rowsToColleges(rows, mapping) {
  const [, ...body] = rows
  const out = []

  for (const row of body) {
    const college = blankCollege()
    let sawSomething = false

    mapping.forEach((key, col) => {
      if (!key) return
      const raw = row[col]
      if (raw === undefined || raw === '') return

      if (key === 'essays') {
        college.essays.push(...parseEssaysCell(raw, 'BS/MD Program'))
        sawSomething = true
        return
      }
      const field = FIELD_BY_KEY[key]
      if (!field) return
      college[key] = coerceValue(field, raw)
      sawSomething = true
    })

    if (!sawSomething) continue

    // A row is only a college if it has a college name.
    //
    // Spreadsheets are full of trailing rows that LOOK empty but carry a
    // leftover checkbox value ("FALSE") in one column — enough to look like
    // data, not enough to be a college. Naming those "(unnamed)" silently
    // padded the list with dozens of phantom rows that then skewed every
    // dashboard count. Skip them instead.
    if (!String(college.name || '').trim()) continue

    // Expand the prose deadline cell into per-round dates. Explicit per-round
    // columns, if the sheet had them, always win over anything parsed here.
    if (college.deadlineRaw) {
      const split = splitDeadlineText(college.deadlineRaw)
      for (const [k, v] of Object.entries(split)) {
        if (!college[k]) college[k] = v
      }
    }

    college.id = newId()
    out.push(college)
  }
  return out
}

/** Normalized key for spotting the same college imported twice. */
export function collegeKey(c) {
  return looseNorm(`${c.name || ''}|${c.bsmdProgramName || ''}`)
}

/* ------------------------------- exporting ------------------------------- */

export function collegesToCsv(colleges) {
  const headers = [...FIELDS.map((f) => f.label), 'Essays']
  const lines = [headers.map(csvCell).join(',')]

  for (const c of colleges) {
    const row = FIELDS.map((f) => {
      const v = c[f.key]
      if (f.type === 'bool') return v ? 'Yes' : 'No'
      return v ?? ''
    })
    row.push(essaysToCell(c.essays))
    lines.push(row.map(csvCell).join(','))
  }
  return lines.join('\n')
}

function csvCell(value) {
  const s = String(value ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function downloadCsv(colleges) {
  const blob = new Blob(['﻿' + collegesToCsv(colleges)], { type: 'text/csv;charset=utf-8' })
  triggerDownload(blob, `college-applications-${todayStamp()}.csv`)
}
