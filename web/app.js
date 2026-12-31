import {
  addStory,
  at,
  empty,
  propose,
  removeRoom,
  removeStory,
  requireValid,
  sample,
  unreachable,
  validate,
} from './model.js'
import { drafting } from './drawing.js'
import { walkthrough } from './walk.js'

// The CLI bridge only serves the editor at the loopback root.
const local = location.hostname === '127.0.0.1' && location.pathname === '/'
const $ = (selector) => document.querySelector(selector)
const all = (selector) => [...document.querySelectorAll(selector)]
const show = (selector, visible) => $(selector).toggleAttribute('hidden', !visible)
const text = (selector, value) => ($(selector).textContent = value)
const icons = () =>
  all('[data-icon]').forEach((el) => {
    el.style.setProperty('--icon', `url("./icons/${el.dataset.icon}.svg")`)
    if (el.title) el.setAttribute('aria-label', el.title)
  })
const history = [],
  future = []
let floor = 1,
  selected = null,
  review = null,
  walking = false,
  walker,
  revision = 0,
  busy = false,
  timer
const storageKey = 'house-planner:v1'
const active = () => review?.plan ?? plan
const rooms = () => active().rooms.filter((r) => r.floor === floor)
const current = () => rooms().find((r) => r.id === selected)
const notify = (message) => {
  text('#toast', message)
  show('#toast', true)
  clearTimeout(timer)
  timer = setTimeout(() => show('#toast', false), 4300)
}
function load() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) return validate(JSON.parse(raw))
  } catch {
    try {
      const backup = validate(JSON.parse(localStorage.getItem(storageKey + ':backup')))
      notify('Recovered the previous local save.')
      return backup
    } catch {
      notify('Could not load a saved plan. Showing the sample.')
    }
  }
  return sample()
}
let plan = load()
function save() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) {
      try {
        validate(JSON.parse(raw))
        localStorage.setItem(storageKey + ':backup', raw)
      } catch {}
    }
    localStorage.setItem(storageKey, JSON.stringify(plan))
    text('#status', 'Saved locally')
  } catch {
    text('#status', 'Not saved')
    notify('Local storage unavailable. Keep this tab open.')
  }
}
function modal(content) {
  const dialog = $('#dialog')
  dialog.innerHTML = content
  icons()
  dialog.showModal()
  $('#cancel').onclick = () => dialog.close()
}
function confirmChange(title, description, action, label = 'Remove') {
  modal(
    '<h2></h2><p></p><div class="actions"><button id="cancel">Cancel</button><button id="confirm" class="primary"></button></div>',
  )
  text('dialog h2', title)
  text('dialog p', description)
  text('#confirm', label)
  $('#confirm').onclick = () => {
    $('#dialog').close()
    action()
  }
}
const loss = (p) =>
  'Remove ' +
  p.rooms
    .filter((r) => r.floor === 2)
    .map((r) => r.name)
    .join(', ') +
  ', upstairs openings and both stair markers? You can undo this.'
