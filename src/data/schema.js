// Single source of truth for the shape of a college application record.
// Everything else (table columns, detail panel, CSV import/export) is generated
// from FIELDS, so adding a field here makes it show up everywhere.

// Your sheet's own vocabulary. isBsmd() keys off "Direct Med".
export const CATEGORIES = [
  'Direct Med Program',
  'Direct Med Program (BS/DO)',
  'Regular',
  'Other',
]

export const TIERS = ['Reach', 'Target', 'Safety', 'Undetermined']

export const PLATFORMS = [
  'Common App',
  'Coalition App',
  'School Portal',
  'UC Application',
  'ApplyTexas',
  'Mixed / Varies by campus',
]

export const ROUNDS = [
  'Early Decision',
  'Early Decision II',
  'Early Action',
  'Restrictive / Single-Choice EA',
  'Regular Decision',
  'Rolling',
]

export const MCAT_REQS = [
  'Not required',
  'Not required — guaranteed seat',
  'Required — minimum score',
  'Required — no minimum',
  'Required only if GPA below threshold',
  'Unknown / TBD',
]

export const STATUSES = [
  'Not started',
  'In progress',
  'Ready to submit',
  'Submitted',
  'Interview invite',
  'Accepted',
  'Waitlisted',
  'Deferred',
  'Rejected',
  'Withdrawn',
]

export const ESSAY_STATUSES = ['Not started', 'Outlining', 'Drafting', 'Revising', 'Done']

export const ESSAY_TYPES = ['Personal Statement', 'Supplemental', 'BS/MD Program']

export const FIELD_GROUPS = [
  'Basics',
  'BS/MD Program',
  'Requirements',
  'Timing',
  'Admitted Student Stats',
  'Tracking',
]

/**
 * type: text | multiline | url | number | date | select | bool
 * group: which section of the detail panel it lives in
 * table: show as a default table column
 * bsmdOnly: only render when category is a direct-med program
 */
