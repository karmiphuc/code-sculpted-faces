import { frameFor } from './framing.mjs'
import { catalog, composeFace, portraitStage } from '../src/index.mjs'
import { byId, label, download } from './ui.mjs'

const components = { style: 'Grooming', skull: 'Skull & jaw', eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth', skin: 'Skin' }
const studies = catalog.filter((entry) => entry.source === 'study')
const parts = Object.keys(components)
const random = () => Math.floor(Math.random() * 0x100000000)
const choose = () => studies[random() % studies.length].id
const input = (key) => byId('part-' + key)

export function atelier({ pack, current, use }) {
  const dialog = byId('atelier'),
    preview = byId('proof')
  const age = byId('age'),
    width = byId('width'),
    seed = byId('seed'),
    hair = byId('hair')
  const note = byId('recipeError')
  let stage, recipe, scheduled, from
  function setError(text) {
    note.textContent = text
    note.hidden = !text
    byId('apply').disabled = byId('saveRecipe').disabled = !!text
  }
  for (const [part, title] of Object.entries(components)) {
    const field = document.createElement('label')
    field.textContent = title
    const select = document.createElement('select')
    select.id = 'part-' + part
    for (const item of studies) select.add(new Option(label(item), item.id))
    field.append(select)
    byId('parts').append(field)
  }
  function read() {
    if (!seed.validity.valid) throw Error('Use a whole seed from 0 to 4294967295.')
    return composeFace({
      ...(from ? { from } : {}),
      ...Object.fromEntries(parts.map((key) => [key, input(key).value])),
      age: +age.value,
      width: +width.value,
      seed: +seed.value,
      hair: parseInt(hair.value.slice(1), 16),
    })
  }
  function previewRecipe() {
    if (!dialog.open) return
    try {
      const next = read()
      stage ??= portraitStage(preview, { pack, shadowSize: 1024 })
      const { span, vertical } = frameFor(next)
      stage.render(next, { yaw: -0.34, span, pan: vertical })
      recipe = next
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }
  function schedule(delay = 100) {
    byId('ageValue').textContent = Math.round(age.value * 100) + '%'
    byId('widthValue').textContent = (+width.value > 0 ? '+' : '') + Number((+width.value).toFixed(1)) + '%'
    clearTimeout(scheduled)
    byId('apply').disabled = byId('saveRecipe').disabled = true
    scheduled = setTimeout(previewRecipe, delay)
  }
  function fill(value) {
    for (const key of parts) input(key).value = value[key]
    from = value.from
    age.value = String(value.age)
    width.value = String(value.width)
    seed.value = String(value.seed)
    hair.value = '#' + value.hair.toString(16).padStart(6, '0')
    schedule(0)
  }
  function randomize(style = choose()) {
    const preset = Object.fromEntries(parts.map((part) => [part, part === 'style' ? style : choose()]))
    fill(composeFace({ ...preset, age: (100 + (random() % 800)) / 1000, width: (random() % 9) - 4, seed: random() }))
  }
  byId('randomize').onclick = () => randomize()
  dialog.addEventListener('input', (e) => {
    if (e.target.type !== 'file') schedule()
  })
  byId('compose').onclick = () => {
    const who = current()
    dialog.showModal()
    fill(typeof who === 'object' ? who : composeFace({ from: who }))
  }
  byId('saveRecipe').onclick = () =>
    download(
      new Blob([JSON.stringify(recipe, null, 2) + '\n'], { type: 'application/json' }),
      'face-' + recipe.seed + '.json',
    )
  byId('loadRecipe').onclick = () => byId('file').click()
  byId('file').onchange = async (event) => {
    const file = event.target.files[0]
    if (!file) return
    clearTimeout(scheduled)
    try {
      if (file.size > 16384) throw Error('Choose a small portrait JSON file.')
      const imported = composeFace(JSON.parse(await file.text()))
      if (dialog.open) fill(imported)
    } catch (e) {
      setError(e instanceof SyntaxError ? 'Choose valid JSON.' : e.message)
    } finally {
      event.target.value = ''
    }
  }
  byId('apply').onclick = () => {
    dialog.close()
    use(recipe)
  }
  dialog.addEventListener('close', () => {
    clearTimeout(scheduled)
    if (stage) {
      stage.dispose()
      stage = null
    }
  })
}
