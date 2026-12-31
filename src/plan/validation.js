import { at, conflicts, edge, sameLine, sides, snap, touching, overlaps } from './geometry.js'

export function requireValid(ok, message) {
  if (!ok) throw new Error(message)
}
export const shape = (obj, keys) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).sort().join(' ') === keys.split(' ').sort().join(' ')
export const aligned = (n) =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 500 && snap(n) === n
const validName = (s) =>
  typeof s === 'string' && s.trim().length > 0 && s.length <= 40 && !/[\x00-\x1f]/.test(s)
export function validate(p) {
  requireValid(
    shape(p, 'version rooms doors stairs') &&
      p.version === 1 &&
      Array.isArray(p.rooms) &&
      Array.isArray(p.doors) &&
      p.rooms.length <= 80 &&
      p.doors.length <= 160,
    'Invalid or oversized plan.',
  )
  const ids = new Set()
  for (const r of p.rooms) {
    requireValid(
      shape(r, 'id name x y w h floor') &&
        validName(r.name) &&
        typeof r.id === 'string' &&
        /^[a-zA-Z0-9_-]{1,50}$/.test(r.id) &&
        !ids.has(r.id) &&
        [1, 2].includes(r.floor),
      'Invalid room, name or floor.',
    )
    ids.add(r.id)
    requireValid(
      [r.x, r.y, r.w, r.h].every(aligned) && Math.min(r.w, r.h) >= 4 && Math.max(r.w, r.h) <= 100,
      'Use 4–100 ft dimensions in half-foot increments.',
    )
    requireValid(
      !p.rooms.some((other) => other !== r && conflicts(r, other)),
      'Rooms overlap. Try another side or a smaller room.',
    )
  }
  for (const d of p.doors) {
    requireValid(
      shape(d, 'floor axis line start width') &&
        ['x', 'y'].includes(d.axis) &&
        [d.line, d.start, d.width].every(aligned) &&
        d.width >= 3 &&
        d.width <= 20,
      'Invalid opening.',
    )
    const rooms = touching(p, d)
    requireValid(
      rooms.length > 0 &&
        rooms.every((r) =>
          sides.some((side) => {
            const e = edge(r, side)
            return sameLine(d, e) && d.start > e.start && d.start + d.width < e.start + e.width
          }),
        ),
      'Opening no longer fits. Move or remove it first.',
    )
    requireValid(!p.doors.some((other) => other !== d && overlaps(other, d)), 'Openings overlap.')
  }
  requireValid(
    p.stairs === null
      ? !p.rooms.some((r) => r.floor === 2)
      : shape(p.stairs, 'x y') &&
          [p.stairs.x, p.stairs.y].every(aligned) &&
          [1, 2].every((f) => at(p, f, p.stairs.x, p.stairs.y, 2)),
    'Keep a clear, paired stair landing on both floors.',
  )
  return p
}
