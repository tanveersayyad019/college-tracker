/**
 * Convert data/my-sheet.tsv into a tracker backup you can load with Restore.
 *
 *   node tools/import-sheet.mjs            # writes data/my-colleges.json
 *   node tools/import-sheet.mjs --report   # also print a per-row audit
 *
 * The two long boilerplate paragraphs in the "Essay Submission Timing" column
 * are stored as {{VARIES}} / {{ONESTEP}} tokens and expanded here, so the TSV
 * stays readable.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseDelimited, guessField, rowsToColleges } from '../src/data/csv.js'
import { effectiveDeadline, summarize } from '../src/lib/derive.js'
import { isBsmd, blankEssay } from '../src/data/schema.js'
import { ESSAY_PLAN, PERSONAL_STATEMENT_WORDS } from '../data/essay-plan.js'

const TYPE_NAMES = { P: 'Personal Statement', S: 'Supplemental', B: 'BS/MD Program' }
const UNCONFIRMED_NOTE =
  'Count or word limit UNCONFIRMED — your sheet described this vaguely. Check the school’s own essay list and correct it.'

/** Parse one plan string into essay objects. */
function parsePlan(spec) {
  if (!spec || !spec.trim()) return []
  const out = []

  for (const chunk of spec.split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = /^([PSB]):(.+)$/.exec(chunk)
    if (!m) throw new Error(`bad essay spec (needs P:/S:/B: prefix): "${chunk}"`)
    const type = TYPE_NAMES[m[1]]
    let body = m[2].trim()

    const unconfirmed = /!u\b/.test(body)
    body = body.replace(/!u\b/g, '').trim()

    let words = ''
    const w = /@(\d+)\s*$/.exec(body)
    if (w) {
      words = w[1]
      body = body.slice(0, w.index).trim()
    }

    let count = 1
    const c = /[×x]\s*(\d+)\s*$/.exec(body)
    if (c) {
      count = Number(c[1])
      body = body.slice(0, c.index).trim()
    }

    for (let i = 1; i <= count; i++) {
      out.push(
        blankEssay({
          label: count > 1 ? `${body} ${i}` : body,
          type,
          wordLimit: words,
          prompt: unconfirmed ? UNCONFIRMED_NOTE : '',
        })
      )
    }
  }
  return out
}

/** Attach the planned essays to a college, with status from "essays written". */
function attachEssays(college) {
  if (!(college.name in ESSAY_PLAN)) return { matched: false, added: 0, unconfirmed: 0 }

  const essays = parsePlan(ESSAY_PLAN[college.name])

  // Auto-add the personal statement unless the plan already names one.
  if (college.personalStatementRequired && !essays.some((e) => e.type === 'Personal Statement')) {
    essays.unshift(
      blankEssay({
        label: 'Personal statement',
        type: 'Personal Statement',
        wordLimit: String(PERSONAL_STATEMENT_WORDS),
      })
    )
  }

  // TRUE in the sheet's Completed column = you already wrote these.
  const status = college.essaysWritten ? 'Done' : 'Not started'
  for (const e of essays) e.status = status

  college.essays = essays
  return {
    matched: true,
    added: essays.length,
    unconfirmed: essays.filter((e) => e.prompt === UNCONFIRMED_NOTE).length,
  }
}

const TOKENS = {
  '{{VARIES}}':
    'Likely two-step, but the exact trigger varies by school (unverified for this program specifically) — in programs I directly checked, this ranges from a portal that opens automatically ~2 days after your main application (e.g., Drexel), to an essay only sent after your file passes an initial screen, which can be weeks later (e.g., GW BA/MD) — while a couple of well-known BS/MD programs (e.g., Brown PLME, Case Western PPSP) turned out to need NO separate portal at all, since their extra essays are answered within the same Common App/Coalition submission. Don’t assume — check this specific program’s own admissions FAQ for how and when its supplemental/secondary application is released.',
  '{{ONESTEP}}':
    'One-step — all essays (personal statement + supplements/PIQs) are completed within the same application (Common App, Coalition App, UC application, or MIT’s own portal) before you hit submit. There’s no separate portal or waiting period.',
}

const root = new URL('..', import.meta.url)
let raw = readFileSync(new URL('data/my-sheet.tsv', root), 'utf8')
for (const [token, full] of Object.entries(TOKENS)) raw = raw.split(token).join(full)

const rows = parseDelimited(raw, '\t')
const mapping = rows[0].map(guessField)

console.log(`Columns: ${rows[0].length}   Data rows: ${rows.length - 1}\n`)
console.log('--- COLUMN MAPPING ---')
rows[0].forEach((h, i) => {
  const flag = mapping[i] ? '   ' : '!! '
  console.log(`${flag}${h.padEnd(32)} -> ${mapping[i] || 'SKIPPED'}`)
})

