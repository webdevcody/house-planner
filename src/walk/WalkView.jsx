import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../editor/Button'
import { wallPath } from '../plan/layout.js'
import { heading, mapFrame } from './minimap'
import { walkthrough } from './wayfinding'

export default function WalkView({ editor }) {
  const { plan, floor, rooms, current, select, stairs, landing, switchView, notify } = editor
  const host = useRef(null)
  const marker = useRef(null)
  const walker = useRef(null)
  const [near, setNear] = useState(false)
  const frame = useMemo(() => mapFrame(rooms), [rooms])
  const outline = useMemo(() => wallPath(plan, floor), [plan, floor])

  useLayoutEffect(() => {
    function track(position, forward) {
      const x = frame.x + position.x * frame.scale
      const y = frame.y + position.z * frame.scale
      marker.current.setAttribute('transform', `translate(${x} ${y}) rotate(${heading(forward)})`)
    }

    try {
      walker.current = walkthrough(host.current, plan, current, landing, track, select, setNear)
    } catch {
      switchView(false)
      notify('3D needs WebGL. Enable hardware acceleration and try again.')
      return
    }
    return () => walker.current.stop()
    // Crossing a door updates the selected room without resetting the camera.
  }, [plan, floor, editor.entry])

  return (
    <>
      <div id="scene" ref={host} />
      <div id="location">
        <svg id="minimap" viewBox="0 0 200 166" role="img" aria-labelledby="stats">
          <title>Current floor, facing direction and position</title>
          <g id="mapBody" transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`}>
            {rooms.map(({ x, y, w, h, id }) => (
              <rect
                key={id}
                x={x}
                y={y}
                width={w}
                height={h}
                className={current.id === id ? 'current' : ''}
              />
            ))}
            <path className="walls" d={outline} fill="none" />
            {plan.stairs && (
              <path
                className="steps"
                transform={`translate(${plan.stairs.x} ${plan.stairs.y})`}
                d="M-1.8 -1.2h3.6v2.4h-3.6Z M-1.2 -1.2v2.4M-.6 -1.2v2.4M0 -1.2v2.4M.6 -1.2v2.4M1.2 -1.2v2.4"
              />
            )}
          </g>
          <g id="mapMarker" ref={marker} stroke="white" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M0 -17L7 -7L0 -9L-7 -7Z" fill="#a7390d" />
            <circle r="6.5" fill="#d54c14" />
            <circle r="2" fill="white" stroke="none" />
          </g>
        </svg>
        <div id="stats">
          Floor {floor} · {current.name}
        </div>
      </div>
      <div id="walkBar" className="float">
        <Button
          id="lookHome"
          name="crosshair"
          title="Recenter view"
          onClick={() => walker.current.reset()}
        />
        <span>WASD to move · Drag to look</span>
        <button id="stairs" className="primary" hidden={!near} onClick={stairs}>
          {floor === 1 ? 'Go up' : 'Go down'}
        </button>
      </div>
    </>
  )
}
