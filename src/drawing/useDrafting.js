import { useRef, useState } from 'react'
import { at, snap } from '../plan/geometry.js'
import { nearestOpening } from './viewport'

export function useDrafting(editor, { view, setView }) {
  const drag = useRef(null)
  const [draft, setDraft] = useState(null)
  const { plan, rooms, floor, edit, tool, setDialog, notify, select } = editor

  function point(event) {
    const box = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - box.left - view.x) / view.zoom,
      y: (event.clientY - box.top - view.y) / view.zoom,
    }
  }

  function down(event) {
    if (event.button === 2 || drag.current) return
    const { x, y } = point(event)
    if (tool === 'pan' || tool === 'room' || event.button === 1) {
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = {
        pointer: event.pointerId,
        room: tool === 'room' && event.button !== 1,
        x: snap(x),
        y: snap(y),
        left: view.x - event.clientX,
        top: view.y - event.clientY,
      }
      return
    }
    if (tool === 'door' || tool === 'vehicle') {
      const opening = nearestOpening(rooms, x, y, view.zoom, tool === 'door' ? 3 : 8)
      if (!opening) return notify('Click the wall where the opening should go.')
      return edit((p) => p.doors.push(opening))
    }
    const door = event.target.closest('[data-door]')
    if (door)
      return setDialog({
        title: 'Close this opening?',
        description: 'The wall will be restored.',
        label: 'Close opening',
        confirm: () => edit((p) => p.doors.splice(Number(door.dataset.door), 1)),
      })
    select(at(plan, floor, x, y)?.id, true)
  }

  function move(event) {
    const start = drag.current
    if (start?.pointer !== event.pointerId) return
    if (!start.room)
      return setView({ ...view, x: event.clientX + start.left, y: event.clientY + start.top })
    const { x, y } = point(event)
    start.box = {
      x: Math.min(start.x, snap(x)),
      y: Math.min(start.y, snap(y)),
      w: Math.abs(snap(x) - start.x),
      h: Math.abs(snap(y) - start.y),
    }
    setDraft(start.box)
  }

  function end(event) {
    if (drag.current?.pointer !== event.pointerId) return
    const box = drag.current.box
    drag.current = null
    setDraft(null)
    if (!box || event.type !== 'pointerup') return
    const id = crypto.randomUUID()
    edit(
      (p) => p.rooms.push({ ...box, id, floor, name: 'Room ' + (p.rooms.length + 1) }),
      floor,
      id,
      true,
    )
  }
  return {
    draft,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  }
}