const colleges = rowsToColleges(rows, mapping)

// Nothing here was read off an official page, so nothing is marked verified.
for (const c of colleges) {
  c.datesVerified = false
  c.verifiedOn = ''
}

// Expand each school's essay prose into individually trackable essays.
let essayTotal = 0
let unconfirmedTotal = 0
const unplanned = []
for (const c of colleges) {
  const r = attachEssays(c)
  if (!r.matched) unplanned.push(c.name)
  essayTotal += r.added
  unconfirmedTotal += r.unconfirmed
}

// Any name in the plan that no longer matches a college is a typo, not a no-op.
const collegeNames = new Set(colleges.map((c) => c.name))
const orphanPlans = Object.keys(ESSAY_PLAN).filter((n) => !collegeNames.has(n))

const outPath = new URL('data/my-colleges.json', root)
writeFileSync(outPath, JSON.stringify(colleges, null, 2))

console.log(`\n--- RESULT ---`)
console.log(`Parsed ${colleges.length} colleges -> data/my-colleges.json`)

const noDeadline = colleges.filter((c) => !effectiveDeadline(c))
const bsmd = colleges.filter(isBsmd)
const s = summarize(colleges)
console.log(`Direct-med programs: ${bsmd.length}   Regular: ${colleges.length - bsmd.length}`)
console.log(`Tiers:`, s.byTier)
console.log(`Platforms:`, s.byPlatform)
console.log(`\nNo parseable deadline (${noDeadline.length}) — these need a real date:`)
for (const c of noDeadline) console.log(`   ${c.name.padEnd(46)} raw: "${c.deadlineRaw}"`)

console.log(`\n--- ESSAYS ---`)
console.log(`Total essays generated : ${essayTotal}`)
console.log(`  of which unconfirmed : ${unconfirmedTotal}  (your sheet was vague; treat total as a floor)`)
console.log(`Marked Done (already written) : ${s.essayDone}`)
console.log(`Still to write                : ${s.essayTotal - s.essayDone}`)
console.log(`Words already written  : ~${(s.essayWords - s.essayWordsRemaining).toLocaleString()}`)
console.log(`Words still to write   : ~${s.essayWordsRemaining.toLocaleString()}`)
console.log(`  (word totals only count essays where a limit is known)`)
if (unplanned.length) {
  console.log(`\n!! ${unplanned.length} college(s) have NO essay plan — add them to data/essay-plan.js:`)
  for (const n of unplanned) console.log(`   ${n}`)
}
if (orphanPlans.length) {
  console.log(`\n!! ${orphanPlans.length} plan key(s) match no college (name typo?):`)
  for (const n of orphanPlans) console.log(`   ${n}`)
}

const heaviest = [...colleges]
  .filter((c) => c.essays.some((e) => e.status !== 'Done'))
  .sort((a, b) => b.essays.length - a.essays.length)
  .slice(0, 8)
console.log(`\nHeaviest remaining essay loads:`)
for (const c of heaviest) {
  const words = c.essays.reduce((t, e) => t + (Number(e.wordLimit) || 0), 0)
  console.log(`   ${c.name.slice(0, 44).padEnd(46)} ${String(c.essays.length).padStart(2)} essays  ~${words}w`)
}

if (process.argv.includes('--report')) {
  console.log('\n--- PER-ROW DEADLINE AUDIT ---')
  for (const c of colleges) {
    const parts = [
      c.edDeadline && `ED ${c.edDeadline}`,
      c.eaDeadline && `EA ${c.eaDeadline}`,
      c.rdDeadline && `RD ${c.rdDeadline}`,
      c.deadline && `single ${c.deadline}`,
    ].filter(Boolean)
    console.log(`${c.name.slice(0, 44).padEnd(46)} ${parts.join(' | ') || '(none)'}`)
    console.log(`${''.padEnd(46)} raw: ${c.deadlineRaw}`)
  }
  console.log('\n--- FIELD SPOT CHECK (first 3) ---')
  for (const c of colleges.slice(0, 3)) {
    console.log(`\n${c.name}`)
    for (const k of ['category', 'tier', 'platform', 'major', 'minor', 'bsmdAvailable',
      'bsmdProgramName', 'programLength', 'seatsAvailable', 'mcatRequirement',
      'personalStatementRequired', 'supplementsRequired', 'interviewRequired',
      'sheetCompleted', 'round']) {
      console.log(`   ${k.padEnd(28)} ${JSON.stringify(c[k])}`)
    }
    console.log(`   essayTiming (first 90)       ${JSON.stringify(String(c.essayTiming).slice(0, 90))}…`)
  }
}
