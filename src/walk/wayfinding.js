import * as THREE from 'three'
import { at, center } from '../plan/geometry.js'
import { walls } from '../plan/layout.js'
import { buildScene } from './scene'
import { bindControls } from './controls'

export function walkthrough(host, plan, room, landing, track, onRoom, onLanding) {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  host.append(canvas)
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 400)
  const forward = new THREE.Vector3()
  const floor = room.floor
  const segments = walls(plan, floor)
  const { scene, dispose } = buildScene(plan, floor, segments)
  const keys = new Set()
  let yaw, pitch, frame, last, near

  function reset(atLanding = false) {
    const pos = atLanding && plan.stairs ? plan.stairs : center(room)
    camera.position.set(pos.x, 5.25, pos.y)
    yaw = floor === 2 ? -1.94 : 0
    pitch = floor === 2 ? -0.46 : -0.2
    requestFrame()
  }

  function look(dx, dy) {
    yaw -= dx * 0.005
    pitch = Math.max(-1.4, Math.min(1.2, pitch - dy * 0.005))
  }

  function clear(x, y) {
    if (!at(plan, floor, x, y)) return false
    return segments.every((s) => {
      const a = s.axis === 'x' ? x : y
      const b = s.axis === 'x' ? y : x
      const dx = Math.max(s.start - a, 0, a - s.start - s.width)
      const dy = b - s.line
      return dx * dx + dy * dy > 0.42 * 0.42
    })
  }

  function move(travel) {
    const dir = (a, b) => Number(keys.has(a) || keys.has(b))
    const f = dir('w', 'arrowup') - dir('s', 'arrowdown')
    const r = dir('d', 'arrowright') - dir('a', 'arrowleft')
    const pos = camera.position
    const dx = travel * (Math.sin(yaw) * f - Math.cos(yaw) * r)
    const dz = travel * (Math.cos(yaw) * f + Math.sin(yaw) * r)
    if (dx && clear(pos.x + dx, pos.z)) pos.x += dx
    if (dz && clear(pos.x, pos.z + dz)) pos.z += dz
    const entered = at(plan, floor, pos.x, pos.z)
    if (entered && entered !== room) {
      room = entered
      onRoom(room.id)
    }
  }

  function loop(t) {
    frame = null
    if (keys.size) {
      move(Math.max(0, Math.min(0.05, (t - last) / 1000)) * 5)
      last = t
      frame = requestAnimationFrame(loop)
    }
    const pos = camera.position
    const next = Boolean(
      plan.stairs && Math.hypot(pos.x - plan.stairs.x, pos.z - plan.stairs.y) < 3.2,
    )
    if (near !== next) {
      near = next
      onLanding(near)
    }
    camera.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ')
    track(pos, camera.getWorldDirection(forward))
    renderer.render(scene, camera)
  }

  function requestFrame() {
    if (frame != null) return
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }

  function resize() {
    if (!host.clientWidth) return
    renderer.setSize(host.clientWidth, host.clientHeight)
    camera.aspect = host.clientWidth / host.clientHeight
    camera.updateProjectionMatrix()
    requestFrame()
  }

  const unbind = bindControls(canvas, keys, look, requestFrame)
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  reset(landing)
  // The new floor and its marker must become visible together, before the next input.
  cancelAnimationFrame(frame)
  loop(performance.now())
  return {
    reset,
    stop() {
      unbind()
      observer.disconnect()
      cancelAnimationFrame(frame)
      dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
