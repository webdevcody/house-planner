import { useRef, useState } from 'react'
import { savePlan } from './storage'

export function useHistory(initial, notify) {
  const [plan, setPlan] = useState(initial)
  const [saved, setSaved] = useState(true)
  const [past, setPast] = useState([])
  const [future, setFuture] = useState([])
  // A round trip through undo still invalidates an in-flight proposal.
  const revision = useRef(0)

  function install(next) {
    revision.current++
    setPlan(next)
    const ok = savePlan(next)
    setSaved(ok)
    if (!ok) notify('Local storage unavailable. Keep this tab open.')
  }

  function commit(next) {
    setPast([...past.slice(-59), plan])
    setFuture([])
    install(next)
  }

  function undo() {
    if (!past.length) return
    setFuture([...future, plan])
    setPast(past.slice(0, -1))
    install(past.at(-1))
  }

  function redo() {
    if (!future.length) return
    setPast([...past, plan])
    setFuture(future.slice(0, -1))
    install(future.at(-1))
  }

  return {
    plan,
    revision,
    saved,
    commit,
    undo: past.length ? undo : null,
    redo: future.length ? redo : null,
  }
}
