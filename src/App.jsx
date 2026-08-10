import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { blankCollege, normalizeCollege, newId } from './data/schema.js'
import { loadColleges, saveColleges, downloadJson } from './data/storage.js'
import { downloadCsv, collegeKey } from './data/csv.js'
import { filterColleges, sortColleges, summarize, effectiveDeadline } from './lib/derive.js'
import Dashboard from './components/Dashboard.jsx'
import Toolbar from './components/Toolbar.jsx'
import CollegeTable from './components/CollegeTable.jsx'
import Timeline from './components/Timeline.jsx'
import DetailPanel from './components/DetailPanel.jsx'
import ImportDialog from './components/ImportDialog.jsx'

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'table', label: 'All applications' },
  { id: 'timeline', label: 'Timeline' },
]

const EMPTY_FILTERS = {
  search: '', category: '', tier: '', platform: '', round: '', status: '', hideSubmitted: false,
}

const THEME_KEY = 'college-tracker:theme'

export default function App() {
  const [colleges, setColleges] = useState(() => loadColleges())
  const [tab, setTab] = useState('dashboard')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [sort, setSort] = useState({ key: 'effectiveDeadline', dir: 'asc' })
  const [openId, setOpenId] = useState(null)
  const [showImport, setShowImport] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'system')
  const [toast, setToast] = useState('')
  const restoreRef = useRef(null)

  /* ---------------------------- persistence ---------------------------- */
  useEffect(() => {
    saveColleges(colleges)
  }, [colleges])

  useEffect(() => {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  /* ------------------------------- edits ------------------------------- */
  const patchCollege = useCallback((id, patch) => {
    setColleges((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }, [])

  const addCollege = useCallback(() => {
    const fresh = blankCollege()
    setColleges((cs) => [fresh, ...cs])
    setTab('table')
    setOpenId(fresh.id)
  }, [])

  const duplicateCollege = useCallback((id) => {
    setColleges((cs) => {
      const src = cs.find((c) => c.id === id)
      if (!src) return cs
      const copy = {
        ...structuredClone(src),
        id: newId(),
        name: `${src.name} (copy)`,
        status: 'Not started',
        submittedOn: '',
      }
      copy.essays = (copy.essays || []).map((e) => ({ ...e, id: newId() }))
      const at = cs.findIndex((c) => c.id === id)
      return [...cs.slice(0, at + 1), copy, ...cs.slice(at + 1)]
    })
  }, [])

  // Side effects (confirm, toast) must stay OUT of the setState updater:
  // StrictMode double-invokes updaters in dev, which would prompt twice.
  const deleteCollege = useCallback(
    (id) => {
      const target = colleges.find((c) => c.id === id)
      if (!target) return
      if (!window.confirm(`Delete “${target.name || 'this application'}”? This can't be undone.`)) return
      setColleges((cs) => cs.filter((c) => c.id !== id))
      setOpenId((cur) => (cur === id ? null : cur))
    },
    [colleges]
  )

  const handleSort = useCallback((key) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }, [])

  /* ------------------------------ import ------------------------------ */
  const handleImport = (imported, mode) => {
    if (mode === 'replace') {
      setColleges(imported)
      setShowImport(false)
      setTab('table')
      setToast(`Replaced list with ${imported.length} colleges.`)
      return
    }
    // Appending the same sheet twice should not double the list.
    const seen = new Set(colleges.map(collegeKey))
    const fresh = imported.filter((c) => !seen.has(collegeKey(c)))
    const dupes = imported.length - fresh.length
    setColleges([...colleges, ...fresh])
    setToast(
      dupes
        ? `Added ${fresh.length}; skipped ${dupes} already in your list.`
        : `Added ${fresh.length} ${fresh.length === 1 ? 'college' : 'colleges'}.`
    )
    setShowImport(false)
    setTab('table')
  }

  /** Recover from a list polluted by repeated or malformed imports. */
  const cleanUp = useCallback(() => {
    const seen = new Set()
    const kept = []
    let unnamed = 0
    let dupes = 0
    for (const c of colleges) {
      if (!String(c.name || '').trim() || c.name === '(unnamed)') {
        unnamed++
        continue
      }
      const key = collegeKey(c)
      if (seen.has(key)) {
        dupes++
        continue
      }
      seen.add(key)
      kept.push(c)
    }
    if (!unnamed && !dupes) {
      setToast('Nothing to clean up — no unnamed rows or duplicates found.')
      return
    }
    if (
      !window.confirm(
        `Remove ${unnamed} unnamed row(s) and ${dupes} duplicate(s)?\n\n` +
          `${colleges.length} → ${kept.length} colleges.\n\n` +
          `Tip: hit Backup first if you want a copy of the current state.`
      )
    ) return
    setColleges(kept)
    setOpenId(null)
    setToast(`Cleaned up: ${colleges.length} → ${kept.length} colleges.`)
  }, [colleges])

  /** Optional demo data for first-time visitors. Never loaded automatically. */
  const loadSample = async () => {
    try {
      // BASE_URL keeps this correct whether the site is served from / or a
      // project subpath like /college-tracker/.
      const res = await fetch(`${import.meta.env.BASE_URL}sample-data.json`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const parsed = await res.json()
      if (!Array.isArray(parsed)) throw new Error('sample file is not a list')
      if (
        colleges.length &&
        !window.confirm(`Add ${parsed.length} sample colleges to your existing ${colleges.length}?`)
      ) return
      const fresh = parsed.map(normalizeCollege)
      setColleges((cs) => [...cs, ...fresh])
      setTab('table')
      setToast(`Loaded ${fresh.length} sample colleges — edit or delete them freely.`)
    } catch (err) {
      window.alert(`Could not load the sample data.\n\n${err.message}`)
    }
  }

  const handleRestore = async (file) => {
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (!Array.isArray(parsed)) throw new Error('not an array')
      if (
        colleges.length &&
        !window.confirm(`Replace your current ${colleges.length} applications with ${parsed.length} from this backup?`)
      ) return
      setColleges(parsed.map(normalizeCollege))
      setToast(`Restored ${parsed.length} applications from backup.`)
    } catch (err) {
      window.alert(`That file could not be read as a tracker backup.\n\n${err.message}`)
    } finally {
      if (restoreRef.current) restoreRef.current.value = ''
    }
  }

  /* ----------------------------- derived ----------------------------- */
  const filtered = useMemo(() => filterColleges(colleges, filters), [colleges, filters])
  const visible = useMemo(() => sortColleges(filtered, sort.key, sort.dir), [filtered, sort])
  const summary = useMemo(() => summarize(colleges), [colleges])
  const openCollege = colleges.find((c) => c.id === openId) || null

  const openDetail = useCallback((id) => setOpenId(id), [])

  const cycleLabel = useMemo(() => {
    const dates = colleges.map(effectiveDeadline).filter(Boolean).sort()
    if (!dates.length) return ''
    const y = Number(dates[dates.length - 1].slice(0, 4))
    return `Entering fall ${y}`
  }, [colleges])

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>College Application Tracker</h1>
          {cycleLabel && <span className="cycle">{cycleLabel}</span>}
        </div>

        <nav className="tabs" role="tablist" aria-label="Views">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              className="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button type="button" className="btn" onClick={() => setShowImport(true)}>Import</button>
          <button
            type="button"
            className="btn"
            disabled={!colleges.length}
            onClick={() => downloadCsv(colleges)}
            title="Download a spreadsheet-friendly CSV"
          >
            Export CSV
          </button>
          <button
            type="button"
            className="btn"
            disabled={!colleges.length}
            onClick={() => downloadJson(colleges)}
            title="Full backup including essays"
          >
            Backup
          </button>
          <button
            type="button"
            className="btn"
            disabled={!colleges.length}
            onClick={cleanUp}
            title="Remove unnamed rows and duplicate colleges"
          >
            Clean up
          </button>
          <label className="btn" title="Restore from a .json backup">
            Restore
            <input
              ref={restoreRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={(e) => handleRestore(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            className="btn btn-ghost"
            title={`Theme: ${theme}`}
            onClick={() => setTheme((t) => (t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system'))}
          >
            {theme === 'light' ? '☀' : theme === 'dark' ? '☾' : '◐'}
          </button>
        </div>
      </header>

      <main className="main">
        {colleges.length === 0 ? (
          <div className="card empty">
            <h2>No applications yet</h2>
            <p>
              Paste your Google Sheet in and the columns get matched automatically — college, tier,
              platform, deadlines, MCAT requirement, essays and all. Or start one row at a time.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => setShowImport(true)}>
                Import from Google Sheets
              </button>
              <button type="button" className="btn" onClick={addCollege}>Add a college manually</button>
              <button type="button" className="btn" onClick={loadSample}>Load sample data</button>
            </div>
            <p className="muted" style={{ fontSize: 12, maxWidth: 520, marginTop: 4 }}>
              Your list is saved only in this browser — nothing is uploaded anywhere, and it
              won’t follow you to another device. Use <strong>Backup</strong> regularly.
            </p>
          </div>
        ) : tab === 'dashboard' ? (
          <Dashboard summary={summary} onOpen={openDetail} />
        ) : tab === 'timeline' ? (
          <Timeline colleges={colleges} onOpen={openDetail} />
        ) : (
          <>
            <Toolbar
              filters={filters}
              setFilters={setFilters}
              shown={visible.length}
              total={colleges.length}
              onAdd={addCollege}
            />
            {visible.length === 0 ? (
              <div className="card empty">
                <h2>No matches</h2>
                <p>No applications match the current filters.</p>
                <button type="button" className="btn" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </button>
              </div>
            ) : (
              <CollegeTable
                colleges={visible}
                sort={sort}
                onSort={handleSort}
                onPatch={patchCollege}
                onOpen={openDetail}
                onDuplicate={duplicateCollege}
                onDelete={deleteCollege}
                selectedId={openId}
              />
            )}
          </>
        )}
      </main>

      <footer className="site-foot">
        <p>
          <strong>Every date here is unverified until you check it.</strong> Deadlines, seat
          counts and essay requirements change every cycle, and any figure that didn’t come from
          a college’s own page carries a ⚠ Unverified badge. Always confirm on the institution’s
          official admissions site before you plan around it. Not affiliated with, or endorsed
          by, any college or application platform.
        </p>
        <p>
          Your data is stored only in your own browser (localStorage) — never uploaded. Clearing
          your browser data will erase it, so use <strong>Backup</strong> to keep a copy.
        </p>
      </footer>

      {openCollege && (
        <DetailPanel
          college={openCollege}
          onPatch={(patch) => patchCollege(openCollege.id, patch)}
          onClose={() => setOpenId(null)}
          onDelete={deleteCollege}
        />
      )}

      {showImport && (
        <ImportDialog
          onClose={() => setShowImport(false)}
          onImport={handleImport}
          existingCount={colleges.length}
        />
      )}

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 60,
            background: 'var(--surface-1)', border: '1px solid var(--border)',
            boxShadow: 'var(--shadow)', borderRadius: 'var(--radius)',
            padding: '10px 16px', fontSize: 13,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  )
}
