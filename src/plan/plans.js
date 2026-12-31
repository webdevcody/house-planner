export const empty = () => ({ version: 1, rooms: [], doors: [], stairs: null })
export function sample() {
  return {
    ...empty(),
    rooms: [
      { id: 'living', name: 'Living room', floor: 1, x: 0, y: 0, w: 18, h: 12 },
      { id: 'kitchen', name: 'Kitchen', floor: 1, x: 0, y: 12, w: 18, h: 10 },
    ],
    doors: [{ floor: 1, axis: 'x', line: 12, start: 7, width: 4 }],
  }
}
