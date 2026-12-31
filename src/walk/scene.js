import * as THREE from 'three'
import { center } from '../plan/geometry.js'

export function buildScene(plan, floor, segments) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xd8e8ec)
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xe8dccc, 2.15))
  const sun = new THREE.DirectionalLight(0xfff4dd, 1.6)
  sun.position.set(6, 8, 4)
  scene.add(sun)

  // All solids share one cube, with transforms and colors uploaded once per floor.
  const blocks = []
  function block(x, y, z, w, h, d, color) {
    blocks.push({ x, y, z, w, h, d, color })
  }
  function along(part, y, height, depth, color) {
    const m = part.start + part.width / 2
    if (part.axis === 'x') block(m, y, part.line, part.width, height, depth, color)
    else block(part.line, y, m, depth, height, part.width, color)
  }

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

  const geometry = new THREE.BoxGeometry()
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  const mesh = new THREE.InstancedMesh(geometry, material, blocks.length)
  const matrix = new THREE.Matrix4()
  const tint = new THREE.Color()
  blocks.forEach(({ x, y, z, w, h, d, color }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
    mesh.setColorAt(i, tint.setHex(color))
  })
  scene.add(mesh)
  return {
    scene,
    dispose() {
      mesh.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}
