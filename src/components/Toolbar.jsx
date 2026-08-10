import { CATEGORIES, TIERS, PLATFORMS, ROUNDS, STATUSES } from '../data/schema.js'

function Select({ label, value, onChange, options }) {
  return (
    <>
      <label className="sr-only" htmlFor={`filter-${label}`}>{label}</label>
      <select id={`filter-${label}`} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}: all</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </>
  )
}

export default function Toolbar({ filters, setFilters, shown, total, onAdd }) {
  const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }))
  const isFiltered = shown !== total

  return (
    <div className="toolbar">
      <div className="search">
        <label className="sr-only" htmlFor="filter-search">Search</label>
        <input
          id="filter-search"
          type="search"
          placeholder="Search colleges, majors, essays…"
          value={filters.search}
          onChange={(e) => set('search')(e.target.value)}
        />
      </div>

      <Select label="Category" value={filters.category} onChange={set('category')} options={CATEGORIES} />
      <Select label="Tier" value={filters.tier} onChange={set('tier')} options={TIERS} />
      <Select label="Platform" value={filters.platform} onChange={set('platform')} options={PLATFORMS} />
      <Select label="Round" value={filters.round} onChange={set('round')} options={ROUNDS} />
      <Select label="Status" value={filters.status} onChange={set('status')} options={STATUSES} />

      <label className="check-inline">
        <input
          type="checkbox"
          checked={filters.hideSubmitted}
          onChange={(e) => set('hideSubmitted')(e.target.checked)}
        />
        Hide submitted
      </label>

      {isFiltered && (
        <>
          <span className="filter-count nums">{shown} of {total}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              setFilters({
                search: '', category: '', tier: '', platform: '', round: '', status: '', hideSubmitted: false,
              })
            }
          >
            Clear filters
          </button>
        </>
      )}

      <span className="spacer" />
      <button type="button" className="btn btn-primary" onClick={onAdd}>+ Add college</button>
    </div>
  )
}
