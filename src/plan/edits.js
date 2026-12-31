import { center, edge, sides, snap, touching } from './geometry.js'
import { requireValid } from './validation.js'

export function removeRoom(p, id) {
  const r = p.rooms.find((r) => r.id === id)
  requireValid(r, 'Room not found.')
  p.doors = p.doors.filter((d) => !touching(p, d).includes(r))
  p.rooms = p.rooms.filter((room) => room !== r)
}
export function removeStory(p) {
  requireValid(p.stairs, 'This plan already has one story.')
  p.rooms = p.rooms.filter((r) => r.floor === 1)
  p.doors = p.doors.filter((d) => d.floor === 1)
  p.stairs = null
}
export function addStory(p, base, name = 'Bedroom') {
  requireValid(!p.stairs, 'This plan already has two stories.')
  requireValid(base?.floor === 1, 'Select a ground-floor room first.')
  const mid = center(base)
  p.stairs = { x: snap(mid.x), y: snap(mid.y) }
  p.rooms.push({ ...base, id: crypto.randomUUID(), floor: 2, name })
}
export function attach(p, base, side, name, w, h, garage = false) {
  requireValid(base && sides.includes(side), 'Choose a room and a side.')
  requireValid(!garage || base.floor === 1, 'Attach the garage on the ground floor.')
  const r = {
    id: crypto.randomUUID(),
    name,
    floor: base.floor,
    w,
    h,
    x: base.x + (side === 'east' ? base.w : side === 'west' ? -w : 0),
    y: base.y + (side === 'south' ? base.h : side === 'north' ? -h : 0),
  }
  if (garage && (side === 'east' || side === 'west')) r.y = base.y + base.h - h
  const shared = edge(base, side)
  const other = edge(r, sides[(sides.indexOf(side) + 2) % 4])
  const lo = Math.max(shared.start, other.start),
    hi = Math.min(shared.start + shared.width, other.start + other.width)
  p.rooms.push(r)
  p.doors.push({ ...shared, start: snap((lo + hi - 3) / 2), width: 3 })
  if (garage) {
    const vehicle = edge(r, side === 'north' ? 'north' : 'south')
    const opening = { ...vehicle, start: vehicle.start + snap((vehicle.width - 8) / 2), width: 8 }
    requireValid(
      touching(p, opening).length === 1,
      'The vehicle opening needs a free exterior wall.',
    )
    p.doors.push(opening)
  }
}

export function resizeRoom(plan, id, { name, w, h }) {
  const room = plan.rooms.find((r) => r.id === id)
  const dx = w - room.w
  const dy = h - room.h
  const right = room.x + room.w
  const bottom = room.y + room.h
  // Move a full shared boundary together; partial boundaries must still validate.
  for (const other of plan.rooms) {
    if (other.floor !== room.floor || other === room) continue
    if (other.x === right && other.y === room.y && other.h === room.h) {
      other.x += dx
      other.w -= dx
    }
    if (other.y === bottom && other.x === room.x && other.w === room.w) {
      other.y += dy
      other.h -= dy
    }
  }
  for (const door of plan.doors) {
    if (door.floor !== room.floor) continue
    if (door.axis === 'x' && door.line === bottom && door.start >= room.x && door.start < right)
      door.line += dy
    if (door.axis === 'y' && door.line === right && door.start >= room.y && door.start < bottom)
      door.line += dx
  }
  Object.assign(room, { name: name.trim(), w, h })
}
