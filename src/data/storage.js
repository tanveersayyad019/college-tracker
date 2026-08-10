import { normalizeCollege } from './schema.js'
import { todayIso } from '../lib/dates.js'

const KEY = 'college-tracker:v1'

export function loadColleges() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeCollege)
  } catch (err) {
    console.error('Could not read saved data:', err)
    return []
  }
}

export function saveColleges(colleges) {
  try {
    localStorage.setItem(KEY, JSON.stringify(colleges))
    return true
  } catch (err) {
    console.error('Could not save data:', err)
    return false
  }
}

/** Full JSON backup — keeps essays, unlike CSV. */
export function downloadJson(colleges) {
  const blob = new Blob([JSON.stringify(colleges, null, 2)], { type: 'application/json' })
  triggerDownload(blob, `college-tracker-backup-${todayStamp()}.json`)
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function todayStamp() {
  return todayIso()
}
