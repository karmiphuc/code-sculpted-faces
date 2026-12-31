import { verifyEmbedding } from './embedding.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { catalog, composeFace } from '../src/index.mjs'
import { launchChrome } from '../scripts/chrome.mjs'

const full = process.argv.includes('--all')
const studio = process.argv.includes('--studio')
const file = path.resolve(studio ? 'private/Faces.html' : 'Faces.html')
const link = pathToFileURL(file).href
const html = readFileSync(file, 'utf8')
assert.equal(/Registered\s+skin/.test(html), studio)
assert.equal(/Procedural\s+skin/.test(html), !studio)
assert.equal(html.includes('Private build.'), studio)
assert.equal(html.includes('PACK_SLOT'), false)
if (!studio) {
  assert.ok(/<script id="pack" type="application\/json">\s*null\s*<\/script>/.test(html))
  assert.ok(Buffer.byteLength(html) < 2 * 1024 * 1024, 'Unexpected data in the procedural page')
}
const errors = []
const browser = await launchChrome()
const captureErrors = (page) => {
  page.on('request', (request) => {
    if (!/^(file:|data:|blob:)/.test(request.url())) errors.push('Network request ' + request.url().slice(0, 160))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 500))
  })
}
const settled = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
async function ready(page, id, mode) {
  await page.waitForFunction(
    ({ id, mode }) => {
      const d = document.body.dataset
      return d.ready === 'true' && (!id || d.current === id) && (!mode || d.mode === mode)
    },
    { id, mode },
    { timeout: 15000 },
  )
  await settled(page)
  assert.deepEqual(errors, [])
}
const canvasHash = (page, which = '#portrait') =>
  page.locator(which).evaluate(async (canvas) => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canvas.toDataURL()))
    return [...new Uint8Array(bytes)].join('-')
  })
