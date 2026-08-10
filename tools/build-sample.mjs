/**
 * Generate public/sample-data.json — the optional demo dataset for the public
 * site.  node tools/build-sample.mjs
 *
 * Written from scratch from publicly published information. It deliberately
 * copies NOTHING from data/: no tiers, no intended major, no essay progress.
 * Tier is left blank because "is this a reach for me?" is personal to whoever
 * is looking.
 *
 * Deadlines: only Brown's are marked verified, because Brown's are the only
 * ones actually read off the institution's own page during this work
 * (admission.brown.edu/first-year). Everything else ships UNVERIFIED and shows
 * the ⚠ badge, which is the honest default for a public tool.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { blankCollege, blankEssay } from '../src/data/schema.js'

const E = (label, type, wordLimit = '', prompt = '') =>
  blankEssay({ label, type, wordLimit: String(wordLimit || ''), prompt })

const PS = (words = 650) => E('Personal statement', 'Personal Statement', words)

const SAMPLE = [
  {
    name: 'Brown University',
    category: 'Direct Med Program',
    platform: 'Common App',
    major: 'Undecided',
    bsmdAvailable: true,
    bsmdProgramName: 'PLME (Program in Liberal Medical Education)',
    programLength: '8 years',
    seatsAvailable: '~50 enrolled per year',
    mcatRequirement: 'Not stated on the program page — verify',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails:
      'Brown-specific essays required of all applicants, plus additional PLME-specific essays on motivation for medicine and fit with the program.',
    essayTiming:
      'One step. There is no separate PLME application — you indicate interest within the Common App and the extra PLME essays are answered in that same submission.',
    interviewRequired: 'No',
    edDeadline: '2026-11-01',
    rdDeadline: '2027-01-05',
    deadlineRaw: 'Nov 1 (ED) / Jan 5 (RD)',
    officialUrl: 'https://admission.brown.edu/first-year',
    datesVerified: true,
    verifiedOn: '2026-08-09',
    notes:
      'Deadlines read directly from admission.brown.edu/first-year. Note RD is January 5, not January 1 — a common mistake.',
    essays: [
      PS(),
      E('Brown essay 1', 'Supplemental', 250),
      E('Brown essay 2', 'Supplemental', 250),
      E('Brown essay 3', 'Supplemental', 250),
      E('Brown short answer 1', 'Supplemental'),
      E('Brown short answer 2', 'Supplemental'),
      E('Brown short answer 3', 'Supplemental'),
      E('PLME — motivation for medicine', 'BS/MD Program', 500),
      E('PLME — fit with PLME', 'BS/MD Program', 250),
    ],
  },
  {
    name: 'Princeton University',
    category: 'Regular',
    platform: 'Common App',
    major: 'Undecided',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails:
      'One academic prompt (A.B. or B.S.E.), two "Your Voice" essays, and three 50-word "More About You" questions. A graded written paper is also required.',
    essayTiming:
      'One step — all Princeton-specific questions are answered inside the Common App before submitting.',
    interviewRequired: 'No',
    deadlineRaw: 'Nov 1 (SCEA) / Jan 1 (RD)',
    eaDeadline: '2026-11-01',
    rdDeadline: '2027-01-01',
    officialUrl: 'https://admission.princeton.edu/apply/princeton-specific-questions',
    notes:
      'Essay prompts and word limits below are the stated 2026-27 questions from Princeton’s own page. Princeton also requires a graded written paper — that is a document, not an essay, so it is not in the list below.',
    essays: [
      PS(),
      E('Academic prompt (A.B. or B.S.E. — answer one)', 'Supplemental', 250,
        'A.B.: what academic areas most pique your curiosity, and how do Princeton’s programs suit those interests? B.S.E.: why engineering at Princeton?'),
      E('Your Voice — lived experience', 'Supplemental', 500,
        'Reflect on how your lived experiences will shape the conversations you have on campus. Stated limit is 400-500 words.'),
      E('Your Voice — service and civic engagement', 'Supplemental', 250,
        'How does your own story intersect with Princeton’s commitment to service and civic engagement?'),
      E('More About You — a new skill', 'Supplemental', 50,
        'What is a new skill you would like to learn in college?'),
      E('More About You — what brings you joy', 'Supplemental', 50, 'What brings you joy?'),
      E('More About You — soundtrack', 'Supplemental', 50,
        'What song represents the soundtrack of your life at this moment?'),
    ],
  },
  {
    name: 'Case Western Reserve University',
    category: 'Direct Med Program',
    platform: 'Coalition App',
    major: 'Undecided',
    bsmdAvailable: true,
    bsmdProgramName: 'Pre-Professional Scholars Program (PPSP)',
    programLength: '8 years',
    seatsAvailable: 'Small cohort — verify current figure',
    mcatRequirement: 'Verify on the program page',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails:
      'No general "why us" supplement for regular admission, but PPSP applicants answer additional required essays about their commitment to medicine.',
    essayTiming:
      'One step — PPSP interest and its extra essays are handled inside the same Common App / Coalition submission.',
    interviewRequired: 'Yes (PPSP finalist interview)',
    deadlineRaw: 'Nov 1 (ED I) / Dec 1 (PPSP priority)',
    edDeadline: '2026-11-01',
    bsmdDeadline: '2026-12-01',
    essays: [
      PS(),
      E('PPSP — commitment to medicine', 'BS/MD Program', 750),
      E('PPSP — second required essay', 'BS/MD Program', 500),
    ],
  },
  {
    name: 'Drexel University',
    category: 'Direct Med Program',
    platform: 'Common App',
    major: 'Pre-Medicine',
    bsmdAvailable: true,
    bsmdProgramName: 'Drexel BS/MD (with Drexel College of Medicine)',
    programLength: '8 years',
    mcatRequirement: 'Verify on the program page',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails: 'College of Medicine supplemental essay on why you want the joint program.',
    essayTiming:
      'TWO STEP — the separate portal holding the College of Medicine supplement does not open until roughly two days AFTER you submit your Common App. A separate processing fee applies. Do not assume you can finish everything in one sitting.',
    interviewRequired: 'Yes (for selected applicants)',
    deadlineRaw: 'Common App by Nov 15 (ED/EA); College of Medicine supplement also due Nov 15',
    edDeadline: '2026-11-15',
    eaDeadline: '2026-11-15',
    bsmdDeadline: '2026-11-15',
    notes:
      'Good example of why the "Essay Submission Mechanics" field exists: the secondary unlocks only after you submit, so a Nov 15 deadline really means submitting well before Nov 13.',
    essays: [
      PS(),
      E('College of Medicine supplemental — why this joint program', 'BS/MD Program', 500),
    ],
  },
  {
    name: 'Harvard University',
    category: 'Regular',
    platform: 'Common App',
    major: 'Undecided',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails: 'Several required short essays of roughly 150 words each.',
    essayTiming: 'One step — everything is inside the Common App.',
    interviewRequired: 'Sometimes (alumni interview, not guaranteed)',
    deadlineRaw: 'Nov 1 (REA) / Jan 1 (RD)',
    eaDeadline: '2026-11-01',
    rdDeadline: '2027-01-01',
    essays: [
      PS(),
      E('Harvard short essay 1', 'Supplemental', 150),
      E('Harvard short essay 2', 'Supplemental', 150),
      E('Harvard short essay 3', 'Supplemental', 150),
      E('Harvard short essay 4', 'Supplemental', 150),
      E('Harvard short essay 5', 'Supplemental', 150),
    ],
  },
  {
    name: 'University of California (all campuses)',
    category: 'Regular',
    platform: 'UC Application',
    major: 'Undecided',
    personalStatementRequired: false,
    psDetails: 'The UC application does not use the Common App or a traditional personal statement.',
    supplementsRequired: true,
    suppDetails: 'Four of eight Personal Insight Questions, 350 words each.',
    essayTiming: 'One step — PIQs are answered inside the UC application.',
    interviewRequired: 'No',
    deadlineRaw: 'Nov 30',
    deadline: '2026-11-30',
    essays: [
      E('Personal Insight Question 1', 'Supplemental', 350),
      E('Personal Insight Question 2', 'Supplemental', 350),
      E('Personal Insight Question 3', 'Supplemental', 350),
      E('Personal Insight Question 4', 'Supplemental', 350),
    ],
  },
  {
    name: 'The Ohio State University',
    category: 'Regular',
    platform: 'Common App',
    major: 'Undecided',
    personalStatementRequired: true,
    supplementsRequired: true,
    suppDetails: 'One required short essay.',
    essayTiming: 'One step.',
    interviewRequired: 'No',
    deadlineRaw: 'Rolling / Nov 1 priority',
    eaDeadline: '2026-11-01',
    essays: [PS(), E('Ohio State short essay', 'Supplemental', 250)],
  },
  {
    name: 'Example State University (rolling admission)',
    category: 'Regular',
    platform: 'School Portal',
    major: 'Undecided',
    personalStatementRequired: true,
    supplementsRequired: false,
    suppDetails: 'No supplement beyond the main essay.',
    essayTiming: 'One step.',
    interviewRequired: 'No',
    deadlineRaw: 'Rolling',
    notes:
      'A placeholder row showing a school with no fixed deadline. Delete it, or edit it into a real school of your own.',
    essays: [PS()],
  },
]

const out = SAMPLE.map((spec) => {
  const c = blankCollege()
  Object.assign(c, spec)
  // Tier is personal to the applicant, so the sample never asserts one.
  c.tier = ''
  c.status = 'Not started'
  c.essaysWritten = false
  if (!('datesVerified' in spec)) {
    c.datesVerified = false
    c.verifiedOn = ''
  }
  c.essays = (spec.essays || []).map((e) => ({ ...e, status: 'Not started' }))
  return c
})

mkdirSync(new URL('../public/', import.meta.url), { recursive: true })
writeFileSync(new URL('../public/sample-data.json', import.meta.url), JSON.stringify(out, null, 2))

const essays = out.reduce((n, c) => n + c.essays.length, 0)
const words = out.reduce(
  (n, c) => n + c.essays.reduce((m, e) => m + (Number(e.wordLimit) || 0), 0),
  0
)
console.log(`public/sample-data.json — ${out.length} colleges, ${essays} essays, ~${words.toLocaleString()} words`)
console.log(`verified deadlines: ${out.filter((c) => c.datesVerified).length}/${out.length} (rest show the Unverified badge)`)
console.log(`tiers asserted: ${out.filter((c) => c.tier).length} (must be 0)`)
