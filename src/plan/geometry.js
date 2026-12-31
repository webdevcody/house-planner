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

export function bounds(rooms) {
  const x = Math.min(...rooms.map((r) => r.x))
  const y = Math.min(...rooms.map((r) => r.y))
  return {
    x,
    y,
    w: Math.max(...rooms.map((r) => r.x + r.w)) - x,
    h: Math.max(...rooms.map((r) => r.y + r.h)) - y,
  }
}