async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
  const chunks = []
  for await (const piece of await file.createReadStream()) chunks.push(piece)
  assert.equal(await file.failure(), null)
  return { name: file.suggestedFilename(), bytes: Buffer.concat(chunks) }
}
async function registration(page) {
  // Render the base finish independently. Compare against the viewer's
  // backing canvas after the split, including all alpha values.
  const bundle = await build({
    stdin: {
      contents:
        "export * from './src/index.mjs';export * from './web/framing.mjs';export {Scene, WebGLRenderer, PerspectiveCamera, DirectionalLight, HemisphereLight} from 'three'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    globalName: 'Reference',
    minify: true,
    target: 'es2022',
    write: false,
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const result = await page.evaluate(() => {
    const { portraitStage, frameFor, project } = Reference
    const { width, height } = document.getElementById('portrait')
    const ref = document.createElement('canvas')
    const control = portraitStage(ref)
    const position = project(
      frameFor('falconer'),
      { yaw: -0.645, pitch: 0, zoom: 1, pan: 0, offset: 0, reverse: false },
      width,
      height,
    )
    const mesh = control.render('falconer', { ...position, detail: false })
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = height
    const ctx = copy.getContext('2d', { willReadFrequently: true })
    const pixels = (c) => {
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(c, 0, 0)
      return ctx.getImageData(0, 0, width, height).data
    }
    const expected = pixels(ref),
      base = pixels(document.getElementById('before')),
      fine = pixels(document.getElementById('portrait'))
    let diff = 0,
      silhouette = 0,
      changes = 0
    for (let i = 0; i < base.length; i++) {
      if (base[i] !== expected[i]) diff++
      if (base[i] !== fine[i]) {
        if (i % 4 === 3) silhouette++
        else changes++
      }
    }
    const next = control.render('falconer', position)
    const unchanged = next === mesh
    let rejected = 0
    for (const options of [{ width: 0 }, { pitch: NaN }, { fov: 180 }, { detail: 1 }, { reverse: 0 }]) {
      try {
        control.render('falconer', options)
      } catch {
        rejected++
      }
    }
    control.dispose()
    control.dispose()
    try {
      control.render('falconer', position)
    } catch {
      rejected++
    }
    return { diff, silhouette, changes, unchanged, rejected }
  })
  assert.equal(result.diff, 0, 'Base image differs from an independent render')
  assert.equal(result.silhouette, 0, 'Changing skin changed the silhouette')
  assert.ok(result.changes > 5000, 'The detail pass did not change the portrait')
  assert.equal(result.unchanged, true)
  assert.equal(result.rejected, 6)
  console.log('PASS same camera and geometry on both sides of Compare')
}

async function layouts(page) {
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [568, 320],
    [740, 375],
    [768, 1024],
    [820, 565],
    [1024, 768],
    [1280, 800],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await settled(page)
    const issues = await page.evaluate(() => {
      const bad = []
      if (document.documentElement.scrollWidth !== innerWidth || document.body.scrollWidth !== innerWidth)
        bad.push('horizontal overflow')
      const visible = (el) => el.getBoundingClientRect().width > 0
      const buttons = [...document.querySelectorAll('body > header button,main button, #collection')].filter(visible)
      const rectangles = [document.querySelector('h1'), document.querySelector('#description'), ...buttons].map(
        (el) => [el.id || el.textContent.trim(), el.getBoundingClientRect()],
      )
      for (const [i, [name, a]] of rectangles.entries()) {
        if (a.x < -0.5 || a.y < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
          bad.push(name + ' outside')
        for (const [other, b] of rectangles.slice(i + 1)) {
          if (
            Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1
          )
            bad.push(name + ' intersects ' + other)
        }
      }
      return bad
    })
    assert.deepEqual(issues, [], width + 'x' + height + ' · ' + issues.join(', '))
  }
  console.log('PASS ten desktop, tablet, narrow and landscape layouts')
}

async function walkGallery(page) {
  await page.setViewportSize({ width: 390, height: 844 })
  const signatures = new Set()
  for (const [i, entry] of catalog.entries()) {
    await page.evaluate((id) => {
      location.hash = id
    }, entry.id)
    await ready(page, entry.id, 'skin')
    const evidence = await page.evaluate(async () => {
      const screen = document.getElementById('portrait')
      const scratch = document.createElement('canvas')
      const w = (scratch.width = screen.width),
        h = (scratch.height = screen.height)
      const ctx = scratch.getContext('2d')
      ctx.drawImage(screen, 0, 0)
      const bytes = ctx.getImageData(0, 0, w, h).data
      const signature = await crypto.subtle.digest('SHA-256', bytes)
      let count = 0,
        edge = 0
      for (let i = 3; i < bytes.length; i += 4)
        if (bytes[i] > 8) {
          count++
          const p = (i - 3) / 4,
            x = p % w,
            y = (p - x) / w
          if (y === 0 || ((x === 0 || x === w - 1) && y < 0.69 * h)) edge++
        }
      return {
        digest: [...new Uint8Array(signature)].join('-'),
        fraction: count / (w * h),
        edge,
        selected: document.querySelector('#strip [aria-current=true]')?.dataset.id,
      }
    })
    assert.equal(evidence.selected, entry.id)
    assert.ok(evidence.fraction > 0.11 && evidence.fraction < 0.9, entry.id + ' coverage ' + evidence.fraction)
    assert.equal(evidence.edge, 0, entry.id + ' clipped head at phone width')
    signatures.add(evidence.digest)
    if (!((i + 1) % 20)) console.log('PASS', i + 1, 'real portraits on the phone canvas')
  }
  assert.equal(signatures.size, 80)
}

async function touch() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    offline: true,
  })
  captureErrors(page)
  await page.goto(link + '#archer3')
  await ready(page, 'archer3', 'skin')
  const session = await page.context().newCDPSession(page)
  const send = (type, coords) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: coords.map(([x, y], id) => ({ id, x, y })) })
  const initial = await canvasHash(page)
  await send('touchStart', [
    [132, 356],
    [226, 356],
  ])
  await send('touchMove', [
    [102, 361],
    [257, 361],
  ])
  await send('touchEnd', [])
  await settled(page)
  assert.ok(parseInt(await page.locator('#reset').textContent()) > 140)
  await page.locator('#reset').tap()
  await settled(page)
  const front = await canvasHash(page)
  assert.notEqual(initial, front)
  await send('touchStart', [[126, 356]])
  await send('touchMove', [[197, 356]])
  await send('touchEnd', [])
  await settled(page)
  assert.notEqual(front, await canvasHash(page))
  await page.locator('#collection').tap()
  await page.locator('#grid [data-id="huscarl2"]').tap()
  await ready(page, 'huscarl2')
  await page.locator('[data-mode="compare"]').tap()
  await ready(page, 'huscarl2', 'compare')
  await send('touchStart', [[195, 370]])
  await send('touchMove', [[260, 370]])
  await send('touchEnd', [])
  await settled(page)
  assert.ok(+(await page.inputValue('#divider')) > 60, 'Touch divider did not move')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.locator('#compose').tap()
  await page.locator('#apply:enabled').waitFor()
  await page.locator('#randomize').tap()
  await page.locator('#apply:enabled').waitFor()
  await page.locator('#apply').tap()
  await page.waitForFunction(() => document.body.dataset.current?.startsWith('mix-'))
  await page.close()
  console.log('PASS touch orbit, pinch, tap, divider, gallery and composition at 320 px')
}

