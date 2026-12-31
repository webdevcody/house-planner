import { useLayoutEffect, useRef, useState } from 'react'
import { edge, sides, snap } from '../plan/geometry.js'

export function nearestOpening(rooms, x, y, zoom, width) {
  const edges = rooms.flatMap((room) => sides.map((side) => edge(room, side)))
  const distance = (d) => Math.abs(d.line - (d.axis === 'x' ? y : x))
  const closest = edges
    .filter((d) => {
      const pos = d.axis === 'x' ? x : y
      return pos >= d.start && pos <= d.start + d.width && distance(d) < 15 / zoom
    })
    .sort((a, b) => distance(a) - distance(b))[0]
  if (!closest) return null
  return { ...closest, width, start: snap((closest.axis === 'x' ? x : y) - width / 2) }
}

export function useViewport(box) {
  const svg = useRef(null)
  const [view, setView] = useState({ zoom: 1, fit: 1, x: 0, y: 0 })

  function fit() {
    const { clientWidth: width, clientHeight: height } = svg.current
    if (!width) return
    const zoom = box
      ? Math.max(0.2, Math.min(42, (width - 150) / box.w, (height - 215) / box.h))
      : 22
    setView({
      zoom,
      fit: zoom,
      x: width / 2 + 14 - (box ? box.x + box.w / 2 : 0) * zoom,
      y: height / 2 + 5 - (box ? box.y + box.h / 2 : 0) * zoom,
    })
  }

  function zoomBy(factor, x = svg.current.clientWidth / 2, y = svg.current.clientHeight / 2) {
    setView((view) => {
      const zoom = Math.max(view.fit * 0.35, Math.min(100, view.zoom * factor))
      return {
        ...view,
        zoom,
        x: x - ((x - view.x) * zoom) / view.zoom,
        y: y - ((y - view.y) * zoom) / view.zoom,
      }
    })
  }

  useLayoutEffect(() => {
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(svg.current)
    return () => observer.disconnect()
  }, [box])

  useLayoutEffect(() => {
    const node = svg.current
    function wheel(event) {
      event.preventDefault()
      const rect = node.getBoundingClientRect()
      zoomBy(event.deltaY > 0 ? 0.9 : 1.1, event.clientX - rect.left, event.clientY - rect.top)
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [])

  return { svg, view, setView, fit, zoomBy }
}
