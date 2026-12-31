#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const args = process.argv.slice(2)
assert.equal(args.at(-1), '-')
assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only')
assert.equal(args[args.indexOf('--disable') + 1], 'shell_tool')
assert.ok(args.includes('--ignore-user-config') && args.includes('--ephemeral'))
assert.ok(process.cwd().includes('house-planner-'))
assert.equal(
  JSON.parse(readFileSync(args[args.indexOf('--output-schema') + 1])).additionalProperties,
  false,
)
const { prompt, plan } = JSON.parse(readFileSync(0, 'utf8').trim().split('\n').at(-1))
const action = {
  kind: 'addStory',
  target: 'living',
  name: 'Bedroom',
  side: 'north',
  width: 0,
  depth: 0,
}
let summary = 'Add a bedroom above the living room and a stair connection on each floor.'
if (/garage/i.test(prompt)) {
  Object.assign(action, {
    kind: 'addGarage',
    target: 'kitchen',
    name: 'Garage',
    width: 12,
    depth: 20,
    side: 'east',
  })
  summary = 'Attach a garage to the east side of the kitchen with two openings.'
}
if (/office/i.test(prompt)) {
  Object.assign(action, { kind: 'addRoom', name: 'Office', width: 10, depth: 12, side: 'west' })
  summary = 'Connect an office to the west wall of the living room.'
}
if (/remove/i.test(prompt)) action.kind = 'removeStory'
if (prompt === 'unsupported') action.kind = 'shell'
if (prompt === 'timeout') setTimeout(() => {}, 2000)
if (prompt === 'signed out') process.exit(1)
if (prompt === 'clarify') summary = 'Which side?'
assert.ok(plan.rooms.length)
writeFileSync(
  args[args.indexOf('--output-last-message') + 1],
  prompt === 'invalid'
    ? '{'
    : JSON.stringify({ summary, actions: prompt === 'clarify' ? [] : [action] }),
)