async function editor(page) {
  const original = await canvasHash(page)
  await page.locator('#compose').click()
  await page.locator('#apply:enabled').waitFor()
  const startingRecipe = JSON.parse((await download(page, '#saveRecipe')).bytes)
  assert.deepEqual(startingRecipe, composeFace({ from: 'gunner4' }))
  await page.click('#apply')
  await ready(page, 'mix-' + startingRecipe.seed)
  assert.equal(await canvasHash(page), original, 'Opening an unchanged recipe altered the portrait')
  await page.locator('#compose').click()
  await page.locator('#apply:enabled').waitFor()
  const dialog = page.locator('#atelier')
  assert.equal(await dialog.locator('select').count(), 6)
  await page.selectOption('#part-nose', 'ironmonk')
  await page.fill('#seed', '831')
  await page.locator('#apply:enabled').waitFor()
  const { bytes, name } = await download(page, '#saveRecipe')
  const saved = JSON.parse(bytes)
  assert.equal(saved.seed, 831)
  assert.equal(saved.nose, 'ironmonk')
  const proof = await canvasHash(page, '#proof')
  await page.locator('#randomize').click()
  await page.locator('#apply:enabled').waitFor()
  assert.notEqual(await canvasHash(page, '#proof'), proof)
  await page
    .locator('#file')
    .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from('{"style":"../wrong"}') })
  await page.locator('#recipeError:visible').waitFor()
  assert.equal(await page.locator('#apply').isDisabled(), true)
  await page.locator('#file').setInputFiles({ name, mimeType: 'application/json', buffer: bytes })
  await page.locator('#apply:enabled').waitFor()
  assert.equal(await canvasHash(page, '#proof'), proof)
  await page.click('#apply')
  await ready(page, 'mix-831', 'skin')
  // A link records the sitter. Compare reloads at the same lens angle.
  await page.locator('#angles button').nth(1).click()
  await settled(page)
  const mixed = await canvasHash(page)
  assert.equal(await page.locator('#strip [aria-current=true]').count(), 0)
  await page.reload()
  await ready(page, 'mix-831')
  assert.equal(await canvasHash(page), mixed)
  await page.click('#next')
  await page.waitForFunction(() => !document.body.dataset.current.startsWith('mix-'))
  console.log('PASS compose, invalid input, JSON round trip, deep link and return to catalogue')
}

