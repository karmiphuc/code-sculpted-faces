import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { catalog, composeFace } from '../src/index.mjs'
import { photograph, webp } from './camera.mjs'

const [input, ...extra] = process.argv.slice(2)
if (!input || extra.length) throw Error('Supply a single catalogue ID or a JSON recipe file')
const item = catalog.find((row) => row.id === input)
let sitter = input
if (!item) {
  if (!input.endsWith('.json')) throw Error('Unknown portrait ID')
  const file = statSync(input)
  if (!file.isFile() || file.size > 16384) throw Error('Expected a small JSON recipe')
  sitter = composeFace(JSON.parse(readFileSync(input, 'utf8')))
}
const name = item?.id ?? 'mix-' + sitter.style + '-' + sitter.seed
const sheet = await photograph((page) =>
  page.evaluate(
    ({ sitter, name }) => {
      const { composeFace, portraitStage, project, frameFor } = Faces
      const id = typeof sitter === 'string' ? sitter : composeFace(sitter)
      const frame = frameFor(id),
        w = 430,
        h = 496,
        caption = 43
      const board = document.createElement('canvas')
      board.width = w * 3
      board.height = (h + caption) * 2
      const ctx = board.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      const source = document.createElement('canvas')
      const stage = portraitStage(source)
      const close = { zoom: 1.97, yaw: -0.18, reverse: true }
      const shots = [
        ['Front', {}],
        ['Turn', { yaw: -0.645 }],
        ['Profile', { yaw: Math.PI / 2, reverse: true }],
        ['Clay', { ...close, clay: true }],
        ['Base', { ...close, detail: false }],
        ['Detailed', close],
      ]
      for (const [i, [label, options]] of shots.entries()) {
        const x = (i % 3) * w,
          y = Math.floor(i / 3) * (h + caption)
        const camera = { yaw: 0, pitch: 0, offset: 0, zoom: 1, pan: 0, reverse: false, ...options }
        const view = project(frame, camera, 2 * w, 2 * h)
        stage.render(id, { ...view, ...options })
        if (stage.renderer.getContext().getError()) throw Error('WebGL error rendering ' + label)
        const light = ctx.createRadialGradient(x + w * 0.46, y + h * 0.42, 0, x + w * 0.5, y + h * 0.5, 0.7 * h)
        light.addColorStop(0, '#575e54')
        light.addColorStop(1, '#202423')
        ctx.fillStyle = light
        ctx.fillRect(x, y, w, h)
        ctx.drawImage(source, x, y, w, h)
        ctx.fillStyle = '#121513'
        ctx.fillRect(x, y + h, w, caption)
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#eee4ce'
        ctx.font = '18px Georgia'
        ctx.fillText(label, x + 16, y + h + caption / 2)
        ctx.fillStyle = '#ccb386'
        ctx.font = '13px monospace'
        ctx.textAlign = 'right'
        ctx.fillText(name, x + w - 16, y + h + caption / 2)
        ctx.textAlign = 'left'
      }
      stage.dispose()
      return board.toDataURL('image/webp', 0.92)
    },
    { sitter, name },
  ),
)
const target = 'out/proofs/' + name + '.webp'
mkdirSync('out/proofs', { recursive: true })
writeFileSync(target, webp(sheet))
console.log('Rendered', target)
