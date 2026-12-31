import { at, center, edge, sides, snap, walls } from './model.js'

const svg = document.querySelector('#drawing')
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const paper = (x, y, w, h, fill, r = 0.1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
function furniture(r) {
  const { w, h } = r
  if (w < 9 || h < 8) return ''
  if (/living/i.test(r.name))
    return `<g stroke="#b1b9ad" stroke-width=".065">
    ${paper(1, 1, 6.6, 9, '#ebe9df', 0.15)}
    ${paper(1.2, 1.25, 2.9, 7.8, '#fdfcf7', 0.28)}
    ${[1.6, 3.95, 6.3].map((y) => paper(1.8, y, 2.25, 2.35, '#fafaf5', 0.18)).join('')}
    ${paper(1.15, 1.3, 3, 0.45, '#fffdf8')}${paper(1.15, 8.6, 3, 0.45, '#fffdf8')}
    ${paper(5, 3.4, 1.85, 3.6, '#d9c6ad', 0.42)}
    ${paper(w - 1.6, 3, 1.16, 5.4, '#e1d7c6')}${paper(w - 1.55, 3.8, 0.26, 3.8, '#78827f')}
    <g transform="translate(${w - 1.8} 1.7)" fill="#a1bba1" stroke="#799878">
    ${[0, 60, 120, 180, 240, 300].map((d) => `<ellipse rx=".34" ry=".71" cy="-.51" transform="rotate(${d})"/>`).join('')}</g></g>`
  if (/kitchen/i.test(r.name))
    return `<g stroke="#b1bcb8" stroke-width=".065">
    ${paper(0.3, h - 2.3, w - 0.6, 2, '#fffefa')}${paper(0.3, 0.3, 2, h - 2.6, '#fffefa')}
    ${paper(0.53, 3, 1.55, 2.5, '#e5e9e6')}${[0.94, 1.65].map((cx) => [3.7, 4.8].map((cy) => `<circle cx="${cx}" cy="${cy}" r=".28" fill="#fafaf8"/>`).join('')).join('')}
    ${paper(w / 2 - 1.45, h - 2.1, 2.9, 1.6, '#e5e9e6')}${paper(w / 2 - 1.25, h - 1.9, 2.5, 1.2, '#f9fbfa')}
    ${paper(w - 3.4, h - 2.3, 3.1, 2, '#e5e9e6')}</g>`
  if (/bed/i.test(r.name))
    return `<g stroke="#9da9b2" stroke-width=".065">
    ${paper(0.7, 0.5, 4.5, 6.6, '#fdfdfc')}${paper(0.9, 0.85, 1.9, 1.2, '#eceff1')}${paper(3, 0.85, 1.9, 1.2, '#eceff1')}${paper(0.7, 2.5, 4.5, 4.6, '#dbe2ea')}</g>`
  return ''
}
const palette = (name) =>
  /living/i.test(name)
    ? '#f5f1e6'
    : /kitchen/i.test(name)
      ? '#e4ede6'
      : /garage/i.test(name)
        ? '#ebece8'
        : /office/i.test(name)
          ? '#f4e8dc'
          : '#e9eef4'
export function drafting({ select, create, door, removeDoor, notify }) {
  let zoom = 1,
    fit = 1,
    tx = 0,
    ty = 0,
    plan,
    floor,
    selected,
    preview,
    drag
  const toWorld = (e) => {
    const b = svg.getBoundingClientRect()
    return { x: (e.clientX - b.left - tx) / zoom, y: (e.clientY - b.top - ty) / zoom }
  }
  const resize = () => {
    if (!plan || svg.clientWidth === 0) return
    const rooms = plan.rooms.filter((r) => r.floor === floor)
    const x = Math.min(...rooms.map((r) => r.x)),
      y = Math.min(...rooms.map((r) => r.y))
    const w = Math.max(...rooms.map((r) => r.x + r.w)) - x,
      h = Math.max(...rooms.map((r) => r.y + r.h)) - y
    zoom = fit = rooms.length
      ? Math.max(0.2, Math.min(42, (svg.clientWidth - 150) / w, (svg.clientHeight - 215) / h))
      : 22
    tx = svg.clientWidth / 2 + 14 - (rooms.length ? x + w / 2 : 0) * zoom
    ty = svg.clientHeight / 2 + 5 - (rooms.length ? y + h / 2 : 0) * zoom
    paint()
  }
  function paint() {
    const font = Math.min(1, 15 / zoom),
      weight = 0.27
    const label = (x, y, t, size = font, color = '#283f39', bold = 750) =>
      `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="${size}" font-weight="${bold}">${escape(t)}</text>`
    const line = (x, y, x2, y2, c, sz, extra = '') =>
      `<path d="M${x} ${y}L${x2} ${y2}" stroke="${c}" stroke-width="${sz}" ${extra}/>`
    const rooms = plan.rooms.filter((r) => r.floor === floor)
    let content = ''
    for (const r of rooms) {
      const { x, y, w, h } = r,
        chosen = selected === r.id
      const newRoom =
        preview && !preview.rooms.some((old) => JSON.stringify(old) === JSON.stringify(r))
      const cx = w / 2 + (/living|bed/i.test(r.name) && w >= 14 ? 1.8 : 0)
      const cy =
        h / 2 -
        (plan.stairs && at(plan, floor, plan.stairs.x, plan.stairs.y)?.id === r.id ? 2.25 : 0)
      const size = Math.min(font, (w - 1) / Math.max(5, r.name.length * 0.58))
      content += `<g data-room="${r.id}" transform="translate(${x} ${y})">
        ${paper(0, 0, w, h, newRoom ? '#d6eee5' : palette(r.name), 0)}
        ${furniture(r)}
        ${label(cx, cy - 0.08, r.name, size)}
        ${label(cx, cy + size * 1.4, `${w} × ${h} ft`, size * 0.8, '#556961', 600)}
        ${chosen ? `<rect x=".22" y=".22" width="${w - 0.44}" height="${h - 0.44}" fill="#175c4e09" stroke="#268a70" stroke-width=".13"/>` : ''}
        </g>`
    }
    for (const w of walls(plan, floor)) {
      const vertical = w.axis === 'y'
      content += line(
        vertical ? w.line : w.start,
        vertical ? w.start : w.line,
        vertical ? w.line : w.start + w.width,
        vertical ? w.start + w.width : w.line,
        '#364645',
        weight,
        'stroke-linecap="square"',
      )
    }
    plan.doors.forEach((d, i) => {
      if (d.floor !== floor) return
      const m =
        d.axis === 'x'
          ? `translate(${d.start} ${d.line})`
          : `translate(${d.line} ${d.start}) rotate(90)`
      content += `<g transform="${m}" data-door="${i}" style="cursor:pointer" stroke="#6d837d" stroke-width=".085" fill="none">
        ${d.width > 6 ? `<rect x="0" y="-.14" width="${d.width}" height=".28"/>` : `<path d="M0 0V${-d.width}A${d.width} ${d.width} 0 0 1 ${d.width} 0"/>`}
        <rect width="${d.width}" y="-.36" height=".72" fill="transparent" stroke="none"/></g>`
    })
    if (plan.stairs) {
      const { x, y } = plan.stairs
      content += `<g transform="translate(${x} ${y})" stroke="#49756a" stroke-width=".07">
        ${paper(-1.8, -1.2, 3.6, 2.4, '#f5fbf7')}
        ${Array.from({ length: 7 }, (_, i) => line(-1.35 + i * 0.45, -1.2, -1.35 + i * 0.45, 1.2, '#73958c', 0.05)).join('')}
        <path d="M-1.5 0H1.5L1 -.35M1.5 0L1 .35" stroke-width=".12" fill="none"/></g>`
    }
    for (const r of rooms) {
      if (preview && !preview.rooms.some((old) => old.id === r.id))
        content += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="none" stroke="#088865" stroke-dasharray=".5 .25" stroke-width=".32"/>`
    }
    if (rooms.length) {
      const x = Math.min(...rooms.map((r) => r.x)),
        y = Math.min(...rooms.map((r) => r.y))
      const right = Math.max(...rooms.map((r) => r.x + r.w)),
        bottom = Math.max(...rooms.map((r) => r.y + r.h))
      const ruler = (span) =>
        `<g stroke="#86998e" stroke-width="${1 / zoom}"><path d="M0 0H${span}M0 -.27V.27M${span} -.27V.27"/></g>${label(span / 2, -5 / zoom, `${span} ft`, 12 / zoom, '#62746e', 650)}`
      content += `<g transform="translate(${x} ${y - 22 / zoom})">${ruler(right - x)}</g><g transform="translate(${x - 22 / zoom} ${bottom}) rotate(-90)">${ruler(bottom - y)}</g>`
    }
    const unit = zoom * (zoom < 12 ? 4 : 1)
    svg.innerHTML = `<defs><pattern id="dots" x="${tx}" y="${ty}" width="${unit}" height="${unit}" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#cbd4ca"/></pattern></defs>
      <rect width="100%" height="100%" fill="url(#dots)"/>
      <g transform="translate(${tx} ${ty}) scale(${zoom})">${content}<g id="draft"></g></g>
      ${rooms.length ? '' : `<text x="50%" y="50%" text-anchor="middle" fill="#52695f" font-weight="700">Choose Draw room, then drag to start</text>`}`
    document.querySelector('#percent').textContent = Math.round((zoom / fit) * 100) + '%'
  }
  function changeZoom(k, x = svg.clientWidth / 2, y = svg.clientHeight / 2) {
    const next = Math.max(fit * 0.35, Math.min(100, zoom * k))
    tx = x - ((x - tx) * next) / zoom
    ty = y - ((y - ty) * next) / zoom
    zoom = next
    paint()
  }
  svg.onwheel = (e) => {
    e.preventDefault()
    const b = svg.getBoundingClientRect()
    changeZoom(e.deltaY > 0 ? 0.9 : 1.1, e.clientX - b.left, e.clientY - b.top)
  }
  svg.onpointerdown = (e) => {
    if (e.button === 2) return
    const { x, y } = toWorld(e),
      mode = svg.dataset.mode
    if (mode === 'pan' || e.button === 1 || mode === 'room') {
      svg.setPointerCapture(e.pointerId)
      drag = {
        room: mode === 'room' && e.button !== 1,
        x: snap(x),
        y: snap(y),
        sx: e.clientX,
        sy: e.clientY,
        tx,
        ty,
      }
      return
    }
    if (mode === 'door' || mode === 'vehicle') {
      const width = mode === 'door' ? 3 : 8
      const edges = plan.rooms
        .filter((r) => r.floor === floor)
        .flatMap((r) => sides.map((s) => edge(r, s)))
      const distance = (d) => Math.abs(d.line - (d.axis === 'x' ? y : x))
      const closest = edges
        .filter((d) => {
          const pos = d.axis === 'x' ? x : y
          return pos >= d.start && pos <= d.start + d.width && distance(d) < 15 / zoom
        })
        .sort((a, b) => distance(a) - distance(b))[0]
      if (!closest) return notify('Click the wall where the opening should go.')
      return door({ ...closest, width, start: snap((closest.axis === 'x' ? x : y) - width / 2) })
    }
    const opening = e.target.closest('[data-door]')
    if (opening) return removeDoor(Number(opening.dataset.door))
    select(at(plan, floor, x, y)?.id ?? null)
  }
  svg.onpointermove = (e) => {
    if (!drag) return
    if (!drag.room) {
      tx = drag.tx + e.clientX - drag.sx
      ty = drag.ty + e.clientY - drag.sy
      return paint()
    }
    const { x, y } = toWorld(e)
    const d = (drag.box = {
      x: Math.min(drag.x, snap(x)),
      y: Math.min(drag.y, snap(y)),
      w: Math.abs(snap(x) - drag.x),
      h: Math.abs(snap(y) - drag.y),
    })
    const mid = center(d)
    svg.querySelector('#draft').innerHTML =
      `<rect x="${d.x}" y="${d.y}" width="${d.w}" height="${d.h}" fill="#25715e29" stroke="#25715e" stroke-width=".1"/><text x="${mid.x}" y="${mid.y}" text-anchor="middle" font-size="${14 / zoom}">${d.w} × ${d.h} ft</text>`
  }
  svg.onpointercancel = () => {
    drag = null
    paint()
  }
  svg.onpointerup = () => {
    const box = drag?.box
    drag = null
    if (box) {
      paint()
      create(box)
    }
  }
  new ResizeObserver(resize).observe(svg)
  return {
    resize,
    changeZoom,
    show(p, f, id, base, reset) {
      plan = p
      floor = f
      selected = id
      preview = base
      if (!svg.clientWidth) return
      if (reset) resize()
      else paint()
    },
  }
}
