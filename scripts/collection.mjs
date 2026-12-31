// Regenerate the contact sheet used for navigation. Render the procedural
// public catalogue only. Neither the offline page nor a pack is an input.
import { writeFileSync } from 'node:fs'
import { renderPlates } from './plates.mjs'
import { photograph, webp } from './camera.mjs'

const pictures = await photograph(async (page) => {
  const plates = await page.evaluate(renderPlates)
  if (!process.argv.includes('--plates'))
    plates.collection = await page.evaluate(() => {
      const camera = document.createElement('canvas')
      const { catalog, portraitStage } = Faces
      const stage = portraitStage(camera, { shadowSize: 1024 })
      const w = 168,
        h = 198,
        cols = 10
      const sheet = document.createElement('canvas')
      sheet.width = w * cols
      sheet.height = h * Math.ceil(catalog.length / cols)
      const ctx = sheet.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      for (const [i, { id }] of catalog.entries()) {
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h
        const gradient = ctx.createRadialGradient(x + 0.45 * w, y + 0.41 * h, 0, x + w / 2, y + h / 2, h * 0.73)
        gradient.addColorStop(0, '#726e63')
        gradient.addColorStop(1, '#262727')
        ctx.fillStyle = gradient
        ctx.fillRect(x, y, w, h)
        stage.render(id, { width: w * 2, height: h * 2, yaw: -0.24, span: 36.7, pan: 0.88 })
        if (stage.renderer.getContext().getError()) throw Error('WebGL error for ' + id)
        ctx.drawImage(camera, x, y, w, h)
      }
      stage.dispose()
      return sheet.toDataURL('image/webp', 0.87)
    })
  return plates
})
for (const [name, image] of Object.entries(pictures)) {
  const bytes = webp(image)
  const file = 'docs/' + name + '.webp'
  writeFileSync(file, bytes)
  console.log('Rendered', file, Math.round(bytes.length / 1024) + ' KiB')
}
