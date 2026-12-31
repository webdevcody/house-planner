export function mapFrame(rooms) {
  const left = Math.min(...rooms.map((r) => r.x))
  const top = Math.min(...rooms.map((r) => r.y))
  const width = Math.max(...rooms.map((r) => r.x + r.w)) - left
  const height = Math.max(...rooms.map((r) => r.y + r.h)) - top
  // Keep the full arrow inside the viewBox even at the outermost wall.
  const scale = Math.min(160 / width, 126 / height)
  return { scale, x: 100 - scale * (left + width / 2), y: 83 - scale * (top + height / 2) }
}

// Three's ground plane is X/Z. In the fixed 2D view, +Z is down.
export const heading = (forward) => (Math.atan2(forward.x, -forward.z) * 180) / Math.PI
