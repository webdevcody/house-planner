import assert from 'node:assert/strict'

// Original v1 format, independent of the current plan constructors.
const previous = {
  version: 1,
  rooms: [
    { id: 'living', name: 'Studio', floor: 1, x: 0, y: 0, w: 18, h: 12 },
    { id: 'kitchen', name: 'Kitchen', floor: 1, x: 0, y: 12, w: 18, h: 10 },
    { id: 'upstairs', name: 'Bedroom', floor: 2, x: 0, y: 0, w: 18, h: 12 },
  ],
  doors: [{ floor: 1, axis: 'x', line: 12, start: 7, width: 4 }],
  stairs: { x: 9, y: 6 },
}

export async function checkRecovery(page) {
  const key = 'house-planner:v1'
  const read = (name = key) => page.evaluate((name) => localStorage.getItem(name), name)
  const click = (selector) => page.locator(selector).click()
  const raw = JSON.stringify(previous)
  await page.evaluate(
    ([key, raw]) => {
      localStorage.clear()
      localStorage.setItem(key, raw)
    },
    [key, raw],
  )
  await page.reload()
  await page.getByText('Studio', { exact: true }).waitFor()
  assert.equal(await read(), raw)
  assert.equal(await read(`${key}:backup`), null)
  assert.equal(await page.isDisabled('#undo'), true)
  await click('#floor')
  await click('[data-floor="2"]')
  await page.getByText('Bedroom', { exact: true }).waitFor()
  await click('#floor')
  await click('#removeFloor')
  await click('#confirm')
  assert.equal(await read(`${key}:backup`), raw)
  assert.equal(JSON.parse(await read()).stairs, null)
  await page.keyboard.press('Control+z')
  assert.equal(await read(), raw)
  await page.keyboard.press('Control+Shift+z')
  assert.equal(JSON.parse(await read()).stairs, null)
  await page.evaluate((key) => localStorage.setItem(key, '{bad'), key)
  await page.reload()
  await page.getByText('Recovered the previous local save.').waitFor()
  assert.equal(await read(), '{bad')
  await page.getByText('Studio', { exact: true }).click()
  await page.fill('#name', 'Recovered')
  await click('#inspector .primary')
  assert.equal(await read(`${key}:backup`), raw)
  assert.equal(JSON.parse(await read()).rooms[0].name, 'Recovered')
  await page.reload()
  await page.getByText('Recovered', { exact: true }).waitFor()
  console.log('PASS v1 save, floor history, backup recovery, no boot writes and autosave')

  for (let i = 0; i < 3; i++) {
    await click('#walk')
    await page.waitForSelector('#stairs')
    assert.equal(await page.locator('#scene canvas').count(), 1)
    await click('#plan')
    await page.waitForSelector('#drawing')
    assert.equal(await page.locator('canvas').count(), 0)
  }

  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await click('#floor')
  await click('#removeFloor')
  await click('#confirm')
  assert.equal(await page.textContent('#status'), 'Not saved')
  assert.ok(JSON.parse(await read()).stairs)
  assert.equal(await page.isEnabled('#undo'), true)
  console.log('PASS repeated walk cleanup and failed storage writes preserve the last save')
}