function chooseTool(mode) {
  if (review && mode !== 'pan' && mode !== 'select')
    return notify('Apply or discard the preview first.')
  $('#drawing').dataset.mode = mode
  all('[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === mode))
  const tips = {
    room: 'Drag a rectangle at least 4 × 4 ft. Edges snap every 6 in.',
    door: 'Click a wall to place a 3 ft doorway.',
    vehicle: 'Click a wall for an 8 ft vehicle opening.',
    pan: 'Drag the plan to move it.',
  }
  text('#guide', tips[mode] ?? '')
  show('#guide', Boolean(tips[mode]) && !walking)
  if (mode !== 'select') show('#inspector', false)
}
function context() {
  text('#context', `Floor ${floor}${current() ? ` · ${current().name}` : ''}`)
  const area = rooms().reduce((s, r) => s + r.w * r.h, 0)
  text(
    '#stats',
    walking
      ? `Floor ${floor} · ${current()?.name ?? 'Walk'}`
      : `${rooms().length} ${rooms().length === 1 ? 'room' : 'rooms'}  ·  ${area.toLocaleString()} ft²`,
  )
  const isolated = unreachable(active()).filter((r) => r.floor === floor)
  if (!walking && isolated.length) $('#stats').textContent += ` · ${isolated.length} disconnected`
}
function render(reset = true, landing = false) {
  if (!active().stairs) floor = 1
  if (!current()) selected = null
  if (walking && !rooms().length) walking = false
  show('#scene', walking)
  show('#minimap', walking)
  show('#drawing', !walking)
  for (const id of ['#tools', '#zoom']) show(id, !walking)
  show('#walkBar', walking)
  show('#stairs', false)
  show('#inspector', false)
  show('#floorMenu', false)
  text('#floor', `Floor ${floor}`)
  $('#undo').disabled = !history.length || !!review
  $('#redo').disabled = !future.length || !!review
  $('#walk').disabled = !rooms().length
  $('#walk').classList.toggle('active', walking)
  $('#plan').classList.toggle('active', !walking)
  $('#files').disabled = !!review
  $('#send').disabled = !local || busy || !!review
  $('textarea').disabled = !local || busy || !!review
  if (walking) {
    selected = (current() || rooms()[0]).id
    chooseTool('select')
    try {
      walker ??= walkthrough(
        $('#scene'),
        (r) => {
          selected = r.id
          context()
        },
        (isNear) => {
          if ($('#stairs').hidden === isNear) show('#stairs', isNear)
        },
      )
      text('#stairs', floor === 1 ? 'Go up' : 'Go down')
      walker.start(active(), current(), landing)
    } catch {
      walking = false
      notify('3D needs WebGL. Enable hardware acceleration and try again.')
      return render()
    }
  } else {
    walker?.stop()
    board.show(active(), floor, selected, review ? plan : null, reset)
  }
  context()
}
function install(next, atFloor, room) {
  revision++
  plan = next
  floor = atFloor ?? floor
  selected = room ?? null
  save()
  chooseTool('select')
  render()
}
function commit(next, atFloor, room) {
  validate(next)
  history.push(plan)
  if (history.length > 60) history.shift()
  future.length = 0
  install(next, atFloor, room)
}
function edit(change, atFloor, room) {
  if (review) return notify('Apply or discard the preview first.')
  try {
    const copy = structuredClone(plan)
    change(copy)
    commit(copy, atFloor, room)
  } catch (e) {
    notify(e.message)
  }
}
function restore(from, to) {
  if (!from.length || review) return
  to.push(plan)
  install(from.pop())
}
function inspect(id) {
  selected = id
  render(false)
  const r = current()
  if (!r || review) return
  $('#inspector').innerHTML = `<form>
    <div class="row"><strong>Room · ${r.w * r.h} ft²</strong><button type="button" title="Close" data-icon="x" id="closeRoom"></button></div>
    <label>Name<input id="name" required maxlength="40"></label>
    <div class="row"><label>Width (ft)<input id="width" type="number" min="4" max="100" step=".5" value="${r.w}" required></label>
    <label>Depth (ft)<input id="depth" type="number" min="4" max="100" step=".5" value="${r.h}" required></label></div>
    <div class="row"><button type="button" class="danger" data-icon="trash-2" title="Delete room" id="deleteRoom"></button><button class="primary">Save room</button></div></form>`
  $('#name').value = r.name
  show('#inspector', true)
  icons()
  $('#closeRoom').onclick = () => inspect(null)
  $('#inspector form').onsubmit = (e) => {
    e.preventDefault()
    edit(
      (p) => {
        const room = p.rooms.find((a) => a.id === id)
        const w = $('#width').valueAsNumber,
          h = $('#depth').valueAsNumber
        const dx = w - room.w,
          dy = h - room.h
        // Move a full shared boundary together; partial boundaries must still validate.
        for (const other of p.rooms.filter((a) => a.floor === floor && a !== room)) {
          if (other.x === room.x + room.w && other.y === room.y && other.h === room.h) {
            other.x += dx
            other.w -= dx
          }
          if (other.y === room.y + room.h && other.x === room.x && other.w === room.w) {
            other.y += dy
            other.h -= dy
          }
        }
        for (const d of p.doors.filter((d) => d.floor === floor)) {
          if (
            d.axis === 'x' &&
            d.line === room.y + room.h &&
            d.start >= room.x &&
            d.start < room.x + room.w
          )
            d.line += dy
          if (
            d.axis === 'y' &&
            d.line === room.x + room.w &&
            d.start >= room.y &&
            d.start < room.y + room.h
          )
            d.line += dx
        }
        Object.assign(room, { name: $('#name').value.trim(), w, h })
      },
      floor,
      id,
    )
  }
  $('#deleteRoom').onclick = () =>
    confirmChange('Delete room?', `Remove ${r.name} and its openings?`, () =>
      edit((p) => removeRoom(p, id)),
    )
}
const board = drafting({
  select: inspect,
  notify,
  create(box) {
    const id = crypto.randomUUID()
    edit(
      (p) => p.rooms.push({ ...box, id, floor, name: 'Room ' + (p.rooms.length + 1) }),
      floor,
      id,
    )
    if (current()?.id === id) inspect(id)
  },
  door: (d) => edit((p) => p.doors.push(d)),
  removeDoor: (i) =>
    confirmChange(
      'Close this opening?',
      'The wall will be restored.',
      () => edit((p) => p.doors.splice(i, 1)),
      'Close opening',
    ),
})
all('[data-tool]').forEach((b) => (b.onclick = () => chooseTool(b.dataset.tool)))
$('#undo').onclick = () => restore(history, future)
$('#redo').onclick = () => restore(future, history)
$('#fit').onclick = board.resize
$('#minus').onclick = () => board.changeZoom(0.8)
$('#plus').onclick = () => board.changeZoom(1.25)
$('#walk').onclick = () => {
  walking = true
  render()
}
$('#plan').onclick = () => {
  walking = false
  render()
}
$('#lookHome').onclick = () => walker.reset()
$('#stairs').onclick = () => {
  floor = 3 - floor
  selected = at(active(), floor, active().stairs.x, active().stairs.y).id
  render(true, true)
}
$('#floor').onclick = () => {
  const menu = $('#floorMenu')
  if (!menu.hidden) {
    menu.hidden = true
    return
  }
  menu.innerHTML =
    '<button data-floor="1">Floor 1</button>' +
    (active().stairs ? '<button data-floor="2">Floor 2</button>' : '') +
    (review
      ? ''
      : plan.stairs
        ? '<button id="removeFloor" class="danger">Remove floor 2</button>'
        : '<button id="addFloor" data-icon="plus">Add floor 2</button>')
  icons()
  menu.hidden = false
  all('[data-floor]').forEach(
    (b) =>
      (b.onclick = () => {
        floor = Number(b.dataset.floor)
        selected = null
        render()
      }),
  )
  if ($('#addFloor'))
    $('#addFloor').onclick = () => {
      menu.hidden = true
      edit((p) => addStory(p, current() || rooms()[0]), 2)
    }
  if ($('#removeFloor'))
    $('#removeFloor').onclick = () => {
      menu.hidden = true
      confirmChange('Return to one story?', loss(plan), () => edit(removeStory, 1))
    }
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.floors')) show('#floorMenu', false)
})
$('#files').onclick = () => {
  modal(
    '<h2>My house</h2><p>Changes are saved in this browser. Starting over replaces this plan. You can undo until you close the tab.</p><div class="actions"><button id="cancel">Cancel</button><button id="sample">Load sample</button><button id="new" class="primary">Start blank</button></div>',
  )
  for (const [id, create] of [
    ['#new', empty],
    ['#sample', sample],
  ])
    $(id).onclick = () => {
      $('#dialog').close()
      commit(create(), 1)
      if (!plan.rooms.length) chooseTool('room')
    }
}
function assistant(open) {
  show('aside', open)
  $('#toggle').setAttribute('aria-expanded', String(open))
}
$('#toggle').onclick = () => {
  if (local) return assistant($('aside').hidden)
  modal(`<h2>Assistant runs locally</h2>
    <p>To ask Codex for layout changes, run House Planner on your computer with the Codex CLI.</p>
    <p>You can edit the plan and walk through it here. Your saved plan stays in this browser and won’t transfer to the local app.</p>
    <div class="actions">
      <a href="https://github.com/webdevcody/house-planner#run-locally" target="_blank" rel="noopener noreferrer">Local setup instructions</a>
      <button id="cancel" class="primary">Back to planner</button>
    </div>`)
}
$('#collapse').onclick = () => assistant(false)
document.addEventListener('keydown', (e) => {
  if ($('#dialog').open || e.target.matches('input,textarea')) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    $(e.shiftKey ? '#redo' : '#undo').click()
  }
  if (e.key === 'Escape') {
    chooseTool('select')
    show('#floorMenu', false)
    show('#inspector', false)
  }
})

