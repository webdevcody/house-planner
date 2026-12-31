import { sides } from '../src/plan/geometry.js'
import { kinds } from '../src/plan/proposals.js'
import { requireValid, shape, validate } from '../src/plan/validation.js'

const actionFields = {
  kind: { type: 'string', enum: kinds },
  target: { type: 'string' },
  side: { type: 'string', enum: sides },
  name: { type: 'string' },
  width: { type: 'number' },
  depth: { type: 'number' },
}
export const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'actions'],
  properties: {
    summary: { type: 'string' },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: actionFields,
        required: Object.keys(actionFields),
      },
    },
  },
}
export function checkRequest(body) {
  requireValid(
    shape(body, 'plan prompt selected floor') &&
      typeof body.prompt === 'string' &&
      body.prompt.trim() &&
      body.prompt.length <= 1200,
    'Enter a request up to 1,200 characters.',
  )
  validate(body.plan)
  requireValid(body.floor === 1 || (body.floor === 2 && body.plan.stairs), 'Select a valid floor.')
  requireValid(
    body.selected === null ||
      body.plan.rooms.some((r) => r.id === body.selected && r.floor === body.floor),
    'Select a valid room.',
  )
}
