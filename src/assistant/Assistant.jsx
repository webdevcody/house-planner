import { useLayoutEffect, useRef, useState } from 'react'
import { Button, icon } from '../editor/Button'
import { Review } from './Review'
import { requestProposal } from './request'

const ideas = [
  [
    'layers-2',
    'Add a second story',
    'Add a second story above the living room with a bedroom and stairs.',
  ],
  ['car-front', 'Attach a garage', 'Attach a 12 × 20 ft garage east of the kitchen.'],
  ['armchair', 'Add a home office', 'Add a 10 × 12 ft office west of the living room.'],
]

function Suggestions({ compose }) {
  return (
    <div id="intro">
      <div className="mini">
        <i {...icon('sparkles')} />
      </div>
      <h1>
        What would you like
        <br />
        to change?
      </h1>
      <p>Describe an edit. Review it on your plan before applying it.</p>
      <div id="ideas">
        {ideas.map(([name, text, prompt]) => (
          <Button key={name} name={name} data-prompt={prompt} onClick={() => compose(prompt)}>
            {text}
          </Button>
        ))}
      </div>
    </div>
  )
}

export function Assistant({ editor, open, setOpen }) {
  const { plan, floor, current, setDialog, review, revision } = editor
  const latest = useRef(editor)
  useLayoutEffect(() => {
    latest.current = editor
  })
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const input = useRef(null)
  const thread = useRef(null)
  const disabled = busy || !!review

  useLayoutEffect(() => {
    thread.current.scrollTop = thread.current.scrollHeight
  }, [messages, review, busy, open])

  function compose(value) {
    setText(value)
    requestAnimationFrame(() => input.current?.focus())
  }

  function finish(text) {
    setMessages((previous) => [...previous, { text, type: 'response' }])
  }

  async function send(request, base) {
    setBusy(true)
    setMessages((previous) => [...previous, { text: request.prompt, type: 'bubble' }])
    try {
      const { summary, next } = await requestProposal(request, revision, base)
      finish(summary)
      if (next) latest.current.preview(next, request.prompt)
      setText(next ? '' : request.prompt + ' ')
    } catch (error) {
      finish(error.message)
      setText(request.prompt)
    } finally {
      setBusy(false)
      setOpen(true)
    }
  }

  function submit(event) {
    event.preventDefault()
    if (disabled) return
    const prompt = text.trim()
    if (!prompt) return input.current.focus()
    const request = { prompt, selected: current?.id ?? null, floor, plan }
    const base = revision.current
    setDialog({
      title: 'Send to Codex CLI?',
      description:
        'Your local CLI sends this request and the floor plan to its model. Usage may count against your allowance. Omit private details.',
      request,
      label: 'Send to Codex',
      confirm: () => send(request, base),
    })
  }

  function enter(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.target.form.requestSubmit()
    }
  }

  return (
    <aside hidden={!open}>
      <div className="asideTitle">
        <i {...icon('sparkles')} />
        Plan assistant
        <Button id="collapse" title="Close assistant" name="x" onClick={() => setOpen(false)} />
      </div>
      <section id="thread" aria-live="polite" ref={thread}>
        {!messages.length && <Suggestions compose={compose} />}
        <div id="conversation">
          {messages.map((message, index) => (
            <div className={message.type} key={index}>
              {message.text}
            </div>
          ))}
          {busy && <div className="response">Waiting for local Codex…</div>}
        </div>
        {review && <Review editor={editor} finish={finish} revise={compose} />}
      </section>
      <footer>
        <form id="composer" onSubmit={submit}>
          <small id="context">
            Floor {floor}
            {current && ` · ${current.name}`}
          </small>
          <textarea
            rows="3"
            maxLength={1200}
            aria-label="Ask Codex"
            placeholder="Describe your change…"
            ref={input}
            disabled={disabled}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={enter}
          />
          <div>
            <span>
              <i {...icon('terminal')} />
              Codex CLI
            </span>
            <Button
              className="primary"
              title="Review request"
              name="arrow-up"
              id="send"
              disabled={disabled}
            />
          </div>
        </form>
        <small>Review what’s sent before each request.</small>
      </footer>
    </aside>
  )
}
