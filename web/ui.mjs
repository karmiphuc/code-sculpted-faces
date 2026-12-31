export const byId = (id) => document.getElementById(id)
export const all = (selector) => Array.from(document.querySelectorAll(selector))
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const format = (n) => String(n).padStart(2, '0')
export const roman = ['I', 'II', 'III', 'IV']
export const label = (entry) => entry.title + ' ' + roman[entry.number - 1]
export const press = (button, active) => button.setAttribute('aria-pressed', String(active))

// Paths use a shared 24-unit grid. All controls also have accessible names.
const paths = {
  prev: 'M20 12H4M11 5l-7 7 7 7',
  next: 'M4 12h16M13 5l7 7-7 7',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  close: 'M5 5l14 14M5 19L19 5',
  sliders:
    'M3 6h5m4 0h9M3 12h12m4 0h2M3 18h3m4 0h11M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m-9 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  save: 'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 3v12M7 10l5 5 5-5',
  shuffle: 'M3 6h2q3 0 6 5l2 3q2.5 4 5 4h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m4-6q2-3 5-3h3m-3-3 3 3-3 3',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
  expand: 'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
  shrink: 'M10 4v6H4m16 0h-6V4M4 14h6v6m4 0v-6h6',
  grip: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
  orbit: 'M5 10c-6 3-2 7 7 7s13-4 7-7M9 14l3 3-3 3M7 12a5 8 0 1 1 10 0',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15.5 15.5l5 5',
}
export function icon(el, key) {
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[key] +
    '"/></svg>'
}
export function installIcons() {
  for (const node of all('[data-icon]')) icon(node, node.dataset.icon)
  for (const node of all('button.close')) node.onclick = () => node.closest('dialog').close()
  for (const modal of all('dialog'))
    modal.addEventListener('click', (event) => {
      if (event.target !== modal) return
      const b = modal.getBoundingClientRect()
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom)
        modal.close()
    })
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function error(message = '') {
  const target = byId('error')
  target.textContent = message
  target.hidden = !message
}
