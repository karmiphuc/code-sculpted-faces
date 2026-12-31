import { catalog } from '../src/index.mjs'
import { byId, format, label } from './ui.mjs'

function tile(item, index, withText) {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.id = item.id
  button.title = label(item)
  button.setAttribute('aria-label', label(item))
  const portrait = document.createElement('span')
  portrait.className = 'tile'
  portrait.style.backgroundPosition = ((index % 10) * 100) / 9 + '% ' + (Math.floor(index / 10) * 100) / 7 + '%'
  button.append(portrait)
  if (withText) {
    const text = document.createElement('span')
    text.textContent = label(item)
    const n = document.createElement('small')
    n.textContent = format(index + 1)
    button.append(text, n)
  }
  return button
}

export function collection(select) {
  const grid = byId('grid'),
    strip = byId('strip'),
    gallery = byId('gallery'),
    query = byId('query')
  const keywords = catalog.map((item, i) => [label(item), item.id, format(i + 1)].join(' ').toLowerCase())
  for (const [index, item] of catalog.entries()) {
    for (const row of [strip, grid]) {
      const button = tile(item, index, row === grid)
      button.onclick = () => {
        if (gallery.open) gallery.close()
        select(item.id)
      }
      row.append(button)
    }
  }
  function filter() {
    const text = query.value.toLowerCase().trim()
    let count = 0
    for (const [i, button] of [...grid.children].entries()) {
      button.hidden = !keywords[i].includes(text)
      if (!button.hidden) count++
    }
    grid.scrollTop = 0
    byId('total').textContent = format(count)
    byId('empty').hidden = !!count
  }
  query.oninput = filter
  query.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return
    // Closing the dialog restores focus. Consume Enter here so it cannot
    // also click whichever button had focus before the collection opened.
    e.preventDefault()
    const term = query.value.toLowerCase().trim()
    const match = catalog.findIndex((item, i) => term === item.id || term === format(i + 1))
    const target = match < 0 ? grid.querySelector('button:not([hidden])') : grid.children[match]
    target?.click()
  }
  byId('collection').onclick = () => {
    query.value = ''
    filter()
    gallery.showModal()
    grid.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' })
  }
  strip.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault()
        strip.scrollLeft += event.deltaY * (event.deltaMode ? 24 : 1)
      }
    },
    { passive: false },
  )
  strip.onkeydown = (e) => {
    const items = [...strip.children]
    const i = items.indexOf(e.target)
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step || i < 0) return
    e.preventDefault()
    e.stopPropagation()
    const next = items[(i + step + items.length) % items.length]
    next.focus({ preventScroll: true })
    next.click()
  }
  let active
  function center() {
    if (!active) return
    strip.scrollLeft = active.offsetLeft + (active.offsetWidth - strip.clientWidth) / 2
  }
  new ResizeObserver(center).observe(strip)
  return (id) => {
    for (const parent of [strip, grid]) {
      for (const button of parent.children) {
        const current = id === button.dataset.id
        if (current) button.setAttribute('aria-current', 'true')
        else button.removeAttribute('aria-current')
        if (parent === strip) button.tabIndex = current ? 0 : -1
      }
    }
    active = strip.querySelector('[aria-current="true"]')
    if (!active) strip.firstElementChild.tabIndex = 0
    center()
  }
}
