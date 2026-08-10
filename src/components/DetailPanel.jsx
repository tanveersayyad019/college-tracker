import { useEffect, useRef } from 'react'
import {
  FIELDS, FIELD_GROUPS, ESSAY_STATUSES, ESSAY_TYPES, isBsmd, blankEssay,
} from '../data/schema.js'
import { requirementChecklist, completionPercent, effectiveDeadline } from '../lib/derive.js'
import { TierChip, BsmdChip, StatusChip, Countdown, VerifyBadge } from './Chips.jsx'
import { todayIso } from '../lib/dates.js'

function Field({ college, field, onPatch }) {
  const id = `f-${field.key}`
  const value = college[field.key] ?? ''
  const set = (v) => onPatch({ [field.key]: v })

  if (field.type === 'bool') {
    return (
      <div className="field field-bool">
        <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => set(e.target.checked)} />
        <label htmlFor={id}>{field.label}</label>
      </div>
    )
  }

  const wide = field.type === 'multiline' || field.type === 'url'

  return (
    <div className={`field ${wide ? 'wide' : ''}`}>
      <label htmlFor={id}>{field.label}</label>
      {field.type === 'multiline' ? (
        <textarea id={id} value={value} onChange={(e) => set(e.target.value)} />
      ) : field.type === 'suggest' ? (
        <>
          <input id={id} list={`${id}-opts`} type="text" value={value} onChange={(e) => set(e.target.value)} />
          <datalist id={`${id}-opts`}>
            {field.options.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </>
      ) : field.type === 'select' ? (
        <select id={id} value={value} onChange={(e) => set(e.target.value)}>
          <option value=""></option>
          {field.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
          {value && !field.options.includes(value) && <option value={value}>{value}</option>}
        </select>
      ) : (
        <input
          id={id}
          type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'url' ? 'url' : 'text'}
          step={field.type === 'number' ? 'any' : undefined}
          placeholder={field.type === 'url' ? 'https://…' : undefined}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </div>
  )
}

function EssayRow({ essay, onChange, onRemove }) {
  const set = (patch) => onChange({ ...essay, ...patch })
  return (
    <div className={`essay ${essay.status === 'Done' ? 'done' : ''}`}>
      <div className="essay-top">
        <input
          type="text"
          placeholder="Essay name, e.g. “Why this BS/MD program?”"
          value={essay.label}
          onChange={(e) => set({ label: e.target.value })}
        />
        <button type="button" className="icon-btn danger" title="Remove essay" onClick={onRemove}>✕</button>
      </div>
      <div className="essay-meta">
        <select value={essay.type} onChange={(e) => set({ type: e.target.value })} aria-label="Essay type">
          {ESSAY_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <input
          type="number"
          min="0"
          placeholder="words"
          value={essay.wordLimit}
          onChange={(e) => set({ wordLimit: e.target.value })}
          aria-label="Word limit"
        />
        <select value={essay.status} onChange={(e) => set({ status: e.target.value })} aria-label="Essay status">
          {ESSAY_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <span className="muted" style={{ fontSize: 11 }}>{essay.wordLimit ? `${essay.wordLimit}w` : ''}</span>
      </div>
      <div className="essay-prompt">
        <textarea
          placeholder="Paste the prompt here…"
          value={essay.prompt}
          onChange={(e) => set({ prompt: e.target.value })}
        />
      </div>
    </div>
  )
}

export default function DetailPanel({ college, onPatch, onClose, onDelete }) {
  const panelRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    panelRef.current?.querySelector('.name-input')?.focus()
  }, [college.id])

  const bsmd = isBsmd(college)
  const checklist = requirementChecklist(college)
  const pct = completionPercent(college)

  const patchEssays = (essays) => onPatch({ essays })
  const addEssay = (type) =>
    patchEssays([...(college.essays || []), blankEssay({ type })])

  const groups = FIELD_GROUPS.filter((g) => g !== 'BS/MD Program' || bsmd)

  return (
    <>
      <button type="button" className="scrim" aria-label="Close panel" onClick={onClose} />
      <aside className="panel" role="dialog" aria-modal="true" aria-label={`${college.name} details`} ref={panelRef}>
        <header className="panel-head">
          <div className="title">
            <label className="sr-only" htmlFor="college-name">College name</label>
            <input
              id="college-name"
              className="name-input"
              type="text"
              value={college.name}
              placeholder="College name"
              onChange={(e) => onPatch({ name: e.target.value })}
            />
            <div className="chips">
              <TierChip tier={college.tier} />
              <BsmdChip college={college} />
              <StatusChip status={college.status} />
              {effectiveDeadline(college) && (
                <Countdown date={effectiveDeadline(college)} college={college} />
              )}
              <VerifyBadge college={college} />
            </div>
          </div>
          <button type="button" className="icon-btn" title="Close (Esc)" onClick={onClose}>✕</button>
        </header>

        <div className="panel-body">
          <section className="section">
            <h3>Progress — {pct}%</h3>
            <div className="meter" role="img" aria-label={`${pct} percent complete`}>
              <div className="meter-fill" style={{ width: `${Math.max(pct, 1)}%` }} />
            </div>
            <div className="checklist" style={{ marginTop: 10 }}>
              {checklist.map((item, i) => (
                <div
                  key={i}
                  className={`check-row ${item.manual ? 'manual' : item.done ? 'done' : 'pending'}`}
                >
                  <span className="mark" aria-hidden="true">{item.manual ? '·' : item.done ? '✓' : '○'}</span>
                  <span className="label">{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          {groups.map((group) => {
            const fields = FIELDS.filter(
              (f) => f.group === group && f.key !== 'name' && (!f.bsmdOnly || bsmd)
            )
            if (!fields.length) return null
            return (
              <section className="section" key={group}>
                <h3>{group}</h3>
                <div className="field-grid">
                  {fields.map((f) => (
                    <Field key={f.key} college={college} field={f} onPatch={onPatch} />
                  ))}
                </div>
                {group === 'Basics' && college.portalUrl && (
                  <a
                    className="btn btn-sm"
                    style={{ marginTop: 8 }}
                    href={college.portalUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Open applicant portal ↗
                  </a>
                )}

                {group === 'Timing' && (
                  <div className="add-row">
                    {college.officialUrl && (
                      <a
                        className="btn btn-sm"
                        href={college.officialUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Open official deadline page ↗
                      </a>
                    )}
                    {college.datesVerified ? (
                      <span className="check-inline" style={{ color: 'var(--success-text)' }}>
                        ✓ Checked{college.verifiedOn ? ` ${college.verifiedOn}` : ''}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onPatch({ datesVerified: false, verifiedOn: '' })}
                        >
                          undo
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onPatch({ datesVerified: true, verifiedOn: todayIso() })}
                      >
                        ✓ I checked these on the official site
                      </button>
                    )}
                  </div>
                )}
              </section>
            )
          })}

          <section className="section">
            <h3>
              Essays ({(college.essays || []).filter((e) => e.status === 'Done').length}/
              {(college.essays || []).length})
            </h3>
            <div className="essay-list">
              {(college.essays || []).map((essay, i) => (
                <EssayRow
                  key={essay.id}
                  essay={essay}
                  onChange={(next) =>
                    patchEssays(college.essays.map((e, j) => (j === i ? next : e)))
                  }
                  onRemove={() => patchEssays(college.essays.filter((_, j) => j !== i))}
                />
              ))}
            </div>
            <div className="add-row">
              <button type="button" className="btn btn-sm" onClick={() => addEssay('Personal Statement')}>
                + Personal statement
              </button>
              <button type="button" className="btn btn-sm" onClick={() => addEssay('Supplemental')}>
                + Supplemental
              </button>
              {bsmd && (
                <button type="button" className="btn btn-sm" onClick={() => addEssay('BS/MD Program')}>
                  + BS/MD program essay
                </button>
              )}
            </div>
          </section>

          <section className="section">
            <button type="button" className="btn btn-danger" onClick={() => onDelete(college.id)}>
              Delete this application
            </button>
          </section>
        </div>
      </aside>
    </>
  )
}
