import { useLayoutEffect, useRef } from 'react'
import { empty, sample } from '../plan/plans.js'

export function storyLoss(plan) {
  const names = plan.rooms.filter((r) => r.floor === 2).map((r) => r.name)
  return `Remove ${names.join(', ')}, upstairs openings and both stair markers? You can undo this.`
}

export function Dialog({ editor }) {
  const { dialog, setDialog, commit, chooseTool } = editor
  const ref = useRef(null)
  useLayoutEffect(() => {
    ref.current.showModal()
  }, [])
  const close = () => setDialog(null)
  // A pending assistant response can put the editor into review while a dialog is open.
  const openedReview = useRef(editor.review)
  function accept(action) {
    close()
    if (openedReview.current !== editor.review)
      return editor.notify('Apply or discard the preview first.')
    action()
  }
  const { title, description, confirm, label = 'Remove', request } = dialog
  return (
    <dialog id="dialog" ref={ref} onCancel={close}>
      <h2>{title}</h2>
      <p>{description}</p>
      {request && (
        <>
          <blockquote>{request.prompt}</blockquote>
          <details>
            <summary>Plan data sent · {request.plan.rooms.length} rooms</summary>
            <pre>
              {JSON.stringify(
                { selected: request.selected, floor: request.floor, plan: request.plan },
                null,
                2,
              )}
            </pre>
          </details>
        </>
      )}
      {dialog.localInfo && (
        <p>
          You can edit the plan and walk through it here. Your saved plan stays in this browser and
          won’t transfer to the local app.
        </p>
      )}
      <div className="actions">
        {dialog.localInfo && (
          <a
            href="https://github.com/webdevcody/house-planner#run-locally"
            target="_blank"
            rel="noopener noreferrer"
          >
            Local setup instructions
          </a>
        )}
        <button id="cancel" className={dialog.localInfo ? 'primary' : ''} onClick={close}>
          {dialog.localInfo ? 'Back to planner' : request ? 'Back' : 'Cancel'}
        </button>
        {dialog.files && (
          <>
            <button id="sample" onClick={() => accept(() => commit(sample(), 1))}>
              Load sample
            </button>
            <button
              id="new"
              className="primary"
              onClick={() =>
                accept(() => {
                  commit(empty(), 1)
                  chooseTool('room')
                })
              }
            >
              Start blank
            </button>
          </>
        )}
        {confirm && (
          <button id="confirm" className="primary" onClick={() => accept(confirm)}>
            {label}
          </button>
        )}
      </div>
    </dialog>
  )
}
