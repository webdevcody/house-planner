import assert from 'node:assert/strict'

export async function checkDelayedEdits(page, send, saved) {
  const click = (selector) => page.locator(selector).click()
  for (const [open, confirm] of [
    [() => click('[data-door] rect'), '#confirm'],
    [
      async () => {
        await click('[data-room="living"]')
        await click('#deleteRoom')
      },
      '#confirm',
    ],
    [() => click('#files'), '#new'],
  ]) {
    const { promise, resolve } = Promise.withResolvers()
    await page.route(
      '**/api/proposal',
      async (route) => {
        const response = await route.fetch()
        await promise
        await route.fulfill({ response })
      },
      { times: 1 },
    )
    await send('Add a second story')
    await open()
    await page.locator('#dialog[open]').waitFor()
    resolve()
    await page.locator('#apply').waitFor()
    await click(confirm)
    assert.equal(await saved(), null)
    assert.equal(await page.isVisible('#apply'), true)
    assert.equal(await page.textContent('#toast'), 'Apply or discard the preview first.')
    await click('#discard')
    assert.equal(await page.locator('[data-door]').count(), 1)
    assert.equal(await page.locator('[data-room]').count(), 2)
  }
  console.log('PASS preview blocks outstanding door, room and file confirmations')
}

export async function checkBlankHistory(page) {
  const click = (selector) => page.locator(selector).click()
  await click('#files')
  await click('#new')
  await click('#files')
  await click('#sample')
  for (const restore of ['redo', 'draw']) {
    await click('#walk')
    await page.locator('#mapMarker[transform]').waitFor()
    await click('#undo')
    await page.locator('#drawing').waitFor()
    assert.equal(await page.isDisabled('#walk'), true)
    if (restore === 'redo') {
      await click('#redo')
    } else {
      await click('[data-tool="room"]')
      await page.mouse.move(300, 300)
      await page.mouse.down()
      await page.mouse.move(570, 530)
      await page.mouse.up()
      assert.equal(await page.isVisible('#inspector'), true)
    }
    assert.equal(await page.locator('#drawing [data-room]').first().isVisible(), true)
    assert.equal(await page.isVisible('#scene canvas'), false)
    assert.equal(await page.isEnabled('#walk'), true)
  }
  console.log('PASS undo to blank leaves redo and replacement drawing in 2D')
}
