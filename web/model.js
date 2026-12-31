export const empty = () => ({ version: 1, rooms: [], doors: [], stairs: null })
export function sample() {
  return {
    ...empty(),
    rooms: [
      { id: 'living', name: 'Living room', floor: 1, x: 0, y: 0, w: 18, h: 12 },
      { id: 'kitchen', name: 'Kitchen', floor: 1, x: 0, y: 12, w: 18, h: 10 },
    ],
    doors: [{ floor: 1, axis: 'x', line: 12, start: 7, width: 4 }],
  }
}

export function requireValid(ok, message) {
  if (!ok) throw new Error(message)
}
export const shape = (obj, keys) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).sort().join(' ') === keys.split(' ').sort().join(' ')
export const snap = (n) => Math.round(n * 2) / 2
export const inside = (r, x, y, pad = 0) =>
  x >= r.x + pad && x <= r.x + r.w - pad && y >= r.y + pad && y <= r.y + r.h - pad
export const at = (plan, floor, x, y, pad) =>
  plan.rooms.find((r) => r.floor === floor && inside(r, x, y, pad))
export const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })
export const conflicts = (a, b) =>
  a.floor === b.floor && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export const sides = ['north', 'east', 'south', 'west']
export function edge(r, side) {
  const vertical = side === 'east' || side === 'west'
  return {
    floor: r.floor,
    axis: vertical ? 'y' : 'x',
    line: vertical ? r.x + (side === 'east' ? r.w : 0) : r.y + (side === 'south' ? r.h : 0),
    start: vertical ? r.y : r.x,
    width: vertical ? r.h : r.w,
  }
}
export const sameLine = (a, b) => a.axis === b.axis && a.line === b.line && a.floor === b.floor
export const overlaps = (a, b) =>
  sameLine(a, b) && a.start < b.start + b.width && b.start < a.start + a.width
export const touching = (p, d) =>
  p.rooms.filter((r) => sides.some((side) => overlaps(edge(r, side), d)))
const aligned = (n) =>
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

// Split collinear edges at every room and doorway boundary before extruding them.
export function walls(p, floor) {
  const edges = p.rooms
    .filter((r) => r.floor === floor)
    .flatMap((r) => sides.map((s) => edge(r, s)))
  const walls = []
  for (const line of new Set(edges.map((e) => `${e.axis}:${e.line}`))) {
    const group = edges.filter((e) => `${e.axis}:${e.line}` === line)
    const doors = p.doors.filter((d) => sameLine(d, group[0]))
    const points = [
      ...new Set([...group, ...doors].flatMap((e) => [e.start, e.start + e.width])),
    ].sort((a, b) => a - b)
    for (let i = 1; i < points.length; i++) {
      const part = { ...group[0], start: points[i - 1], width: points[i] - points[i - 1] }
      if (group.some((e) => overlaps(e, part)) && !doors.some((d) => overlaps(d, part)))
        walls.push(part)
    }
  }
  return walls
}
export function unreachable(p) {
  const visited = new Set(p.rooms.filter((r) => r.floor === 1).slice(0, 1))
  const links = p.doors.map((d) => touching(p, d))
  if (p.stairs) links.push([1, 2].map((f) => at(p, f, p.stairs.x, p.stairs.y)))
  let size
  do {
    size = visited.size
    for (const rooms of links)
      if (rooms.some((r) => visited.has(r))) rooms.forEach((r) => visited.add(r))
  } while (size !== visited.size)
  return p.rooms.filter((r) => !visited.has(r))
}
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
