import { memo } from 'react'

function Box({ x, y, w, h, fill, r = 0.1 }) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
}

function Living({ w }) {
  return (
    <g stroke="#b1b9ad" strokeWidth=".065">
      <Box x={1} y={1} w={6.6} h={9} fill="#ebe9df" r={0.15} />
      <Box x={1.2} y={1.25} w={2.9} h={7.8} fill="#fdfcf7" r={0.28} />
      {[1.6, 3.95, 6.3].map((y) => (
        <Box key={y} x={1.8} y={y} w={2.25} h={2.35} fill="#fafaf5" r={0.18} />
      ))}
      {[1.3, 8.6].map((y) => (
        <Box key={y} x={1.15} y={y} w={3} h={0.45} fill="#fffdf8" />
      ))}
      <Box x={5} y={3.4} w={1.85} h={3.6} fill="#d9c6ad" r={0.42} />
      <Box x={w - 1.6} y={3} w={1.16} h={5.4} fill="#e1d7c6" />
      <Box x={w - 1.55} y={3.8} w={0.26} h={3.8} fill="#78827f" />
      <g transform={`translate(${w - 1.8} 1.7)`} fill="#a1bba1" stroke="#799878">
        {[0, 60, 120, 180, 240, 300].map((d) => (
          <ellipse key={d} rx=".34" ry=".71" cy="-.51" transform={`rotate(${d})`} />
        ))}
      </g>
    </g>
  )
}

function Kitchen({ w, h }) {
  return (
    <g stroke="#b1bcb8" strokeWidth=".065">
      <Box x={0.3} y={h - 2.3} w={w - 0.6} h={2} fill="#fffefa" />
      <Box x={0.3} y={0.3} w={2} h={h - 2.6} fill="#fffefa" />
      <Box x={0.53} y={3} w={1.55} h={2.5} fill="#e5e9e6" />
      {[0.94, 1.65].map((cx) =>
        [3.7, 4.8].map((cy) => (
          <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r=".28" fill="#fafaf8" />
        )),
      )}
      <Box x={w / 2 - 1.45} y={h - 2.1} w={2.9} h={1.6} fill="#e5e9e6" />
      <Box x={w / 2 - 1.25} y={h - 1.9} w={2.5} h={1.2} fill="#f9fbfa" />
      <Box x={w - 3.4} y={h - 2.3} w={3.1} h={2} fill="#e5e9e6" />
    </g>
  )
}

export const Furniture = memo(function Furniture({ room }) {
  if (room.w < 9 || room.h < 8) return null
  if (/living/i.test(room.name)) return <Living w={room.w} />
  if (/kitchen/i.test(room.name)) return <Kitchen w={room.w} h={room.h} />
  if (/bed/i.test(room.name))
    return (
      <g stroke="#9da9b2" strokeWidth=".065">
        <Box x={0.7} y={0.5} w={4.5} h={6.6} fill="#fdfdfc" />
        <Box x={0.9} y={0.85} w={1.9} h={1.2} fill="#eceff1" />
        <Box x={3} y={0.85} w={1.9} h={1.2} fill="#eceff1" />
        <Box x={0.7} y={2.5} w={4.5} h={4.6} fill="#dbe2ea" />
      </g>
    )
  return null
})
