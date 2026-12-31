// Draw the repository card from the public renderer. Run this script from
// the project root. No existing artwork or skin pack is read by the camera.
import { mkdirSync, writeFileSync } from 'node:fs'
import { photograph } from '../scripts/camera.mjs'

const jpeg = await photograph(async (page) => {
  await page.setViewportSize({ width: 1280, height: 640 })
  const portraits = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    const stage = Faces.portraitStage(canvas)
    const poses = [
      ['falconer', { span: 36.8, pan: -0.5, yaw: -0.53, offset: -1.45 }],
      ['archer3', { span: 34.4, pan: -0.45, yaw: -0.12 }],
      ['villager2', { span: 35.5, pan: 0, yaw: 0.21, reverse: true }],
      ['samurai', { span: 36.2, pan: 1.5, yaw: 0.68, offset: 1.68, reverse: true }],
    ]
    try {
      return poses.map(([id, pose]) => {
        stage.render(id, { width: 640, height: 912, ...pose })
        if (stage.renderer.getContext().getError()) throw Error('Preview render failed for ' + id)
        return canvas.toDataURL()
      })
    } finally {
      stage.dispose()
    }
  })
  await page.setContent(`<!doctype html><meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0 }
      body { background: #111614; color: #faf5e8; font-family: -apple-system, BlinkMacSystemFont, sans-serif }
      main { background: radial-gradient(ellipse at center 26%, #3a423c, #121715 70%); height: 640px; display: flex }
      figure { width: 320px; height: 456px; background: radial-gradient(ellipse at 45% 35%, #696e63, #252b29 64%, #141817) }
      img { width: 320px; display: block }
      footer {
        position: absolute; inset: 0; padding-bottom: 62px;
        background: linear-gradient(0deg, #0d110f 8%, #0d110ff8 29%, transparent 55%);
        display: flex; flex-direction: column; align-items: center; justify-content: flex-end
      }
      h1 { font: normal 94px/1 'Iowan Old Style', Baskerville, Georgia, serif; letter-spacing: -.037em }
      em, b { color: #ebc68f }
      p { display: flex; align-items: center; gap: 21px; font-size: 27px; line-height: 1.28;
          letter-spacing: .01em; margin-top: 14px; padding-bottom: 4px }
      b { font-weight: 500 }
      b::after { content: ''; display: inline-block; width: 5px; height: 5px; border-radius: 50%;
                 background: #c5ad83; margin: 0 0 6px 21px }
      span { font-size: 26px; color: #cecfc6; letter-spacing: -.008em }
    </style>
    <main>${portraits.map((src) => '<figure><img src="' + src + '"></figure>').join('')}</main>
    <footer>
      <h1>Code Sculpted <em>Faces</em></h1>
      <p><b>@karmiphuc</b><span>80 portraits in Three.js</span></p>
    </footer>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((image) => image.decode()))
  })
  return page.screenshot({ type: 'jpeg', quality: 95 })
})
mkdirSync('out', { recursive: true })
writeFileSync('out/social-preview.jpg', jpeg)
console.log('Rendered out/social-preview.jpg')