try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1180, height: 730 } })
  captureErrors(page)
  page.setDefaultTimeout(12000)
  await page.goto(link)
  await ready(page, 'falconer', 'skin')
  assert.equal(await page.locator('#strip button').count(), 80)
  assert.equal(await page.locator('#grid button').count(), 80)
  assert.deepEqual(
    await page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter((b) => !b.textContent.trim() && !b.getAttribute('aria-label'))
        .map((b) => b.id),
    ),
    [],
  )
  const detailed = await canvasHash(page)
  await page.keyboard.press('3')
  await ready(page, 'falconer', 'compare')
  assert.equal(await canvasHash(page), detailed)
  await registration(page)
  await verifyEmbedding(page)
  const box = await page.locator('#scene').boundingBox()
  const mid = box.y + box.height / 2
  await page.mouse.move(box.width / 2, mid)
  await page.mouse.down()
  await page.mouse.move(box.width * 0.69, mid, { steps: 4 })
  await page.mouse.up()
  assert.ok(Math.abs(+(await page.inputValue('#divider')) - 69) < 1, 'Mouse divider did not move')
  assert.equal(await canvasHash(page), detailed)
  const png = await download(page, '#save')
  assert.equal(png.name, 'falconer-compare.png')
  assert.equal(png.bytes.toString('ascii', 1, 4), 'PNG')
  assert.equal(png.bytes.readUInt32BE(16), 1440)
  assert.equal(png.bytes.readUInt32BE(20), 1800)
  assert.equal(await canvasHash(page), detailed)
  await page.click('[data-mode="clay"]')
  await ready(page, 'falconer', 'clay')
  assert.notEqual(await canvasHash(page), detailed)
  await page.keyboard.press('1')
  await ready(page, 'falconer', 'skin')
  assert.equal(await canvasHash(page), detailed)
  await page.click('#light')
  await settled(page)
  assert.notEqual(await canvasHash(page), detailed)
  await page.keyboard.press('l')
  await settled(page)
  assert.equal(await canvasHash(page), detailed)
  await page.locator('#angles button').last().click()
  await settled(page)
  assert.notEqual(await canvasHash(page), detailed)
  await page.click('#plus')
  assert.equal(await page.locator('#reset').textContent(), '122%')
  await page.click('#reset')
  const front = await canvasHash(page)
  await page.mouse.move(box.width * 0.47, mid)
  await page.mouse.down()
  await page.mouse.move(box.width * 0.59, mid - 17, { steps: 5 })
  await page.mouse.up()
  await settled(page)
  assert.notEqual(await canvasHash(page), front)
  await page.mouse.wheel(0, -80)
  await page.waitForFunction(() => parseInt(document.getElementById('reset').textContent) > 100)
  await page.keyboard.press('0')
  await page.click('#next')
  await ready(page, 'falconer2')
  await page.keyboard.press('ArrowLeft')
  await ready(page, 'falconer')
  await page.keyboard.press('g')
  await page.fill('#query', 'gunner4')
  await page.keyboard.press('Enter')
  await ready(page, 'gunner4')
  await page.click('#help')
  const credit = await page.locator('#shortcuts .credit').innerText()
  assert.ok(credit.includes(studio ? 'Registered skin · Private maps' : 'Procedural skin'))
  assert.equal(credit.includes('Private maps'), studio)
  assert.ok(credit.includes('MIT code'))
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  console.log('PASS offline gallery, rotation, lighting, zoom, clay and 1440 × 1800 PNG')
  await layouts(page)
  await editor(page)
  if (full) await walkGallery(page)
  await page.close()
  await touch()
  assert.deepEqual(errors, [])
  console.log('PASS offline WebGL viewer · ' + (studio ? 'registered' : 'procedural'))
} catch (error) {
  for (const message of errors) console.error(message)
  throw error
} finally {
  await browser.close()
}
