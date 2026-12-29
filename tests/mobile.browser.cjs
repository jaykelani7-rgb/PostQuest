// Chromium mobile emulation. Capture device calls locally without opening a real share sheet.
const { chromium } = require('playwright')
const { test } = require('node:test')
const assert = require('node:assert/strict')
test('Touch tear, share attachment, reload and single-card silent movie', async (t) => {
  const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3139')
  assert.equal(base.hostname, '127.0.0.1')
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  const calls = []
  page.on('request', (r) => {
    if (r.url().endsWith('/sarvam')) calls.push(r.url())
  })
  await page.addInitScript(() => {
    window.buzz = []
    Object.defineProperties(navigator, {
      vibrate: {
        value: (p) => {
          window.buzz.push(p)
          return true
        },
      },
      canShare: { value: (data) => data.files?.length === 1 },
      share: {
        value: async (data) => {
          const file = data.files[0]
          window.attachment = [file.type, file.size, data.text]
        },
      },
    })
  })
  const btn = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const open = async () => {
    await page.goto(base.href)
    await page.waitForSelector('.team-panel input')
    await page.locator('.pack-tile').first().click()
  }
  await open()
  const field = page.locator('.studio-form .field textarea').first()
  const story = 'We mapped 3 routes in Daybreak.'
  await field.fill(story)
  await page.waitForFunction((s) => localStorage.getItem('postquest:v1')?.includes(s), story)
  await open()
  assert.equal(await field.inputValue(), story)
  assert.ok(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
  await btn('Seal pack')
  const strip = page.locator('.tear-strip')
  await strip.scrollIntoViewIfNeeded()
  await page.waitForTimeout(380)
  const box = await strip.boundingBox()
  const session = await page.context().newCDPSession(page)
  async function swipe(distance) {
    for (let i = 0; i <= 12; i++) {
      await session.send('Input.dispatchTouchEvent', {
        type: i === 0 ? 'touchStart' : i === 12 ? 'touchEnd' : 'touchMove',
        touchPoints:
          i === 12
            ? []
            : [{ x: box.x + box.width * (0.05 + (i * distance) / 11), y: box.y + box.height / 2 }],
      })
    }
  }
  await swipe(0.2)
  assert.ok(await strip.isVisible())
  await swipe(0.83)
  await btn('Share card')
  await page.waitForFunction(() => !!window.attachment)
  const [type, size, caption] = await page.evaluate(() => window.attachment)
  assert.equal(type, 'image/png')
  assert.ok(size > 1000)
  assert.ok(caption.includes(story))
  assert.ok(await page.evaluate(() => window.buzz.includes(8)))
  await page.reload()
  await btn('Recap movie')
  await page.getByLabel('Include Bulbul narration').uncheck()
  await btn('Render movie')
  await page.locator('.reel-player').waitFor({ timeout: 45000 })
  await page.locator('.reel-player').evaluate((v) => v.play())
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0)
  assert.deepEqual(calls, [])
  assert.deepEqual(errors, [])
})
