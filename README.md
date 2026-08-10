# College Application Tracker

A local-first tracker for college applications, built for a mixed list of
direct-medical (BS/MD/BS/DO) and traditional pre-med applications.

## Running it

```bash
cd college-tracker
npm install
npm run dev
```

Opens at http://localhost:5173.

## Where your data lives

Everything is stored in your **browser's localStorage** on this machine — nothing
is uploaded anywhere. That means:

- Clearing site data / "clear browsing data" for localhost will wipe it.
- It does not sync to your phone or another laptop.
- **Use the `Backup` button regularly.** It downloads a `.json` file with
  everything (including essay prompts and statuses); `Restore` loads it back.

`Export CSV` produces a spreadsheet-friendly file for sharing with a counselor or
parent — it flattens essays into one column, so use `Backup` for real backups.

## Importing your Google Sheet

1. In Google Sheets, select your rows **including the header row** and press Ctrl+C
   (or `File → Download → CSV`).
2. Click **Import**, paste, then **Next: map columns**.
3. Column headers are auto-matched against a large alias list — `Reach/Target/Safety`,
   `ED/EA/RD`, `Supps`, `Seats`, `MCAT Required?`, etc. Fix anything mismatched with
   the dropdowns, then **Import**.

Forgiving about formats:

| Column type | Accepts |
|---|---|
| Dates | `2026-11-01`, `11/1/2026`, `11/1`, `Nov 1`, `November 1, 2026` |
| Yes/No | `Yes`, `Y`, `TRUE`, `1`, `x`, `✓`, `Required` → checked |
| Round | `ED`, `ED II`, `EA`, `REA`, `SCEA`, `RD`, `Rolling` |
| Category | `BS/MD`, `BSMD`, `BS/DO`, `pre-med`, `traditional` |
| Essays | `Why us? (250) [Drafting]; Adversity (500)` |

A bare `11/1` with no year is resolved against the current application cycle:
Aug–Dec belongs to this fall, Jan–Jul to next spring.

## What it tracks

**Basics** — college, category (BS/MD · BS/DO · traditional pre-med), tier
(reach/target/safety), application platform (Common App, Coalition, institutional,
UC, ApplyTexas), major, location, portal URL.

**BS/MD program** — program name, length in years, seats available, partner medical
school, retention conditions.

**Requirements** — MCAT requirement (six-way, plus a details field for minimum
scores), personal statement required, supplemental essays required, SAT/ACT policy,
letters of rec, interview.

**Timing** — decision round (ED / ED II / EA / REA-SCEA / RD / Rolling), application
deadline, separate BS/MD program deadline, planned submission date, actual
submission date, decision release date.

**Admitted student stats** — average GPA, SAT, ACT, acceptance rate, free-text notes.

**Tracking** — status, application fee, fee waiver, notes, and a per-essay list with
type, word limit, prompt text and status (Not started → Outlining → Drafting →
Revising → Done).

## The three views

- **Dashboard** — submitted vs. remaining, average completion, next deadline, essay
  word count still to write, overdue warnings, and distribution bars by tier, round,
  platform and status.
- **All applications** — one wide sortable table with inline editing. The college
  name column stays pinned while you scroll sideways. Filter by category, tier,
  platform, round, status, or free-text search across names, majors and essay titles.
- **Timeline** — every dated obligation grouped by month: application deadlines,
  BS/MD deadlines, planned submissions, decision dates.

Click any college name (or a dashboard/timeline row) to open the full detail panel
with all fields and the essay checklist. `Esc` closes it.

Progress percentages count only what you marked as required: personal statement,
supplemental essays, BS/MD essays, and submission. A college with no requirements
checked reads 0% until submitted.

## Adding a field

`src/data/schema.js` is the single source of truth. Add an entry to `FIELDS` with a
`key`, `label`, `type` (`text` · `multiline` · `url` · `number` · `date` · `select` ·
`bool`), and `group`, and it appears in the detail panel, CSV export and import
mapper automatically. Add `table: true` to give it a table column, and
`bsmdOnly: true` to show it only for direct-med programs.

## Verifying deadlines against official pages

Every date starts **unverified**. A deadline you typed or imported shows a
`⚠ Unverified` badge next to it until you open the college's own deadline page,
confirm it, and tick **"Deadlines checked on official site?"** in the detail
panel's Timing section (there's a one-click button that also stamps the date you
checked). Put the official page in the `Official Deadline Page` field and the
panel gives you a direct link out.

This matters more than it sounds. Brown's Regular Decision deadline is
**January 5**, not the January 1 that most people assume — the badge exists so a
remembered date can never sit in the table looking like a confirmed one.

`tools/` has two helpers for reading official pages from the terminal:

```bash
node tools/fetchtext.mjs <url> [filterRegex]   # page as readable text
node tools/links.mjs <url> [filterRegex]       # all links, to find the right page
```

For example:

```bash
node tools/fetchtext.mjs https://admission.brown.edu/first-year "deadline|nov|jan"
node tools/links.mjs https://admission.brown.edu "deadline|apply"
```

Program pages move constantly, so `links.mjs` is usually how you find the current
URL before `fetchtext.mjs` reads it.

## Notes

- Colors come from a palette validated for colorblind separation and contrast in
  both light and dark mode. Tier uses a single-hue ordinal ramp (it's ordered);
  round and platform use fixed categorical slots so filtering never repaints them.
- Theme button cycles system → light → dark.
- The table prints cleanly (Ctrl+P) with the chrome hidden.