export const FIELDS = [
  // ---- Basics ----
  { key: 'name', label: 'College', type: 'text', group: 'Basics', table: true, required: true },
  { key: 'category', label: 'Category', type: 'select', options: CATEGORIES, group: 'Basics', table: true },
  { key: 'tier', label: 'Tier', type: 'select', options: TIERS, group: 'Basics', table: true },
  { key: 'platform', label: 'Application Platform', type: 'select', options: PLATFORMS, group: 'Basics', table: true },
  { key: 'major', label: 'Major', type: 'text', group: 'Basics', table: true },
  { key: 'minor', label: 'Minor', type: 'text', group: 'Basics' },
  { key: 'location', label: 'Location', type: 'text', group: 'Basics' },
  { key: 'portalUrl', label: 'Applicant Portal URL', type: 'url', group: 'Basics' },
  { key: 'officialUrl', label: 'Official Deadline Page', type: 'url', group: 'Basics' },

  // ---- BS/MD program ----
  { key: 'bsmdAvailable', label: 'BS/MD Available?', type: 'bool', group: 'BS/MD Program' },
  { key: 'bsmdProgramName', label: 'BS/MD Program Name', type: 'text', group: 'BS/MD Program', table: true, bsmdOnly: true },
  // Text, not number: real values are "8 years", "7-8 years",
  // "6-8 years (track-dependent)".
  { key: 'programLength', label: 'Program Length', type: 'text', group: 'BS/MD Program', table: true, bsmdOnly: true },
  // Text, not number: real values are "~70", "<10", "15 per campus",
  // "No seat limit", "105-110 (30-35 IL reserved)", "Not publicly published".
  { key: 'seatsAvailable', label: 'Seats Available', type: 'text', group: 'BS/MD Program', table: true, bsmdOnly: true },
  { key: 'medSchoolPartner', label: 'Partner Medical School', type: 'text', group: 'BS/MD Program', bsmdOnly: true },
  { key: 'bsmdNotes', label: 'Program Notes / Conditions', type: 'multiline', group: 'BS/MD Program', bsmdOnly: true },

  // ---- Requirements ----
  // Free text with MCAT_REQS offered as suggestions: real values mix score
  // thresholds ("508", "511-513"), percentiles ("80th percentile MCAT"),
  // and eligibility rules ("Engineering majors only").
  { key: 'mcatRequirement', label: 'MCAT Requirement', type: 'suggest', options: MCAT_REQS, group: 'Requirements', table: true },
  { key: 'personalStatementRequired', label: 'Personal Statement Required?', type: 'bool', group: 'Requirements', table: true },
  { key: 'psDetails', label: 'Personal Statement Details', type: 'multiline', group: 'Requirements' },
  { key: 'supplementsRequired', label: 'Supplemental Essays Required?', type: 'bool', group: 'Requirements', table: true },
  { key: 'suppDetails', label: 'Supplemental Essay Details', type: 'multiline', group: 'Requirements' },
  { key: 'testPolicy', label: 'SAT/ACT Policy', type: 'text', group: 'Requirements' },
  { key: 'recsRequired', label: 'Letters of Rec Required', type: 'text', group: 'Requirements' },
  // Text, not bool: real values carry conditions that a checkbox destroys —
  // "Yes (virtual interview for selected students)", "Possibly
  // (program-dependent)", "No formal interview reported".
  { key: 'interviewRequired', label: 'Interview Required?', type: 'text', group: 'Requirements' },

  // ---- Timing ----
  // Which round YOU are applying in. Drives which deadline below counts.
  { key: 'round', label: 'Applying In (Round)', type: 'select', options: ROUNDS, group: 'Timing', table: true },

  // Schools publish several deadlines at once ("Nov 1 (ED) / Jan 5 (RD)"), so
  // each round gets its own date instead of being flattened into one field.
  { key: 'edDeadline', label: 'ED / Early Deadline', type: 'date', group: 'Timing' },
  { key: 'eaDeadline', label: 'EA / Priority Deadline', type: 'date', group: 'Timing' },
  { key: 'rdDeadline', label: 'RD Deadline', type: 'date', group: 'Timing' },
  { key: 'bsmdDeadline', label: 'BS/MD Program Deadline', type: 'date', group: 'Timing', bsmdOnly: true },
  // For schools publishing a single untagged date ("Nov 30") or rolling admission.
  { key: 'deadline', label: 'Deadline (if only one / untagged)', type: 'date', group: 'Timing' },
  // The verbatim spreadsheet text, kept so nothing is lost in parsing.
  { key: 'deadlineRaw', label: 'Deadline (as published / raw text)', type: 'text', group: 'Timing', table: true },

  { key: 'plannedSubmission', label: 'Planned Submission Date', type: 'date', group: 'Timing', table: true },
  { key: 'submittedOn', label: 'Actually Submitted On', type: 'date', group: 'Timing' },
  { key: 'decisionDate', label: 'Decision Release Date', type: 'date', group: 'Timing' },

  // NOT a date. How and when the secondary/supplemental actually unlocks —
  // one-step (inside the Common App) vs. two-step (separate portal, sometimes
  // only after a screen). This is the thing that catches people out.
  { key: 'essayTiming', label: 'Essay Submission Mechanics (1-step vs 2-step)', type: 'multiline', group: 'Timing' },

  // ---- Admitted student stats ----
  { key: 'avgGpa', label: 'Avg GPA (admitted)', type: 'number', group: 'Admitted Student Stats', table: true },
  { key: 'avgSat', label: 'Avg SAT (admitted)', type: 'number', group: 'Admitted Student Stats', table: true },
  { key: 'avgAct', label: 'Avg ACT (admitted)', type: 'number', group: 'Admitted Student Stats' },
  { key: 'admitRate', label: 'Acceptance Rate (%)', type: 'number', group: 'Admitted Student Stats' },
  { key: 'statsNotes', label: 'Other Admit Stats / Notes', type: 'multiline', group: 'Admitted Student Stats' },

  // ---- Tracking ----
  { key: 'status', label: 'Status', type: 'select', options: STATUSES, group: 'Tracking', table: true },
  // Your sheet's "Completed" column: essays drafted from the school's prompts.
  // Deliberately NOT the same as Status — an essay being written doesn't mean
  // the application has been submitted.
  { key: 'essaysWritten', label: 'Essays written (from your sheet)', type: 'bool', group: 'Tracking' },
  // Provenance: a date is not trustworthy until it has been read off the
  // official page. Anything typed or imported starts unverified.
  { key: 'datesVerified', label: 'Deadlines checked on official site?', type: 'bool', group: 'Tracking' },
  { key: 'verifiedOn', label: 'Date checked', type: 'date', group: 'Tracking' },
  { key: 'appFee', label: 'Application Fee ($)', type: 'number', group: 'Tracking' },
  { key: 'feeWaiver', label: 'Fee Waiver Applied?', type: 'bool', group: 'Tracking' },
  { key: 'notes', label: 'Notes', type: 'multiline', group: 'Tracking' },
]

export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f]))

export const isBsmd = (college) =>
  typeof college?.category === 'string' && college.category.includes('Direct Med')

let idCounter = 0
export function newId() {
  idCounter += 1
  return `c_${Date.now().toString(36)}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`
}

export function blankEssay(overrides = {}) {
  return {
    id: newId(),
    label: '',
    type: 'Supplemental',
    wordLimit: '',
    status: 'Not started',
    prompt: '',
    ...overrides,
  }
}

export function blankCollege(overrides = {}) {
  const base = {
    id: newId(),
    essays: [],
  }
  for (const f of FIELDS) {
    if (f.type === 'bool') base[f.key] = false
    else base[f.key] = ''
  }
  base.category = 'Regular'
  base.tier = 'Target'
  base.platform = 'Common App'
  base.round = ''
  base.mcatRequirement = ''
  base.status = 'Not started'
  base.personalStatementRequired = true
  return { ...base, ...overrides }
}

/** Fill in any fields missing from an older/imported record. */
export function normalizeCollege(raw) {
  const filled = blankCollege()
  const out = { ...filled, ...raw }
  out.id = raw.id || newId()
  out.essays = Array.isArray(raw.essays)
    ? raw.essays.map((e) => ({ ...blankEssay(), ...e, id: e.id || newId() }))
    : []
  return out
}
