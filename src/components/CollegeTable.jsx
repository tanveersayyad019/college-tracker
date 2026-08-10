import { FIELDS, isBsmd } from '../data/schema.js'
import { completionPercent, essayProgress, urgency, effectiveDeadline, formatDate } from '../lib/derive.js'
import { Countdown, VerifyBadge } from './Chips.jsx'

const TABLE_FIELDS = FIELDS.filter((f) => f.table && f.key !== 'name')

function SortHeader({ label, sortKey, sort, onSort, className }) {
  const active = sort.key === sortKey
  return (
    <th
      className={className}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      scope="col"
    >
      <button type="button" className="sort-btn" onClick={() => onSort(sortKey)}>
        {label}
        <span className="sort-arrow" aria-hidden="true">
          {active ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
        </span>
      </button>
    </th>
  )
}

function Cell({ college, field, onPatch }) {
  const value = college[field.key] ?? ''
  const patch = (v) => onPatch(college.id, { [field.key]: v })

  if (field.bsmdOnly && !isBsmd(college)) {
    return <td className="muted">—</td>
  }

  switch (field.type) {
    case 'select':
      return (
        <td>
          <select className="cell-select" value={value} onChange={(e) => patch(e.target.value)}>
            <option value=""></option>
            {field.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
            {value && !field.options.includes(value) && <option value={value}>{value}</option>}
          </select>
        </td>
      )
    case 'bool':
      return (
        <td style={{ textAlign: 'center' }}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            aria-label={`${field.label} — ${college.name}`}
            onChange={(e) => patch(e.target.checked)}
          />
        </td>
      )
    case 'suggest':
      return (
        <td>
          <input
            className="cell-input"
            type="text"
            list={`sug-${field.key}`}
            value={value}
            aria-label={`${field.label} — ${college.name}`}
            onChange={(e) => patch(e.target.value)}
          />
          <datalist id={`sug-${field.key}`}>
            {field.options.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </td>
      )
    case 'number':
      return (
        <td className="cell-num">
          <input
            className="cell-input"
            type="number"
            step="any"
            value={value}
            aria-label={`${field.label} — ${college.name}`}
            onChange={(e) => patch(e.target.value)}
          />
        </td>
      )
    case 'date':
      return (
        <td className="cell-date">
          <div className="cell-deadline">
            <input
              className="cell-input"
              type="date"
              value={value}
              aria-label={`${field.label} — ${college.name}`}
              onChange={(e) => patch(e.target.value)}
            />
            {field.key === 'deadline' && value && (
              <>
                <Countdown date={value} college={college} />
                <VerifyBadge college={college} compact />
              </>
            )}
          </div>
        </td>
      )
    default:
      return (
        <td>
          <input
            className="cell-input"
            type="text"
            value={value}
            aria-label={`${field.label} — ${college.name}`}
            onChange={(e) => patch(e.target.value)}
          />
        </td>
      )
  }
}

export default function CollegeTable({
  colleges, sort, onSort, onPatch, onOpen, onDuplicate, onDelete, selectedId,
}) {
  const anyBsmd = colleges.some(isBsmd)
  const columns = TABLE_FIELDS.filter((f) => !f.bsmdOnly || anyBsmd)

  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">
          College applications — click a college name to open its full detail panel. Cells are editable inline.
        </caption>
        <thead>
          <tr>
            <SortHeader label="College" sortKey="name" sort={sort} onSort={onSort} className="col-name" />
            <SortHeader label="Done" sortKey="completion" sort={sort} onSort={onSort} />
            <SortHeader label="Deadline" sortKey="effectiveDeadline" sort={sort} onSort={onSort} />
            <th scope="col"><span className="sort-btn" style={{ cursor: 'default' }}>Essays</span></th>
            {columns.map((f) => (
              <SortHeader
                key={f.key}
                label={f.label.replace(/\s*\(.*\)$/, '').replace('?', '')}
                sortKey={f.key === 'deadline' ? 'effectiveDeadline' : f.key}
                sort={sort}
                onSort={onSort}
              />
            ))}
            <th scope="col"><span className="sr-only">Row actions</span></th>
          </tr>
        </thead>
        <tbody>
          {colleges.map((c) => {
            const pct = completionPercent(c)
            const { done, total } = essayProgress(c)
            return (
              <tr
                key={c.id}
                className={[
                  selectedId === c.id ? 'is-selected' : '',
                  urgency(c) === 'overdue' ? 'is-overdue' : '',
                ].join(' ').trim()}
              >
                <td className="col-name">
                  <div className="name-cell">
                    <button type="button" className="row-open" onClick={() => onOpen(c.id)}>
                      {c.name || '(unnamed)'}
                    </button>
                    <span className="sub">
                      {[c.location, isBsmd(c) ? c.bsmdProgramName || 'Direct med' : c.major]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                </td>

                <td>
                  <div className="mini-progress" title={`${pct}% of required items done`}>
                    <div className="mini-track">
                      <div className="mini-fill" style={{ width: `${Math.max(pct, 2)}%` }} />
                    </div>
                    <span className="mini-pct nums">{pct}%</span>
                  </div>
                </td>

                <td>
                  {effectiveDeadline(c) ? (
                    <div className="cell-deadline">
                      <span className="nums">{formatDate(effectiveDeadline(c), { year: false })}</span>
                      <Countdown date={effectiveDeadline(c)} college={c} />
                      <VerifyBadge college={c} compact />
                    </div>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>

                <td className="nums">
                  {total ? (
                    <span className={done === total ? 'secondary' : ''}>{done}/{total}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>

                {columns.map((f) => (
                  <Cell key={f.key} college={c} field={f} onPatch={onPatch} />
                ))}

                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Open details"
                      onClick={() => onOpen(c.id)}
                    >
                      ↗
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Duplicate row"
                      onClick={() => onDuplicate(c.id)}
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title={`Delete ${c.name}`}
                      onClick={() => onDelete(c.id)}
                    >
                      ✕
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
