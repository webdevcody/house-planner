import { sides } from './geometry.js'
import { aligned, requireValid, shape, validate } from './validation.js'
import { addStory, removeStory, attach } from './edits.js'

export const kinds = ['addStory', 'removeStory', 'addRoom', 'addGarage', 'renameRoom']
export function propose(plan, response) {
  requireValid(
    shape(response, 'summary actions') &&
      typeof response.summary === 'string' &&
      response.summary.trim() &&
      response.summary.length <= 600 &&
      Array.isArray(response.actions) &&
      response.actions.length <= 8,
    'Invalid proposal. Try a more specific request.',
  )
  const p = structuredClone(plan)
  for (const a of response.actions) {
    requireValid(
      shape(a, 'kind target side name width depth') &&
        kinds.includes(a.kind) &&
        typeof a.target === 'string' &&
        typeof a.name === 'string' &&
        a.name.length <= 40 &&
        sides.includes(a.side) &&
        [a.width, a.depth].every(aligned),
      'Unsupported proposal.',
    )
    const base = p.rooms.find((r) => r.id === a.target)
    if (a.kind === 'removeStory') {
      requireValid(response.actions.length === 1, 'Remove the upper floor separately.')
      removeStory(p)
    } else if (a.kind === 'addRoom' && !p.rooms.length) {
      p.rooms.push({
        id: crypto.randomUUID(),
        name: a.name,
        x: 0,
        y: 0,
        w: a.width,
        h: a.depth,
        floor: 1,
      })
    } else {
      requireValid(base, 'Select an existing room as the starting point.')
      if (a.kind === 'addStory') addStory(p, base, a.name || 'Bedroom')
      if (a.kind === 'renameRoom') base.name = a.name
      if (a.kind === 'addRoom' || a.kind === 'addGarage')
        attach(p, base, a.side, a.name, a.width, a.depth, a.kind === 'addGarage')
    }
    validate(p)
  }
  return p
}
