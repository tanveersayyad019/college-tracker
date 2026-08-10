import { buildTimeline, formatDate, daysUntil, todayIso } from '../lib/derive.js'
import { Countdown } from './Chips.jsx'

/* Event kinds are dynamic (they include the round name), so classify by
   keyword. Color follows the kind of obligation, in fixed slot order. */
function kindClass(kind) {
  if (kind.includes('BS/MD')) return 'kind-bsmd'
  if (kind.includes('Planned')) return 'kind-plan'
  if (kind.includes('Decision released')) return 'kind-decision'
  return 'kind-app'
}

const KIND_COLOR = {
  'Application deadline': 'var(--series-1)',
  'BS/MD program deadline': 'var(--series-2)',
  'Planned submission': 'var(--series-3)',
  'Decision released': 'var(--series-5)',
}

export default function Timeline({ colleges, onOpen }) {
  const months = buildTimeline(colleges)
  const currentMonth = todayIso().slice(0, 7)

  if (!months.length) {
    return (
      <div className="card empty">
        <h2>Nothing dated yet</h2>
        <p>
          Add an application deadline, BS/MD program deadline, planned submission date, or decision
          date to any college and it will appear here, grouped by month.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head" style={{ marginBottom: 8 }}>
          <h2>Application timeline</h2>
          <span className="hint">{months.length} months · every dated obligation</span>
        </div>
        <div className="legend" style={{ marginTop: 0 }}>
          {Object.entries(KIND_COLOR).map(([kind, color]) => (
            <span className="legend-item" key={kind}>
              <span className="swatch" style={{ background: color }} />
              {kind}
            </span>
          ))}
        </div>
      </div>

      <div className="timeline">
        {months.map(({ month, label, items }) => (
          <section className={`tl-month ${month === currentMonth ? 'is-current' : ''}`} key={month}>
            <div className="tl-month-head">
              <h3>{label}</h3>
              <span className="count">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
              {month === currentMonth && <span className="chip chip-bsmd">This month</span>}
            </div>
            <div className="tl-events">
              {items.map((e, i) => (
                <button
                  type="button"
                  className={`tl-event ${kindClass(e.kind)} ${
                    daysUntil(e.date) < 0 ? 'is-past' : ''
                  }`}
                  key={`${e.college.id}-${e.kind}-${i}`}
                  onClick={() => onOpen(e.college.id)}
                >
                  <span className="tl-date">{formatDate(e.date, { year: false })}</span>
                  <span className="tl-title">
                    {e.college.name}
                    {e.college.round && <span className="tl-kind"> · {e.college.round}</span>}
                  </span>
                  <span className="tl-kind">{e.kind}</span>
                  <Countdown date={e.date} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
