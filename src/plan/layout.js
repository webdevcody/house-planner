import { at, sides, edge, overlaps, sameLine, touching } from './geometry.js'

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

export function wallPath(plan, floor) {
  return walls(plan, floor)
    .map(({ axis, line, start, width }) =>
      axis === 'x' ? `M${start} ${line}h${width}` : `M${line} ${start}v${width}`,
    )
    .join('')
}
