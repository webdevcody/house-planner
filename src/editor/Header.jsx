import { Button } from './Button'

export function Header({ editor, local, open, toggle }) {
  const { saved, walking, rooms, switchView, undo, redo } = editor
  return (
    <header>
      <div className="brand">
        <div className="mark">
          <svg viewBox="0 0 32 32">
            <path d="M4 26V14L16 4l12 10v12H17V16h-6v10Z" />
          </svg>
        </div>
        <div>
          <strong>House Planner</strong>
          <small id="status">{saved ? 'Saved locally' : 'Not saved'}</small>
        </div>
      </div>
      <div className="switch">
        <Button
          id="plan"
          name="grid-2x2"
          className={!walking ? 'active' : ''}
          onClick={() => switchView(false)}
        >
          2D Plan
        </Button>
        <Button
          id="walk"
          name="box"
          className={walking ? 'active' : ''}
          disabled={!rooms.length}
          onClick={() => switchView(true)}
        >
          3D Walk
        </Button>
      </div>
      <nav>
        <Button id="undo" name="undo-2" title="Undo" disabled={!undo} onClick={undo} />
        <Button id="redo" name="redo-2" title="Redo" disabled={!redo} onClick={redo} />
        <Button
          id="toggle"
          name="panel-right"
          title={local ? 'Toggle assistant' : 'Assistant runs locally'}
          aria-expanded={local ? open : undefined}
          aria-haspopup={local ? undefined : 'dialog'}
          onClick={toggle}
        >
          Assistant
        </Button>
      </nav>
    </header>
  )
}
