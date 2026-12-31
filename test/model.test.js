import test from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../src/plan/plans.js'
import { validate } from '../src/plan/validation.js'
import { propose } from '../src/plan/proposals.js'
import { walls, unreachable } from '../src/plan/layout.js'
import { removeRoom } from '../src/plan/edits.js'

const apply = (plan, kind, extras = {}) =>
  propose(plan, {
    summary: 'preview',
    actions: [
      { kind, target: 'living', side: 'north', width: 0, depth: 0, name: 'Bedroom', ...extras },
    ],
  })
test('sample has a single shared wall interrupted by a doorway', () => {
  const p = validate(sample())
  assert.deepEqual(
    walls(p, 1)
      .filter((w) => w.axis === 'x' && w.line === 12)
      .map((w) => [w.start, w.width]),
    [
      [0, 7],
      [11, 7],
    ],
  )
  assert.deepEqual(unreachable(p), [])
  p.doors = []
  assert.equal(unreachable(p)[0].name, 'Kitchen')
})
test('office, garage and story are additive; removal restores the original', () => {
  const original = sample()
  const office = apply(original, 'addRoom', { side: 'west', width: 10, depth: 12, name: 'Office' })
  assert.equal(office.rooms[2].x, -10)
  assert.equal(original.rooms.length, 2)
  const garage = apply(office, 'addGarage', {
    target: 'kitchen',
    side: 'east',
    width: 12,
    depth: 20,
    name: 'Garage',
  })
  assert.equal(garage.doors.length, 4)
  assert.equal(garage.doors[3].width, 8)
  assert.equal(garage.rooms[3].x, 18)
  const upper = apply(garage, 'addStory')
  assert.deepEqual(upper.stairs, { x: 9, y: 6 })
  assert.deepEqual(upper.rooms.slice(0, 4), garage.rooms)
  assert.deepEqual(upper.doors, garage.doors)
  assert.deepEqual(unreachable(upper), [])
  const restored = apply(upper, 'removeStory')
  assert.deepEqual(restored, garage)
  removeRoom(restored, garage.rooms[3].id)
  assert.deepEqual(restored, office)
})
test('rejects unsupported, overlapping and incomplete changes', () => {
  assert.throws(() => apply(sample(), 'execute'), /Unsupported/)
  assert.throws(() => apply(sample(), 'addRoom', { side: 'south', width: 8, depth: 8 }), /overlap/)
  assert.throws(() => apply(sample(), 'addStory', { target: 'fake' }), /existing/)
  const p = apply(sample(), 'addStory')
  assert.throws(() => apply(p, 'addStory'), /two stories/)
  p.stairs.x = 100
  assert.throws(() => validate(p), /landing/)
  const house = sample()
  house.rooms[0].w = 8
  assert.throws(() => validate(house), /opening/i)
})
