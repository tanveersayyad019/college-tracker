import { ROUNDS, PLATFORMS, TIERS } from '../data/schema.js'
import { formatDate } from '../lib/derive.js'
import { Countdown, TierChip } from './Chips.jsx'

/* Color follows the entity, not its rank: each round/platform gets a fixed
   categorical slot from its position in the schema list, so filtering the
   dashboard never repaints the survivors. */
const roundColor = (name) => {
  const i = ROUNDS.indexOf(name)
  return i >= 0 ? `var(--series-${i + 1})` : 'var(--baseline)'
}
const platformColor = (name) => {
  const i = PLATFORMS.indexOf(name)
  return i >= 0 ? `var(--series-${i + 1})` : 'var(--baseline)'
}
// Tier is ordered by selectivity, so it gets the one-hue ordinal ramp.
const tierColor = (name) =>
  TIERS.includes(name) ? `var(--tier-${name.toLowerCase()})` : 'var(--baseline)'

function Tile({ label, value, unit, sub, subTone, meter }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value nums">
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
      {sub && <div className={`tile-sub ${subTone ? `is-${subTone}` : ''}`}>{sub}</div>}
      {meter !== undefined && (
        <div className="meter" role="img" aria-label={`${meter}% complete`}>
          <div className="meter-fill" style={{ width: `${Math.max(meter, 1)}%` }} />
        </div>
      )}
    </div>
  )
}

/** Horizontal bars with a visible count on every row — the direct label that
    satisfies the sub-3:1 light-mode relief rule. */
function Distribution({ title, hint, data, colorFor, order, legend }) {
  const entries = Object.entries(data)
  if (!entries.length) return null

  const sorted = order
    ? entries.sort((a, b) => {
        const ai = order.indexOf(a[0])
        const bi = order.indexOf(b[0])
        return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
      })
    : entries.sort((a, b) => b[1] - a[1])

  const max = Math.max(...sorted.map(([, n]) => n), 1)

  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <div className="dist">
        {sorted.map(([name, count]) => (
          <div className="dist-row" key={name}>
            <span className="dist-name" title={name}>{name}</span>
            <div className="dist-track">
              <div
                className="dist-fill"
                style={{ width: `${(count / max) * 100}%`, background: colorFor(name) }}
              />
            </div>
            <span className="dist-count">{count}</span>
          </div>
        ))}
      </div>
      {legend && sorted.length > 1 && (
        <div className="legend">
          {sorted.map(([name]) => (
            <span className="legend-item" key={name}>
              <span className="swatch" style={{ background: colorFor(name) }} />
              {name}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}

export default function Dashboard({ summary: s, onOpen }) {
  const essayPct = s.essayTotal ? Math.round((s.essayDone / s.essayTotal) * 100) : 0
  const next = s.upcoming.filter((u) => u.days >= 0).slice(0, 6)

  return (
    <div className="dash">
      <div className="tiles">
        <Tile
          label="Applications"
          value={s.active}
          sub={`${s.bsmdCount} direct-med · ${s.total - s.active} withdrawn`}
        />
        <Tile
          label="Submitted"
          value={s.submitted}
          unit={`/${s.active}`}
          sub={s.remaining === 0 ? 'All submitted — nice.' : `${s.remaining} still to go`}
          subTone={s.remaining === 0 ? 'good' : undefined}
          meter={s.active ? Math.round((s.submitted / s.active) * 100) : 0}
        />
        <Tile
          label="Avg completion"
          value={s.avgCompletion}
          unit="%"
          sub="Across unsubmitted requirements"
          meter={s.avgCompletion}
        />
        <Tile
          label="Next deadline"
          value={next[0] ? formatDate(next[0].date, { year: false }) : '—'}
          sub={next[0] ? next[0].college.name : 'Nothing scheduled'}
          subTone={next[0] && next[0].days <= 7 ? 'critical' : undefined}
        />
        <Tile
          label="Essays done"
          value={s.essayDone}
          unit={`/${s.essayTotal}`}
          sub={
            s.essayWordsRemaining
              ? `~${s.essayWordsRemaining.toLocaleString()} words left to write`
              : 'No word counts logged'
          }
          meter={essayPct}
        />
        <Tile
          label={s.overdue.length ? 'Past deadline' : 'Application fees'}
          value={s.overdue.length ? s.overdue.length : `$${s.totalFees.toLocaleString()}`}
          sub={
            s.overdue.length
              ? `▲ ${s.overdue.map((u) => u.college.name).slice(0, 2).join(', ')}${s.overdue.length > 2 ? '…' : ''}`
              : 'Total, excluding waivers'
          }
          subTone={s.overdue.length ? 'critical' : undefined}
        />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Upcoming deadlines</h2>
          <span className="hint">Earliest of application &amp; program deadline</span>
        </div>
        {next.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No upcoming deadlines on unsubmitted applications.
          </p>
        ) : (
          <div className="deadline-list">
            {next.map(({ college, date }) => (
              <button
                type="button"
                className="deadline-row"
                key={college.id}
                onClick={() => onOpen(college.id)}
              >
                <span className="deadline-name">
                  {college.name}
                  <small>
                    {[college.round, college.bsmdProgramName].filter(Boolean).join(' · ') || '—'}
                  </small>
                </span>
                <span className="deadline-date">{formatDate(date)}</span>
                <Countdown date={date} college={college} />
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="dash-cols">
        <Distribution
          title="By tier"
          hint="Ordered by selectivity"
          data={s.byTier}
          colorFor={tierColor}
          order={TIERS}
          legend
        />
        <Distribution title="By decision round" data={s.byRound} colorFor={roundColor} order={ROUNDS} legend />
        <Distribution title="By platform" data={s.byPlatform} colorFor={platformColor} order={PLATFORMS} legend />
        <Distribution
          title="By status"
          data={s.byStatus}
          colorFor={() => 'var(--series-1)'}
          hint="Count of applications"
        />
      </div>
    </div>
  )
}
