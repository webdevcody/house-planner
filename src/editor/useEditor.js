import { useCallback, useEffect, useMemo, useState } from 'react'
import { validate } from '../plan/validation.js'
import { at } from '../plan/geometry.js'
import { loadPlan } from './storage'
import { useHistory } from './useHistory'

export function useEditor() {
  const [initial] = useState(loadPlan)
  const [notice, setNotice] = useState(initial.notice && { text: initial.notice })
  const notify = useCallback((text) => setNotice({ text }), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4300)
    return () => clearTimeout(timer)
  }, [notice])

  const history = useHistory(initial.plan, notify)
  const [review, setReview] = useState(null)
  const [selection, setSelection] = useState({ floor: 1, entry: 0 })
  const [walk, setWalk] = useState(false)
  const [tool, setTool] = useState('select')
  const [dialog, setDialog] = useState(null)
  const [inspecting, setInspecting] = useState(false)
  const plan = review?.plan ?? history.plan
  const floor = plan.stairs ? selection.floor : 1
  const rooms = useMemo(() => plan.rooms.filter((r) => r.floor === floor), [plan, floor])
  const walking = walk && rooms.length > 0
  useEffect(() => {
    if (!rooms.length) setWalk(false)
  }, [rooms.length])
  const current = rooms.find((r) => r.id === selection.id) ?? (walking ? rooms[0] : null)

  function chooseTool(next) {
    if (review && next !== 'pan' && next !== 'select')
      return notify('Apply or discard the preview first.')
    setTool(next)
    setInspecting(false)
  }

  function select(id, inspect = false) {
    setSelection((state) => ({ ...state, floor, id }))
    setInspecting(!!id && inspect && !review)
  }

  function navigate(floor, id, landing = false) {
    setSelection({ floor, id, landing, entry: selection.entry + 1 })
    chooseTool('select')
  }

  function commit(next, atFloor = floor, id, inspect = false) {
    history.commit(next)
    setReview(null)
    navigate(atFloor, id)
    setInspecting(inspect)
  }

  function edit(change, atFloor, id, inspect) {
    if (review) return notify('Apply or discard the preview first.')
    try {
      const copy = structuredClone(plan)
      change(copy)
      commit(validate(copy), atFloor, id, inspect)
    } catch (error) {
      notify(error.message)
    }
  }

  function restore(action) {
    if (review || !action) return null
    return () => {
      action()
      navigate(floor)
    }
  }

  function switchView(next) {
    setWalk(next)
    navigate(floor, current?.id)
  }

  function stairs() {
    const other = 3 - floor
    const room = at(plan, other, plan.stairs.x, plan.stairs.y)
    navigate(other, room.id, true)
  }

  function preview(next, prompt) {
    const changed = next.rooms.filter(
      (r) => !plan.rooms.some((old) => old.id === r.id && r.name === old.name),
    )
    const added = changed.filter((room) => !plan.rooms.some((old) => old.id === room.id))
    setReview({ plan: next, prompt, floor, selected: current?.id, changed, added })
    navigate(changed.at(-1)?.floor ?? 1, changed.at(-1)?.id)
  }

  function discard() {
    setReview(null)
    navigate(review.floor, review.selected)
  }

  return {
    plan,
    rooms,
    floor,
    current,
    walking,
    entry: selection.entry,
    landing: selection.landing,
    inspecting,
    tool,
    dialog,
    setDialog,
    notice,
    notify,
    chooseTool,
    select,
    navigate,
    switchView,
    stairs,
    edit,
    commit,
    review,
    preview,
    discard,
    original: history.plan,
    revision: history.revision,
    saved: history.saved,
    undo: restore(history.undo),
    redo: restore(history.redo),
  }
}
