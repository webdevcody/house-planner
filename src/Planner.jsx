import { useEffect, useState } from 'react'
import { useEditor } from './editor/useEditor'
import { Header } from './editor/Header'
import { Dialog } from './editor/Dialog'
import { Button } from './editor/Button'
import { FloorMenu } from './editor/FloorMenu'
import { Inspector } from './editor/Inspector'
import { Tools } from './editor/Tools'
import { PlanView } from './drawing/PlanView'
import { Assistant } from './assistant/Assistant'

let loadedWalkView

function Walk({ editor }) {
  const [View, setView] = useState(() => loadedWalkView)
  const { notify, switchView } = editor
  useEffect(() => {
    if (View) return
    let active = true
    import('./walk/WalkView').then(
      ({ default: View }) => {
        loadedWalkView = View
        if (active) setView(() => View)
      },
      () => {
        if (!active) return
        switchView(false)
        notify('Could not load 3D. Reload the planner and try again.')
      },
    )
    return () => {
      active = false
    }
  }, [])
  return View ? <View editor={editor} /> : <div id="guide">Loading 3D…</div>
}

export function Planner() {
  const editor = useEditor()
  const { walking, inspecting, dialog, notice, review, setDialog, chooseTool, undo, redo } = editor
  const local =
    import.meta.env.BASE_URL === '/' &&
    location.hostname === '127.0.0.1' &&
    location.pathname === '/'
  const [open, setOpen] = useState(() => local && innerWidth > 950)

  useEffect(() => {
    function key(event) {
      if (dialog || event.target.matches('input,textarea')) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo?.()
        else undo?.()
      }
      if (event.key === 'Escape') chooseTool('select')
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [dialog, undo, redo, chooseTool])

  function toggle() {
    if (local) return setOpen(!open)
    setDialog({
      localInfo: true,
      title: 'Assistant runs locally',
      description:
        'To ask Codex for layout changes, run House Planner on your computer with the Codex CLI.',
    })
  }
  function files() {
    setDialog({
      files: true,
      title: 'My house',
      description:
        'Changes are saved in this browser. Starting over replaces this plan. You can undo until you close the tab.',
    })
  }
  return (
    <>
      <Header editor={editor} local={local} open={open} toggle={toggle} />
      <main>
        <section id="stage" aria-label="House workspace">
          {walking ? (
            <Walk editor={editor} />
          ) : (
            <>
              <PlanView editor={editor} />
              <Tools tool={editor.tool} chooseTool={chooseTool} />
              {inspecting && <Inspector key={editor.current.id} editor={editor} />}
            </>
          )}
          <FloorMenu editor={editor} />
          <div id="corner" className="float">
            <Button
              id="files"
              name="house"
              title="Plan options"
              disabled={!!review}
              onClick={files}
            >
              My house
            </Button>
          </div>
          {notice && (
            <div id="toast" role="status">
              {notice.text}
            </div>
          )}
        </section>
        {local && <Assistant editor={editor} open={open} setOpen={setOpen} />}
      </main>
      {dialog && <Dialog editor={editor} />}
    </>
  )
}
