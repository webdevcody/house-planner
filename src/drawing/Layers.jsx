import { memo } from 'react'
import { Furniture } from './Furniture'

export const Room = memo(function Room({ room, chosen, landing, changed, font }) {
  const { x, y, w, h, name, id } = room
  const cx = w / 2 + (/living|bed/i.test(name) && w >= 14 ? 1.8 : 0)
  const cy = h / 2 - (landing ? 2.25 : 0)
  const size = Math.min(font, (w - 1) / Math.max(5, name.length * 0.58))
  return (
    <g data-room={id} transform={`translate(${x} ${y})`} textAnchor="middle">
      <rect width={w} height={h} fill={changed ? '#d6eee5' : palette(name)} />
      <Furniture room={room} />
      <text x={cx} y={cy - 0.08} fontSize={size} fill="#283f39" fontWeight="750">
        {name}
      </text>
      <text x={cx} y={cy + size * 1.4} fontSize={size * 0.8} fill="#556961" fontWeight="600">
        {w} × {h} ft
      </text>
      {chosen && (
        <rect
          x=".22"
          y=".22"
          width={w - 0.44}
          height={h - 0.44}
          fill="#175c4e09"
          stroke="#268a70"
          strokeWidth=".13"
        />
      )}
    </g>
  )
})

export const Openings = memo(function Openings({ doors, floor }) {
  return doors.map(({ floor: level, axis, line, start, width }, i) => {
    if (level !== floor) return null
    const transform =
      axis === 'x' ? `translate(${start} ${line})` : `translate(${line} ${start}) rotate(90)`
    return (
      <g
        key={i}
        transform={transform}
        data-door={i}
        cursor="pointer"
        stroke="#6d837d"
        strokeWidth=".085"
        fill="none"
      >
        {width > 6 ? (
          <rect y="-.14" width={width} height=".28" />
        ) : (
          <path d={`M0 0V${-width}A${width} ${width} 0 0 1 ${width} 0`} />
        )}
        <rect width={width} y="-.36" height=".72" fill="transparent" stroke="none" />
      </g>
    )
  })
})

export function Stairs({ stairs }) {
  return (
    <g transform={`translate(${stairs.x} ${stairs.y})`} stroke="#49756a" strokeWidth=".07">
      <rect x="-1.8" y="-1.2" width="3.6" height="2.4" rx=".1" fill="#f5fbf7" />
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M${-1.35 + i * 0.45} -1.2v2.4`} stroke="#73958c" strokeWidth=".05" />
      ))}
      <path d="M-1.5 0H1.5L1 -.35M1.5 0L1 .35" strokeWidth=".12" fill="none" />
    </g>
  )
}

function Ruler({ span, zoom, transform }) {
  return (
    <g transform={transform}>
      <path
        stroke="#86998e"
        strokeWidth={1 / zoom}
        d={`M0 0H${span}M0 -.27V.27M${span} -.27V.27`}
      />
      <text
        x={span / 2}
        y={-5 / zoom}
        fontSize={12 / zoom}
        fill="#62746e"
        fontWeight="650"
        textAnchor="middle"
      >
        {span} ft
      </text>
    </g>
  )
}

export function Rulers({ box: { x, y, w, h }, zoom }) {
  return (
    <>
      <Ruler span={w} zoom={zoom} transform={`translate(${x} ${y - 22 / zoom})`} />
      <Ruler span={h} zoom={zoom} transform={`translate(${x - 22 / zoom} ${y + h}) rotate(-90)`} />
    </>
  )
}
const palette = (name) =>
  /living/i.test(name)
    ? '#f5f1e6'
    : /kitchen/i.test(name)
      ? '#e4ede6'
      : /garage/i.test(name)
        ? '#ebece8'
        : /office/i.test(name)
          ? '#f4e8dc'
          : '#e9eef4'
