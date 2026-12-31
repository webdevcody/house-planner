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

export function minimap(svg) {
  const body = svg.querySelector('#mapBody')
  const marker = svg.querySelector('#mapMarker')
  let frame, activeRoom, lastPose
  const roomsById = new Map()
  function draw(plan, floor, segments) {
    const rooms = plan.rooms.filter((r) => r.floor === floor)
    frame = mapFrame(rooms)
    body.setAttribute('transform', `translate(${frame.x} ${frame.y}) scale(${frame.scale})`)
    const outline = segments
      .map(({ axis, line, start, width }) =>
        axis === 'x' ? `M${start} ${line}h${width}` : `M${line} ${start}v${width}`,
      )
      .join('')
    const steps = plan.stairs
      ? `<path class="steps" transform="translate(${plan.stairs.x} ${plan.stairs.y})"
      d="M-1.8 -1.2h3.6v2.4h-3.6Z M-1.2 -1.2v2.4M-.6 -1.2v2.4M0 -1.2v2.4M.6 -1.2v2.4M1.2 -1.2v2.4"/>`
      : ''
    body.innerHTML =
      rooms
        .map(({ x, y, w, h }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`)
        .join('') +
      `<path class="walls" d="${outline}" fill="none"/>` +
      steps
    activeRoom = null
    roomsById.clear()
    rooms.forEach((room, i) => roomsById.set(room.id, body.children[i]))
  }
  function track(room, pos, forward) {
    const active = roomsById.get(room.id)
    if (active !== activeRoom) {
      activeRoom?.classList.remove('current')
      active.classList.add('current')
      activeRoom = active
    }
    const pose = `translate(${frame.x + pos.x * frame.scale} ${frame.y + pos.z * frame.scale}) rotate(${heading(forward)})`
    if (lastPose !== pose) {
      marker.setAttribute('transform', pose)
      lastPose = pose
    }
  }
  return { draw, track }
}
