import { build } from 'esbuild'
import { launchChrome } from './chrome.mjs'

// The illustration tools load only this checkout's procedural renderer.
export async function photograph(render) {
  const code = await build({
    stdin: {
      contents: "export * from './src/index.mjs'; export * from './web/framing.mjs'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    target: 'es2022',
    format: 'iife',
    globalName: 'Faces',
  })
  const browser = await launchChrome()
  try {
    const page = await browser.newPage({ offline: true })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.addScriptTag({ content: code.outputFiles[0].text })
    const result = await render(page)
    if (errors.length) throw Error(errors.join('\n'))
    return result
  } finally {
    await browser.close()
  }
}

export function webp(image) {
  if (!image.startsWith('data:image/webp;base64,')) throw Error('WebP encoder unavailable')
  return Buffer.from(image.split(',')[1], 'base64')
}
