import { Fragment } from 'react'
import { Button } from './Button'

const tools = [
  ['select', 'mouse-pointer-2', 'Select or edit'],
  ['pan', 'hand', 'Pan', 'Drag the plan to move it.'],
  [
    'room',
    'square-plus',
    'Draw room',
    'Drag a rectangle at least 4 × 4 ft. Edges snap every 6 in.',
  ],
  ['door', 'door-open', 'Place door', 'Click a wall to place a 3 ft doorway.'],
  ['vehicle', 'car-front', 'Vehicle opening', 'Click a wall for an 8 ft vehicle opening.'],
]

export function Tools({ tool, chooseTool }) {
  const tip = tools.find(([id]) => tool === id)?.[3]
  return (
    <>
      <div id="tools" className="float">
        {tools.map(([id, name, title]) => (
          <Fragment key={id}>
            {id === 'room' && <hr />}
            <Button
              name={name}
              title={title}
              data-tool={id}
              className={id === tool ? 'active' : ''}
              onClick={() => chooseTool(id)}
            />
          </Fragment>
        ))}
      </div>
      {tip && <div id="guide">{tip}</div>}
    </>
  )
}
