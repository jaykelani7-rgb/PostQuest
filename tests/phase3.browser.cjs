// Run after packs.browser.cjs with the same isolated server and browser state.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { unzipSync, strFromU8 } = require('fflate')
const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3139')
const out = process.env.PACK_OUTPUT || 'artifacts/pack-lab'
const cache = '.cache/pack-lab'
const storageState = cache + '/browser.json'
const mode = process.env.CHECK || 'all'
const yes = (step) => mode === 'all' || mode.split(',').includes(step)
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first().click()
async function result(p, locator, timeout = 55000) {
  await locator.or(p.locator('dialog [role="alert"]').first()).first().waitFor({ timeout })
  if (!(await locator.isVisible()))
    throw Error((await p.locator('dialog [role="alert"]').allTextContents()).join(' '))
}
async function download(p, loc, path) {
  const [d] = await Promise.all([p.waitForEvent('download'), loc.click()])
  await d.saveAs(path)
}
async function run() {
  assert.equal(base.hostname, '127.0.0.1')
  assert.equal(process.env.PUBLISH_TEST_CARD, '1')
  assert.equal(process.env.LIVE_SARVAM, '1')
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const errors = []
  let p
  const make = async (fresh = false) => {
    p = await browser.newPage({
      viewport: { width: 1360, height: 960 },
      reducedMotion: 'reduce',
      ...(!fresh && { storageState }),
    })
    p.setDefaultTimeout(13000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.url().endsWith('/sarvam')) console.log('Sarvam', r.status())
    })
    await p.goto(base.href)
    await p.waitForSelector('.team-panel input')
  }
  const snap = (name) => p.screenshot({ path: cache + '/' + name + '.png' })
  const mobile = async () => {
    await p.setViewportSize({ width: 390, height: 844 })
    assert.ok(await p.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
    await p.setViewportSize({ width: 1360, height: 960 })
  }
  try {
    if (yes('recaps')) {
      await make()
      const hrefs = await p
        .locator('.pt-shelf a')
        .evaluateAll((links) => links.filter((a) => !a.querySelector('b')).map((a) => a.href))
      assert.equal(hrefs.length, 8)
      for (let i = 0; i < 8; i++) {
        await p.goto(hrefs[7 - i])
        await p.locator('.pt-metrics').waitFor()
        if (await p.getByRole('button', { name: 'Summarize feedback' }).count())
          await btn(p, 'Summarize feedback')
        const output = p.locator('.pt-analysis > div:not(.sv-heading)')
        await output.waitFor({ timeout: 45000 })
        const text = await output.innerText()
        assert.ok(text.includes(i % 2 ? '0 on target, 1 missed' : '1 on target, 0 missed'))
        const f =
          out +
          '/' +
          fs.readdirSync(out).find((n) => n.startsWith(i + 1 + '-') && n.endsWith('.json'))
        const previous = JSON.parse(fs.readFileSync(f))
        fs.writeFileSync(f, JSON.stringify({ ...previous, summary: text }, null, 2))
        console.log('Summary', i + 1, text.slice(0, 42))
      }
      await p.close()
    }
    if (yes('interview')) {
      await make(true)
      await p.locator('.pack-tile').first().click()
      await btn(p, 'Interview me')
      const prompt = p.getByLabel('Interview answer')
      await btn(p, 'Hear question')
      await p.locator('.build-flow audio').evaluate((a) => a.play())
      await btn(p, 'Answer by voice')
      const response = await p.request.post(base.origin + '/sarvam', {
        headers: { 'X-PostQuest': 'studio', Origin: base.origin },
        multipart: {
          tool: 'speak',
          language: 'en-IN',
          text: 'Daybreak helps riders choose between three buses at our university.',
        },
      })
      assert.equal(response.status(), 200)
      await p.locator('.build-flow input[type=file]').setInputFiles({
        name: 'voice.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.from((await response.json()).mp3, 'base64'),
      })
      await btn(p, 'Clean up · Dictate')
      await btn(p, 'Use spoken answer')
      assert.ok((await prompt.inputValue()).length > 5)
      await btn(p, 'Next question')
      await p.getByText(/Short interview · 2/).waitFor()
      await prompt.fill('The departure list showed the same route twice when the signal dropped.')
      await btn(p, 'Next question')
      await p.getByText(/Short interview · 3/).waitFor()
      await prompt.fill('We used the vehicle ID to remove duplicate trips. I tested 3 buses.')
      await btn(p, 'Create interview draft')
      await result(p, p.getByLabel('Draft story'))
      await mobile()
      await snap('interview')
      const draft = await p.getByLabel('Draft story').inputValue()
      await btn(p, 'Use interview draft')
      assert.equal(await p.locator('.studio-form .field textarea').first().inputValue(), draft)
      await btn(p, 'Undo draft')
      assert.equal(await p.locator('.studio-form .field textarea').first().inputValue(), '')
      console.log('Interview PASS', draft.slice(0, 90))
      await p.close()
    }
    if (yes('github')) {
      await make(true)
      await p.locator('.pack-tile').first().click()
      await btn(p, 'From GitHub')
      await p.getByLabel('Public GitHub repository').fill('https://github.com/facebook/react')
      await btn(p, 'Load activity')
      await result(p, p.locator('.gh-list button').first())
      for (const kind of ['pull', 'release', 'commit']) {
        await p.getByLabel('Activity type').selectOption(kind)
        assert.ok(await p.locator('.gh-list button').count())
      }
      await p.locator('.gh-list button').first().click()
      await p.getByLabel('Destination pack').selectOption('update')
      const link = await p.locator('.build-flow a').getAttribute('href')
      assert.match(link, /^https:\/\/github\.com\/[\w-]+\/react\/commit\/[a-f0-9]{40}$/i)
      await p
        .getByLabel('Change context')
        .fill('I read this public change to learn about React. I did not write this commit.')
      await btn(p, 'Draft from GitHub')
      await result(p, p.getByLabel('Draft story'))
      await mobile()
      await snap('github')
      await btn(p, 'Use in Code crafter')
      await p.getByText('GitHub source', { exact: false }).first().waitFor()
      await btn(p, 'Seal pack')
      await btn(p, 'Tear it for me')
      await btn(p, 'Create card link')
      const url = await p.locator('.card-link-row input').inputValue()
      await p.goto(url)
      assert.equal(await p.getByText(/View commit on GitHub/).getAttribute('href'), link)
      console.log('GitHub PASS')
      await p.close()
    }
    if (yes('kit')) {
      await make()
      await btn(p, 'Submission kit')
      await p.getByLabel('Project name').fill('Daybreak')
      await p.getByLabel('Technologies used').fill('Browser-based prototype with HTML, SVG and CSS')
      await btn(p, 'Build offline draft')
      const draft = p.locator('.finale-content textarea')
      assert.match(await draft.inputValue(), /## README/)
      await btn(p, 'Generate submission kit')
      await p.locator('.finale [role="status"]').waitFor({ state: 'hidden', timeout: 55000 })
      assert.equal(await p.locator('.finale .sv-error').count(), 0)
      const text = await draft.inputValue()
      console.log(
        'Kit headings',
        text
          .split('\n')
          .filter((s) => s.startsWith('## '))
          .join(' | '),
      )
      await mobile()
      await snap('kit')
      await download(p, p.getByText('Download ZIP'), out + '/daybreak-submission.zip')
      const files = unzipSync(fs.readFileSync(out + '/daybreak-submission.zip'))
      for (const f of [
        'README.md',
        'submission.md',
        'linkedin.txt',
        'demo-script.md',
        'pitch.md',
        'x-thread.txt',
        'links.txt',
        'build-log.md',
      ])
        assert.ok(files[f], f)
      assert.ok(strFromU8(files['submission.md']).includes('Daybreak'))
      await p.reload()
      await btn(p, 'Submission kit')
      assert.equal(await draft.inputValue(), text)
      console.log('Kit PASS')
      await p.close()
    }
    if (yes('movie')) {
      await make()
      await btn(p, 'Recap movie')
      await p.getByLabel('Project name').fill('Daybreak')
      await p.getByLabel('Builder or team').fill('Daybreak Lab')
      if (process.env.MOVIE_LOCALE)
        await p.getByLabel('Narration language').selectOption(process.env.MOVIE_LOCALE)
      assert.equal(await p.locator('.scene-list textarea').count(), 8)
      if (process.env.REVIEWED === '1') {
        const captions =
          process.env.MOVIE_LOCALE === 'hi-IN'
            ? [
                'आखिरी बस दो बार छूट गई।',
                'हमने एक ही बस दो बार दिखने से रोकी।',
                'अब नक्शा पैदल चलने का समय दिखाता है।',
                'हमने हिंदी में बोलकर स्टॉप ढूँढा।',
                'अब पाँच मिनट पहले अलर्ट मिलता है।',
                'मीरा ने तीन यात्रियों को साथ जोड़ा।',
                'हमने बारह स्टॉप का सफ़र फिर देखा।',
                'आठ मिनट का डेमो आज़माइए।',
              ]
            : [
                'I missed the last campus bus twice.',
                'We fixed duplicate arrivals using vehicle IDs.',
                'Our map now shows walking time.',
                'We found a stop by speaking Hindi.',
                'Riders get a five-minute warning.',
                'Mira helped three riders share a route.',
                'We replayed our twelve-stop test ride.',
                'Try Daybreak from campus to the station.',
              ]
        for (const [index, line] of captions.entries())
          await p.locator('.scene-list textarea').nth(index).fill(line)
      } else await btn(p, 'Write movie script')
      await p.locator('.finale [role="status"]').waitFor({ state: 'hidden', timeout: 48000 })
      assert.equal(await p.locator('.finale [role="alert"]').count(), 0)
      const lines = await p
        .locator('.scene-list textarea')
        .evaluateAll((els) => els.map((e) => e.value))
      console.log(
        'Captions',
        lines.map((x) => x.slice(0, 24)),
      )
      assert.ok(lines.every((l) => l.length > 3))
      await mobile()
      await btn(p, 'Render movie')
      const video = p.locator('.reel-player')
      await result(p, video, 160000)
      await video.evaluate((e) => e.play())
      await p.waitForFunction(() => document.querySelector('video').currentTime > 0.2)
      const meta = await video.evaluate((e) => [e.duration, e.videoWidth, e.videoHeight])
      console.log('Movie', meta)
      assert.ok(meta[0] >= 30 && meta[0] < 46)
      assert.deepEqual(meta.slice(1), [720, 1280])
      await snap('movie')
      await download(
        p,
        p.getByText('Download MP4'),
        out + '/daybreak-' + (process.env.MOVIE_LOCALE || 'en-IN') + '.mp4',
      )
      console.log('Movie PASS')
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    if (!p.isClosed()) {
      await snap('failure')
      console.error(
        'Visible errors',
        await p
          .locator('dialog .sv-error,dialog [role=status],dialog .share-status')
          .allTextContents(),
      )
    }
    console.error(
      e.message.slice(0, 400),
      e.stack
        .split('\n')
        .filter((l) => l.includes('.cjs:'))
        .slice(-3),
    )
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
