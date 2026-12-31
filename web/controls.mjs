import { all, byId, clamp, icon, press, error } from './ui.mjs'

// A gesture changes the camera, never the subject. Track both touch points
// so removing one finger from a pinch doesn't cause a jump in yaw.
export function controls({ camera, invalidate, step, save, setMode, shuffle }) {
  const scene = byId('scene')
  const points = new Map()
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
  const moving = () => points.size > 0
  function changed() {
    camera.zoom = clamp(camera.zoom, 0.82, 3.6)
    camera.pitch = clamp(camera.pitch, -1.15, 1.15)
    camera.yaw = wrap(camera.yaw)
    camera.pan = clamp(camera.pan, -15, 13)
    camera.offset = clamp(camera.offset, -12, 12)
    byId('reset').textContent = Math.round(camera.zoom * 100) + '%'
    byId('minus').disabled = camera.zoom <= 0.82
    byId('plus').disabled = camera.zoom >= 3.6
    press(byId('light'), camera.reverse)
    for (const b of all('[data-angle]'))
      press(b, Math.abs(+b.dataset.angle - camera.yaw) < 0.001 && Math.abs(camera.pitch) < 0.001)
    invalidate(moving())
  }
  function pan(dx, dy) {
    const unit = 40 / (camera.zoom * scene.clientHeight)
    camera.offset -= unit * dx
    camera.pan += unit * dy
  }
  function zoom(scale) {
    camera.zoom *= scale
    changed()
  }
  function orbit(dx, dy) {
    camera.yaw += dx
    camera.pitch += dy
    changed()
  }
  const position = (e) => ({ x: e.clientX, y: e.clientY })
  function chord() {
    const [a, b] = points.values()
    return { length: Math.hypot(b.x - a.x, b.y - a.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }
  scene.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('#wipe') || points.size > 1) return
    scene.setPointerCapture(e.pointerId)
    points.set(e.pointerId, position(e))
    scene.classList.add('turning')
    byId('guide').classList.add('learned')
  })
  scene.addEventListener('pointermove', (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    if (points.size === 2) {
      const a = chord()
      points.set(e.pointerId, position(e))
      const b = chord()
      pan(b.x - a.x, b.y - a.y)
      if (a.length > 8) camera.zoom *= b.length / a.length
    } else {
      const dx = e.clientX - prev.x,
        dy = e.clientY - prev.y
      points.set(e.pointerId, position(e))
      if (e.shiftKey) pan(dx, dy)
      else {
        const rate = 4 / (Math.min(scene.clientHeight, scene.clientWidth) * Math.sqrt(camera.zoom))
        camera.yaw -= dx * rate
        camera.pitch += dy * rate
      }
    }
    changed()
  })
  function release(e) {
    if (!points.delete(e.pointerId)) return
    if (!moving()) {
      scene.classList.remove('turning')
      invalidate(false)
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) scene.addEventListener(event, release)
  scene.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : e.deltaMode ? 0.045 : 0.00175)))
    },
    { passive: false },
  )
  scene.ondblclick = (e) => {
    if (!e.target.closest('#wipe')) byId('reset').click()
  }
  byId('plus').onclick = () => zoom(1.22)
  byId('minus').onclick = () => zoom(1 / 1.22)
  byId('reset').onclick = () => {
    Object.assign(camera, { yaw: 0, pitch: 0, pan: 0, offset: 0, zoom: 1 })
    changed()
  }
  byId('light').onclick = () => {
    camera.reverse = !camera.reverse
    changed()
  }
  for (const button of all('[data-angle]'))
    button.onclick = () => {
      Object.assign(camera, { yaw: +button.dataset.angle, pitch: 0, pan: 0, offset: 0 })
      changed()
    }
  const expand = byId('expand')
  if (!document.fullscreenEnabled) expand.hidden = true
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      error('Full screen is unavailable in this window.')
    }
  }
  document.addEventListener('fullscreenchange', () => {
    press(expand, !!document.fullscreenElement)
    icon(expand.firstElementChild, document.fullscreenElement ? 'shrink' : 'expand')
  })
  byId('help').onclick = () => byId('shortcuts').showModal()
  byId('prev').onclick = () => step(-1)
  byId('next').onclick = () => step(1)
  byId('shuffle').onclick = shuffle
  byId('save').onclick = save
  for (const b of all('[data-mode]')) b.onclick = () => setMode(b.dataset.mode)
  const shortcuts = {
    1: () => setMode('skin'),
    2: () => setMode('clay'),
    3: () => setMode('compare'),
    arrowleft: () => step(-1),
    arrowright: () => step(1),
    r: shuffle,
    0: () => byId('reset').click(),
    '+': () => zoom(1.22),
    '=': () => zoom(1.22),
    '-': () => zoom(1 / 1.22),
    l: () => byId('light').click(),
    f: () => expand.click(),
    s: save,
    g: () => byId('collection').click(),
    '?': () => byId('help').click(),
  }
  document.addEventListener('keydown', (event) => {
    if (
      document.querySelector('dialog[open]') ||
      (event.target instanceof HTMLInputElement && event.target.id !== 'divider') ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return
    const key = event.key.toLowerCase()
    if (event.shiftKey && key.startsWith('arrow')) {
      event.preventDefault()
      orbit(
        (key === 'arrowright') * 0.14 - (key === 'arrowleft') * 0.14,
        (key === 'arrowup') * 0.12 - (key === 'arrowdown') * 0.12,
      )
      return
    }
    if (!Object.hasOwn(shortcuts, key)) return
    event.preventDefault()
    if (!event.repeat || key === '+' || key === '=' || key === '-') shortcuts[key]()
  })
  return changed
}
