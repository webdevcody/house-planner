import test from 'node:test'
import assert from 'node:assert/strict'
import { heading, mapFrame } from '../src/walk/minimap.js'

test('minimap keeps a fixed orientation and leaves room for the marker on every edge', () => {
  for (const [w, h] of [
    [4, 4],
    [4, 100],
    [100, 4],
  ]) {
    const rooms = [
      { x: -70, y: -42, w, h },
      { x: -70 + w, y: -42 + h, w, h },
    ]
    const { scale, x, y } = mapFrame(rooms)
    assert.ok(scale > 0)
    assert.ok(Math.abs(x + (w - 70) * scale - 100) < 1e-8)
    assert.ok(Math.abs(y + (h - 42) * scale - 83) < 1e-8)
    assert.ok(w * scale <= 80 && h * scale <= 63)
  }
})

test('the arrow turns with camera direction on the ground plane, ignoring pitch', () => {
  assert.equal(heading({ x: 0, y: 0, z: -1 }), 0)
  assert.equal(heading({ x: 1, y: 0, z: 0 }), 90)
  assert.equal(heading({ x: 0, y: 0, z: 1 }), 180)
  assert.equal(heading({ x: -1, y: 0, z: 0 }), -90)
  assert.equal(heading({ x: 0.5, y: -Math.SQRT1_2, z: -0.5 }), 45)
})
