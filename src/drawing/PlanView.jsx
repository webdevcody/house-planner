import { memo, useMemo } from 'react'
import { at, bounds } from '../plan/geometry.js'
import { wallPath, unreachable } from '../plan/layout.js'
import { Button } from '../editor/Button'
import { useViewport } from './viewport'
import { useDrafting } from './useDrafting'
import { Openings, Room, Rulers, Stairs } from './Layers'

const Floor = memo(function Floor({ plan, rooms, floor, selected, review, font }) {
  const outline = useMemo(() => wallPath(plan, floor), [plan, floor])
  const landing = plan.stairs && at(plan, floor, plan.stairs.x, plan.stairs.y)
  return (
    <>
      {rooms.map((room) => (
        <Room
          key={room.id}
          room={room}
          landing={landing === room}
          changed={review?.changed.includes(room)}
          chosen={selected === room.id}
          font={font}
        />
      ))}
      <path d={outline} stroke="#364645" strokeWidth=".27" strokeLinecap="square" fill="none" />
      <Openings doors={plan.doors} floor={floor} />
      {plan.stairs && <Stairs stairs={plan.stairs} />}
      {review?.added
        .filter((room) => room.floor === floor)
        .map(({ id, x, y, w, h }) => (
          <rect
            key={id}
            x={x}
            y={y}
            width={w}
            height={h}
            fill="none"
            stroke="#088865"
            strokeDasharray=".5 .25"
            strokeWidth=".32"
          />
        ))}
    </>
  )
})

function Draft({ box, zoom }) {
  if (!box) return null
  const { x, y, w, h } = box
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill="#25715e29" stroke="#25715e" strokeWidth=".1" />
      <text x={x + w / 2} y={y + h / 2} textAnchor="middle" fontSize={14 / zoom}>
        {w} × {h} ft
      </text>
    </>
  )
}

const Stats = memo(function Stats({ plan, floor, rooms }) {
  const area = rooms.reduce((sum, r) => sum + r.w * r.h, 0)
  const isolated = unreachable(plan).filter((r) => r.floor === floor).length
  return (
    <div id="location">
      <div id="stats">
        {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} · {area.toLocaleString()} ft²
        {isolated > 0 && ` · ${isolated} disconnected`}
      </div>
    </div>
  )
})

export function PlanView({ editor }) {
  const { plan, floor, rooms, tool, current, review } = editor
  const box = useMemo(() => (rooms.length ? bounds(rooms) : null), [rooms])
  const viewport = useViewport(box)
  const {
    svg,
    view: { zoom, x, y, fit },
    zoomBy,
  } = viewport
  const { draft, handlers } = useDrafting(editor, viewport)
  const unit = zoom * (zoom < 12 ? 4 : 1)
  return (
    <>
      <svg id="drawing" data-mode={tool} ref={svg} aria-label="2D floor plan" {...handlers}>
        <defs>
          <pattern id="dots" x={x} y={y} width={unit} height={unit} patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".85" fill="#cbd4ca" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
        <g transform={`translate(${x} ${y}) scale(${zoom})`}>
          <Floor
            plan={plan}
            rooms={rooms}
            floor={floor}
            selected={current?.id}
            review={review}
            font={Math.min(1, 15 / zoom)}
          />
          {box && <Rulers box={box} zoom={zoom} />}
          <g id="draft">
            <Draft box={draft} zoom={zoom} />
          </g>
        </g>
        {!box && (
          <text x="50%" y="50%" textAnchor="middle" fill="#52695f" fontWeight="700">
            Choose Draw room, then drag to start
          </text>
        )}
      </svg>
      <Stats plan={plan} rooms={rooms} floor={floor} />
      <div id="zoom" className="float">
        <Button id="minus" name="minus" title="Zoom out" onClick={() => zoomBy(0.8)} />
        <span id="percent">{Math.round((zoom / fit) * 100)}%</span>
        <Button id="plus" name="plus" title="Zoom in" onClick={() => zoomBy(1.25)} />
        <Button id="fit" name="scan" title="Fit plan" onClick={viewport.fit} />
      </div>
    </>
  )
}
