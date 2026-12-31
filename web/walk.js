import * as THREE from './three.module.js'
import { at, walls, center } from './model.js'
import { minimap } from './minimap.js'

export function walkthrough(host, onRoom, onLanding) {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  host.append(canvas)
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 400)
  const forward = new THREE.Vector3()
  const map = minimap(document.querySelector('#minimap'))
  camera.rotation.order = 'YXZ'
  let scene, plan, floor, segments, room, yaw, pitch, drag, frame, last
  const keys = new Set()
  function resize() {
    if (!host.clientWidth) return
    renderer.setSize(host.clientWidth, host.clientHeight)
    camera.aspect = host.clientWidth / host.clientHeight
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(host)
  const cube = new THREE.BoxGeometry()
  function block(x, y, z, w, h, d, color) {
    const mesh = new THREE.Mesh(cube, new THREE.MeshStandardMaterial({ color, roughness: 0.95 }))
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    scene.add(mesh)
  }
  function along(part, y, height, depth, color) {
    const m = part.start + part.width / 2
    if (part.axis === 'x') block(m, y, part.line, part.width, height, depth, color)
    else block(part.line, y, m, depth, height, part.width, color)
  }
  function build() {
    scene = new THREE.Scene()
    scene.background = new THREE.Color(0xd8e8ec)
    scene.add(new THREE.HemisphereLight(0xfffaf2, 0xe8dccc, 2.15))
    const sun = new THREE.DirectionalLight(0xfff4dd, 1.6)
    sun.position.set(6, 8, 4)
    scene.add(sun)
    segments = walls(plan, floor)
    map.draw(plan, floor, segments)
    for (const r of plan.rooms.filter((r) => r.floor === floor)) {
      const { x, y } = center(r)
      const garage = /garage/i.test(r.name)
      block(x, -0.08, y, r.w, 0.16, r.h, garage ? 0xb4b9b5 : 0xd6b38b)
      for (let i = 1; i < r.w; i += garage ? 3 : 1)
        block(r.x + i, 0.002, y, 0.015, 0.006, r.h, garage ? 0x989e9b : 0xa88d71)
      block(x, 9.05, y, r.w, 0.1, r.h, 0xfffdf9)
      block(x, 8.93, y, 2, 0.14, 0.85, 0xfff5d6)
      if (r.w >= 10 && r.h >= 8 && /living/i.test(r.name)) {
        block(r.x + 2, 1, y, 2.8, 1.65, 7.8, 0x91a89d)
        block(r.x + 0.85, 2.1, y, 0.65, 1.8, 7.8, 0x789688)
        for (const dz of [-3.65, 3.65]) block(r.x + 2, 2, y + dz, 2.8, 1, 0.5, 0x789688)
        block(r.x + 5, 0.03, y, 6, 0.05, 8, 0xe3d9c6)
        block(r.x + 5, 1.3, y, 1.9, 0.24, 3.6, 0xb5895b)
        for (const dz of [-1.5, 1.5]) block(r.x + 5, 0.64, y + dz, 1.45, 1.2, 0.12, 0x76583b)
      } else if (/kitchen/i.test(r.name)) {
        block(x, 1.5, r.y + r.h - 1.25, r.w - 1, 3, 1.9, 0x547368)
        block(x, 3.1, r.y + r.h - 1.25, r.w - 0.8, 0.21, 2.1, 0xf3eadb)
        for (let i = 1; i < r.w - 1; i += 2)
          block(r.x + i, 2.6, r.y + r.h - 2.23, 0.55, 0.07, 0.1, 0xd7b987)
      } else if (/bed/i.test(r.name) && r.w >= 12 && r.h >= 8) {
        block(r.x + 2.8, 0.8, r.y + 3.8, 4.4, 1.6, 6.6, 0xfaf5e8)
        block(r.x + 2.8, 1.7, r.y + 4.7, 4.5, 0.35, 4.85, 0x899fa6)
        block(r.x + 2.8, 1.85, r.y + 1.4, 3.8, 0.5, 1.3, 0xeae6df)
      }
    }
    for (const part of segments) {
      along(part, 4.5, 9, 0.22, part.axis === 'x' ? 0xf3eadb : 0xdbe3d9)
      along(part, 0.2, 0.4, 0.3, 0xfffcf5)
      along(part, 8.85, 0.3, 0.3, 0xfaf9ef)
    }
    for (const d of plan.doors.filter((d) => d.floor === floor)) {
      along(d, 8, 2, 0.22, 0xf3eadb)
      along(d, 7, 0.22, 0.35, 0xa2825f)
      for (const start of [d.start - 0.1, d.start + d.width - 0.1])
        along({ ...d, start, width: 0.2 }, 3.5, 7, 0.35, 0xab8963)
    }
    if (plan.stairs) {
      const { x, y } = plan.stairs
      for (let i = 0; i < 6; i++)
        block(x - 1.5 + i * 0.6, 0.06 * (i + 1), y, 0.58, 0.12 * (i + 1), 2.3, 0x528472)
    }
  }
  function clear(x, y) {
    if (!at(plan, floor, x, y)) return false
    return segments.every((s) => {
      const [a, b] = s.axis === 'x' ? [x, y] : [y, x]
      return Math.hypot(Math.max(s.start - a, 0, a - s.start - s.width), b - s.line) > 0.42
    })
  }
  function loop(t) {
    const travel = Math.min(0.05, (t - last) / 1000) * 5
    last = t
    const dir = (a, b) => Number(keys.has(a) || keys.has(b))
    const f = dir('w', 'arrowup') - dir('s', 'arrowdown')
    const r = dir('d', 'arrowright') - dir('a', 'arrowleft')
    const pos = camera.position,
      dx = travel * (Math.sin(yaw) * f - Math.cos(yaw) * r),
      dz = travel * (Math.cos(yaw) * f + Math.sin(yaw) * r)
    if (clear(pos.x + dx, pos.z)) pos.x += dx
    if (clear(pos.x, pos.z + dz)) pos.z += dz
    const entered = at(plan, floor, pos.x, pos.z)
    if (entered && entered !== room) {
      room = entered
      onRoom(room)
    }
    onLanding(
      Boolean(plan.stairs && Math.hypot(pos.x - plan.stairs.x, pos.z - plan.stairs.y) < 3.2),
    )
    camera.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ')
    map.track(room, pos, camera.getWorldDirection(forward))
    renderer.render(scene, camera)
    frame = requestAnimationFrame(loop)
  }
  function stop() {
    cancelAnimationFrame(frame)
    keys.clear()
    drag = null
    scene?.traverse((m) => m.material?.dispose())
  }
  window.addEventListener('keydown', (e) => {
    if (
      !host.hidden &&
      !e.target.closest('input,textarea,dialog') &&
      !document.querySelector('dialog[open]')
    )
      keys.add(e.key.toLowerCase())
    if (e.key === 'Escape') drag = null
  })
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur', () => keys.clear())
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY]
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    yaw -= (e.clientX - drag[0]) * 0.005
    pitch = Math.max(-1.4, Math.min(1.2, pitch - (e.clientY - drag[1]) * 0.005))
    drag = [e.clientX, e.clientY]
  }
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null)
  function reset(landing = false) {
    const pos = landing && plan.stairs ? plan.stairs : center(room)
    camera.position.set(pos.x, 5.25, pos.y)
    yaw = floor === 2 ? -1.94 : 0
    pitch = floor === 2 ? -0.46 : -0.2
  }
  return {
    stop,
    reset,
    start(p, r, landing) {
      stop()
      plan = p
      floor = r.floor
      room = r
      resize()
      build()
      reset(landing)
      last = performance.now()
      frame = requestAnimationFrame(loop)
    },
  }
}