const composer = $('textarea')
function message(value, kind = 'response') {
  const el = document.createElement('div')
  el.className = kind
  el.textContent = value
  $('#conversation').append(el)
  el.scrollIntoView({ block: 'nearest' })
  return el
}
function closeReview(note) {
  const previous = review
  review = null
  $('#review').replaceChildren()
  message(note)
  floor = previous.floor
  selected = previous.selected
  render()
}
function preview(response, request) {
  const next = propose(plan, response)
  review = { plan: next, floor, selected }
  const changes = next.rooms.filter(
    (r) => !plan.rooms.some((old) => old.id === r.id && r.name === old.name),
  )
  const losses = plan.rooms.filter((old) => !next.rooms.some((r) => r.id === old.id))
  floor = changes.at(-1)?.floor ?? 1
  selected = changes.at(-1)?.id ?? null
  const card = $('#review')
  card.innerHTML =
    '<strong>Preview · Not saved</strong><ul></ul><div class="actions"><button class="primary" id="apply">Apply</button><button id="revise">Revise</button><button id="discard">Discard</button></div>'
  const detail = (t) => {
    const li = document.createElement('li')
    li.textContent = t
    card.querySelector('ul').append(li)
  }
  for (const r of changes) detail(`Floor ${r.floor} · ${r.name} · ${r.w} × ${r.h} ft`)
  for (const r of losses) detail(`Remove ${r.name} on floor ${r.floor}`)
  if (!plan.stairs && next.stairs) detail('Add floor 2 and stairs on both floors')
  const doors = next.doors.length - plan.doors.length
  if (doors) detail(`${doors > 0 ? 'Add' : 'Remove'} ${Math.abs(doors)} opening(s)`)
  $('#apply').onclick = () => {
    const apply = () => {
      review = null
      card.replaceChildren()
      commit(next, floor, selected)
      message('Applied. Undo restores the previous plan.')
    }
    if (losses.length) confirmChange('Remove the second story?', loss(plan), apply)
    else apply()
  }
  $('#discard').onclick = () => closeReview('Preview discarded.')
  $('#revise').onclick = () => {
    closeReview('Edit your request and send it again.')
    composer.value = request.prompt
    composer.focus()
  }
  chooseTool('select')
  render()
  card.scrollIntoView({ block: 'nearest' })
}
async function send(request, base) {
  busy = true
  show('#intro', false)
  message(request.prompt, 'bubble')
  const status = message('Waiting for local Codex…')
  $('#send').disabled = composer.disabled = true
  try {
    const resp = await fetch('/api/proposal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-House-Planner': '1' },
      body: JSON.stringify(request),
    })
    const data = await resp.json()
    if (!resp.ok) throw new Error(data.error)
    requireValid(revision === base, 'The plan changed. Review and send your request again.')
    status.textContent = data.summary
    if (data.actions.length) {
      preview(data, request)
      composer.value = ''
    } else composer.value = request.prompt + ' '
  } catch (error) {
    status.textContent = error.message
    composer.value = request.prompt
  } finally {
    busy = false
    $('#send').disabled = composer.disabled = !!review
    $('#thread').scrollTop = $('#thread').scrollHeight
    assistant(true)
  }
}
$('#composer').onsubmit = (e) => {
  e.preventDefault()
  if (!local || busy || review) return
  const prompt = composer.value.trim()
  if (!prompt) return composer.focus()
  const request = { prompt, selected, floor, plan },
    base = revision
  modal(`<h2>Send to Codex CLI?</h2><p>Your local CLI sends this request and the floor plan to its model. Usage may count against your allowance. Omit private details.</p>
    <blockquote></blockquote><details><summary>Plan data sent · ${plan.rooms.length} rooms</summary><pre></pre></details>
    <div class="actions"><button id="cancel">Back</button><button id="confirm" class="primary">Send to Codex</button></div>`)
  text('blockquote', prompt)
  text('dialog pre', JSON.stringify({ selected, floor, plan }, null, 2))
  $('#confirm').onclick = () => {
    $('#dialog').close()
    send(request, base)
  }
}
composer.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    $('#composer').requestSubmit()
  }
}
all('[data-prompt]').forEach(
  (b) =>
    (b.onclick = () => {
      composer.value = b.dataset.prompt
      composer.focus()
    }),
)
if (!local) {
  $('#toggle').title = 'Assistant runs locally'
  $('#toggle').setAttribute('aria-haspopup', 'dialog')
}
icons()
chooseTool('select')
if (local) assistant(innerWidth > 950)
render()
