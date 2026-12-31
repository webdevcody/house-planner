import { removeRoom, resizeRoom } from '../plan/edits.js'
import { Button } from './Button'

export function Inspector({ editor }) {
  const { current: room, select, edit, setDialog } = editor

  function save(event) {
    event.preventDefault()
    const inputs = event.currentTarget.elements
    const values = {
      name: inputs.namedItem('name').value,
      w: inputs.width.valueAsNumber,
      h: inputs.depth.valueAsNumber,
    }
    edit((plan) => resizeRoom(plan, room.id, values), room.floor, room.id)
  }

  function remove() {
    setDialog({
      title: 'Delete room?',
      description: `Remove ${room.name} and its openings?`,
      confirm: () => edit((plan) => removeRoom(plan, room.id)),
    })
  }

  return (
    <section id="inspector" className="float">
      <form onSubmit={save}>
        <div className="row">
          <strong>Room · {room.w * room.h} ft²</strong>
          <Button
            type="button"
            title="Close"
            name="x"
            id="closeRoom"
            onClick={() => select(null)}
          />
        </div>
        <label>
          Name
          <input id="name" required maxLength={40} defaultValue={room.name} />
        </label>
        <div className="row">
          <label>
            Width (ft)
            <input
              id="width"
              type="number"
              min="4"
              max="100"
              step=".5"
              defaultValue={room.w}
              required
            />
          </label>
          <label>
            Depth (ft)
            <input
              id="depth"
              type="number"
              min="4"
              max="100"
              step=".5"
              defaultValue={room.h}
              required
            />
          </label>
        </div>
        <div className="row">
          <Button
            type="button"
            className="danger"
            name="trash-2"
            title="Delete room"
            id="deleteRoom"
            onClick={remove}
          />
          <button className="primary">Save room</button>
        </div>
      </form>
    </section>
  )
}
