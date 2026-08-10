import { useState, useMemo } from 'react'
import { FIELDS } from '../data/schema.js'
import { detectDelimiter, parseDelimited, guessField, rowsToColleges } from '../data/csv.js'

const MAPPABLE = [
  ...FIELDS.map((f) => ({ key: f.key, label: f.label })),
  { key: 'essays', label: 'Essays (semicolon-separated)' },
]

export default function ImportDialog({ onClose, onImport, existingCount }) {
  const [text, setText] = useState('')
  const [step, setStep] = useState('paste')
  const [mapping, setMapping] = useState([])
  // Default to replace when there's already a list: re-importing the same sheet
  // is far more common than genuinely adding a second, different one, and
  // appending silently doubles everything.
  const [mode, setMode] = useState(existingCount > 0 ? 'replace' : 'append')

  const rows = useMemo(() => {
    if (!text.trim()) return []
    return parseDelimited(text, detectDelimiter(text))
  }, [text])

  const headers = rows[0] || []
  const dataRowCount = Math.max(rows.length - 1, 0)

  const analyze = () => {
    setMapping(headers.map((h) => guessField(h)))
    setStep('map')
  }

  const preview = useMemo(() => {
    if (step !== 'map' || !rows.length) return []
    return rowsToColleges(rows, mapping)
  }, [step, rows, mapping])

  const mappedCount = mapping.filter(Boolean).length
  const nameMapped = mapping.includes('name')
  const skippedRows = step === 'map' ? Math.max(dataRowCount - preview.length, 0) : 0

  const handleFile = async (file) => {
    if (!file) return
    setText(await file.text())
    setStep('paste')
  }

  return (
    <div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Import from spreadsheet">
        <header className="modal-head">
          <h1>Import from your Google Sheet</h1>
          <p>
            {step === 'paste'
              ? 'Select your rows in Google Sheets (including the header row), copy, and paste below — or load a .csv export.'
              : 'Check the column mapping. Anything set to “Skip” is ignored.'}
          </p>
        </header>

        <div className="modal-body">
          {step === 'paste' && (
            <>
              <div className="callout">
                In Google Sheets: <code>File → Download → CSV</code>, or just select the cells and press{' '}
                <code>Ctrl+C</code>, then paste here. Tabs, commas and semicolons are all detected
                automatically. Dates like <code>11/1</code>, <code>Nov 1</code> and{' '}
                <code>2026-11-01</code> all parse; <code>Yes/No</code> becomes a checkbox.
              </div>

              <div className="paste-area">
                <label className="sr-only" htmlFor="paste-input">Spreadsheet data</label>
                <textarea
                  id="paste-input"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={'College\tTier\tPlatform\tDeadline\nBrown (PLME)\tReach\tCommon App\t11/1'}
                />
              </div>

              <div className="add-row">
                <label className="btn btn-sm">
                  Load a .csv file…
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    style={{ display: 'none' }}
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                </label>
                {rows.length > 0 && (
                  <span className="muted" style={{ alignSelf: 'center', fontSize: 12 }}>
                    Detected {headers.length} columns · {dataRowCount} data rows
                  </span>
                )}
              </div>
            </>
          )}

          {step === 'map' && (
            <>
              <div className="callout">
                {mappedCount} of {headers.length} columns auto-matched.
                {!nameMapped && ' ⚠ No column is mapped to “College” — set one so rows are named.'}
                {skippedRows > 0 && (
                  <>
                    {' '}
                    <strong>
                      {skippedRows} row{skippedRows === 1 ? '' : 's'} skipped
                    </strong>{' '}
                    because they have no college name (usually blank trailing rows that still
                    hold a leftover TRUE/FALSE value).
                  </>
                )}
              </div>
              <div className="map-grid">
                {headers.map((h, i) => (
                  <div className="map-row" key={i}>
                    <div className="map-header" title={h}>
                      {h || <em className="muted">(blank header)</em>}
                      <small>{rows[1]?.[i] ? `e.g. ${rows[1][i]}` : 'no sample value'}</small>
                    </div>
                    <span className="map-arrow" aria-hidden="true">→</span>
                    <select
                      value={mapping[i] || ''}
                      aria-label={`Map column ${h || i + 1}`}
                      onChange={(e) =>
                        setMapping((m) => m.map((v, j) => (j === i ? e.target.value : v)))
                      }
                    >
                      <option value="">— Skip this column —</option>
                      {MAPPABLE.map((f) => (
                        <option key={f.key} value={f.key}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="modal-foot">
          <span className="status">
            {step === 'map' && (
              <>
                Will import <strong className="nums">{preview.length}</strong>{' '}
                {preview.length === 1 ? 'college' : 'colleges'}
                {existingCount > 0 && (
                  <>
                    {' · '}
                    <label className="check-inline">
                      <input
                        type="radio"
                        name="import-mode"
                        checked={mode === 'append'}
                        onChange={() => setMode('append')}
                        style={{ width: 'auto' }}
                      />
                      add to existing {existingCount}
                    </label>
                    {' '}
                    <label className="check-inline">
                      <input
                        type="radio"
                        name="import-mode"
                        checked={mode === 'replace'}
                        onChange={() => setMode('replace')}
                        style={{ width: 'auto' }}
                      />
                      replace all
                    </label>
                  </>
                )}
              </>
            )}
          </span>

          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          {step === 'paste' ? (
            <button type="button" className="btn btn-primary" disabled={dataRowCount === 0} onClick={analyze}>
              Next: map columns →
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => setStep('paste')}>← Back</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={preview.length === 0}
                onClick={() => onImport(preview, mode)}
              >
                Import {preview.length}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  )
}
