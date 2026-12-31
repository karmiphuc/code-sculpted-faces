import { frameFor, project } from './framing.mjs'
import { catalog, composeFace, portraitStage } from '../src/index.mjs'
import { all, byId, download, error, format, installIcons, press, roman, label } from './ui.mjs'
import { collection } from './collection.mjs'
import { controls } from './controls.mjs'
import { atelier } from './atelier.mjs'

const canvas = byId('portrait'),
  before = byId('before'),
  scene = byId('scene'),
  divider = byId('divider')
const pack = JSON.parse(byId('pack').textContent)
byId('pack').remove()
const camera = { yaw: -0.645, pitch: 0, zoom: 1, pan: 0, offset: 0, reverse: false }
const initial = 'falconer'
const ids = catalog.map((c) => c.id)
let selected,
  stage,
  index = ids.indexOf(initial),
  mode = 'skin',
  frame = 0,
  interactive = false,
  exporting = false
let framing
const busy = byId('busy')
const compare = () => mode === 'compare'
const handle = () => (typeof selected === 'string' ? selected : 'mix-' + selected.seed)

function positionDivider() {
  scene.style.setProperty('--split', divider.value + '%')
  divider.setAttribute('aria-valuetext', Math.round(divider.value) + '% base skin')
}
divider.oninput = positionDivider
positionDivider()

// The comparison uses the same live geometry, shadows, camera and sampling
// rate on both sides. Only the packed relief texture changes.
function render(width, height) {
  const options = { ...project(framing, camera, width, height), clay: mode === 'clay' }
  if (compare()) {
    stage.render(selected, { ...options, detail: false })
    if (before.width !== width || before.height !== height) {
      before.width = width
      before.height = height
    }
    const c = before.getContext('2d')
    c.globalCompositeOperation = 'copy'
    c.drawImage(canvas, 0, 0)
  }
  stage.render(selected, options)
}
function draw() {
  frame = 0
  if (!stage || !selected || !scene.clientWidth || !scene.clientHeight) return
  try {
    const w = scene.clientWidth,
      h = scene.clientHeight
    const density = Math.min(interactive ? 1 : Math.max(1.35, devicePixelRatio), 2400 / w, 1640 / h)
    render(Math.max(1, Math.round(w * density)), Math.max(1, Math.round(h * density)))
    document.body.dataset.current = handle()
    document.body.dataset.mode = mode
    document.body.dataset.ready = 'true'
    error('')
  } catch (e) {
    error('Could not render this portrait. ' + e.message)
    console.error(e)
  } finally {
    busy.hidden = true
  }
}
function invalidate(drag = false) {
  document.body.classList.toggle('detail-view', camera.zoom > 1.18 || Math.abs(camera.offset) > 1.4)
  interactive = drag
  if (!frame) frame = requestAnimationFrame(draw)
}
function setMode(value) {
  if (mode === value) return
  mode = value
  for (const button of all('[data-mode]')) press(button, mode === button.dataset.mode)
  before.hidden = byId('wipe').hidden = !compare()
  document.body.classList.toggle('comparing', compare())
  invalidate()
}
async function save() {
  if (exporting || !stage) return
  exporting = byId('save').disabled = true
  const filename = handle() + '-' + mode + '.png'
  try {
    const W = 1440,
      H = 1800
    const out = document.createElement('canvas')
    out.width = W
    out.height = H
    const ctx = out.getContext('2d')
    render(W, H)
    const gradient = ctx.createRadialGradient(0.48 * W, 0.42 * H, 0, 0.5 * W, 0.46 * H, 0.72 * H)
    gradient.addColorStop(0, '#676962')
    gradient.addColorStop(0.6, '#313735')
    gradient.addColorStop(1, '#181b1b')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
    if (compare()) {
      const point = Math.round((+divider.value * W) / 100)
      if (point > 0) ctx.drawImage(before, 0, 0, point, H, 0, 0, point, H)
      if (point < W) ctx.drawImage(canvas, point, 0, W - point, H, point, 0, W - point, H)
      ctx.fillStyle = '#e7dbc4'
      ctx.fillRect(point - 1, 0, 2, H)
    } else ctx.drawImage(canvas, 0, 0)
    draw()
    const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'))
    if (!blob) throw Error('The browser could not encode this image.')
    download(blob, filename)
  } catch (e) {
    draw()
    error('Export failed. ' + e.message)
  } finally {
    exporting = byId('save').disabled = false
  }
}

function toHash(face) {
  return typeof face === 'string' ? face : 'mix?' + new URLSearchParams(face)
}
function fromHash() {
  const raw = location.hash.slice(1)
  if (ids.includes(raw)) return raw
  if (raw.startsWith('mix?') && raw.length < 1024) {
    const spec = Object.fromEntries(new URLSearchParams(raw.slice(4)))
    for (const k of ['hair', 'age', 'width', 'seed']) if (Object.hasOwn(spec, k)) spec[k] = Number(spec[k])
    try {
      return composeFace(spec)
    } catch {
      return initial
    }
  }
  return initial
}
function select(next, updateHash = true) {
  if (next === selected) return
  selected = next
  const original = typeof next === 'string'
  if (original) index = ids.indexOf(next)
  const info = catalog[index]
  framing = frameFor(next)
  const title = original ? info.title : 'New face'
  byId('count').textContent = original ? 'Portrait ' + format(index + 1) + ' / ' + catalog.length : 'Seed ' + next.seed
  byId('name').textContent = title
  byId('edition').textContent = original ? roman[info.number - 1] : ''
  byId('identity').classList.toggle('wide', title.length > 10)
  document.title = (original ? label(info) : 'Face ' + next.seed) + ' · Code Sculpted Faces'
  canvas.setAttribute('aria-label', original ? label(info) : 'Composed portrait')
  markSelection(next)
  document.body.dataset.ready = 'false'
  busy.hidden = false
  if (updateHash && location.hash.slice(1) !== toHash(next)) location.hash = toHash(next)
  invalidate()
}
const step = (n) => select(ids[(index + n + ids.length) % ids.length])
const shuffle = () => step(1 + Math.floor(Math.random() * (ids.length - 1)))
installIcons()
const markSelection = collection(select)
window.addEventListener('hashchange', () => {
  const next = fromHash()
  if (!selected || toHash(next) !== toHash(selected)) select(next, false)
})
try {
  stage = portraitStage(canvas, { pack })
  const changed = controls({ camera, invalidate, step, save, setMode, shuffle })
  atelier({ pack, current: () => selected, use: select })
  new ResizeObserver(() => invalidate()).observe(scene)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    error('The graphics context was lost. Waiting for the browser to restore it.')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    stage.renderer.shadowMap.needsUpdate = true
    invalidate()
  })
  select(fromHash(), false)
  changed()
} catch (e) {
  document.body.classList.add('unsupported')
  error(
    'This viewer needs WebGL 2. You can still browse All faces. Enable hardware acceleration and reopen the page to view them in 3D.',
  )
  console.error(e)
}
