const movement = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'])

export function bindControls(canvas, keys, look, requestFrame) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let drag
  window.addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase()
      if (key === 'escape') drag = null
      if (
        !movement.has(key) ||
        event.target.closest('input,textarea,dialog') ||
        document.querySelector('dialog[open]')
      )
        return
      keys.add(key)
      requestFrame()
    },
    options,
  )
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()), options)
  window.addEventListener(
    'blur',
    () => {
      keys.clear()
      drag = null
    },
    options,
  )
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      canvas.setPointerCapture(event.pointerId)
      drag = event
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!drag) return
      look(event.clientX - drag.clientX, event.clientY - drag.clientY)
      drag = event
      requestFrame()
    },
    options,
  )
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null
    },
    options,
  )
  return () => controller.abort()
}
