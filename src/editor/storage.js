import { sample } from '../plan/plans.js'
import { validate } from '../plan/validation.js'

const key = 'house-planner:v1'

export function loadPlan() {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return { plan: validate(JSON.parse(raw)) }
  } catch {
    try {
      const plan = validate(JSON.parse(localStorage.getItem(`${key}:backup`)))
      return { plan, notice: 'Recovered the previous local save.' }
    } catch {
      return { plan: sample(), notice: 'Could not load a saved plan. Showing the sample.' }
    }
  }
  return { plan: sample() }
}

export function savePlan(plan) {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      try {
        validate(JSON.parse(raw))
        localStorage.setItem(`${key}:backup`, raw)
      } catch {
        // A corrupt primary must never replace a valid backup.
      }
    }
    localStorage.setItem(key, JSON.stringify(plan))
    return true
  } catch {
    return false
  }
}
