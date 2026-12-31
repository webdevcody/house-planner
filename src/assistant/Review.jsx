import { storyLoss } from '../editor/Dialog'

export function Review({ editor, finish, revise }) {
  const { original, plan, review, commit, discard, floor, current, setDialog } = editor
  const removed = original.rooms.filter((old) => !plan.rooms.some((r) => r.id === old.id))
  const doors = plan.doors.length - original.doors.length
  function apply() {
    const confirm = () => {
      commit(plan, floor, current?.id)
      finish('Applied. Undo restores the previous plan.')
    }
    if (removed.length)
      setDialog({
        title: 'Remove the second story?',
        description: storyLoss(original),
        confirm,
      })
    else confirm()
  }
  return (
    <div id="review">
      <strong>Preview · Not saved</strong>
      <ul>
        {review.changed.map((r) => (
          <li key={r.id}>
            Floor {r.floor} · {r.name} · {r.w} × {r.h} ft
          </li>
        ))}
        {removed.map((r) => (
          <li key={r.id}>
            Remove {r.name} on floor {r.floor}
          </li>
        ))}
        {!original.stairs && plan.stairs && <li>Add floor 2 and stairs on both floors</li>}
        {doors !== 0 && (
          <li>
            {doors > 0 ? 'Add' : 'Remove'} {Math.abs(doors)} opening(s)
          </li>
        )}
      </ul>
      <div className="actions">
        <button className="primary" id="apply" onClick={apply}>
          Apply
        </button>
        <button
          id="revise"
          onClick={() => {
            discard()
            finish('Edit your request and send it again.')
            revise(review.prompt)
          }}
        >
          Revise
        </button>
        <button
          id="discard"
          onClick={() => {
            discard()
            finish('Preview discarded.')
          }}
        >
          Discard
        </button>
      </div>
    </div>
  )
}
