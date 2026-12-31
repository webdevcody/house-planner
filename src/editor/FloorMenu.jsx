import { useEffect, useRef, useState } from 'react'
import { addStory, removeStory } from '../plan/edits.js'
import { Button } from './Button'
import { storyLoss } from './Dialog'

export function FloorMenu({ editor }) {
  const { plan, floor, current, rooms, review, navigate, edit, setDialog } = editor
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const outside = (event) => {
      if (!ref.current.contains(event.target)) setOpen(false)
    }
    const key = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  return (
    <div className="floors float" ref={ref}>
      <Button id="floor" name="layers-2" aria-expanded={open} onClick={() => setOpen(!open)}>
        Floor {floor}
      </Button>
      {open && (
        <div id="floorMenu" onClick={() => setOpen(false)}>
          {(plan.stairs ? [1, 2] : [1]).map((n) => (
            <button key={n} data-floor={n} onClick={() => navigate(n)}>
              Floor {n}
            </button>
          ))}
          {!review &&
            (plan.stairs ? (
              <button
                id="removeFloor"
                className="danger"
                onClick={() =>
                  setDialog({
                    title: 'Return to one story?',
                    description: storyLoss(plan),
                    confirm: () => edit(removeStory, 1),
                  })
                }
              >
                Remove floor 2
              </button>
            ) : (
              <Button
                id="addFloor"
                name="plus"
                onClick={() => edit((p) => addStory(p, current || rooms[0]), 2)}
              >
                Add floor 2
              </Button>
            ))}
        </div>
      )}
    </div>
  )
}
