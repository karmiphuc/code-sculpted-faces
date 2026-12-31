// A single, self-contained page. Private builds use an explicit input and a
// separate output. Never search for a material pack or read one from the env.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { build, transform } from 'esbuild'
import { loadSkinPack } from '../src/fit/primary.mjs'

const args = process.argv.slice(2)
const studio = args.length === 2 && args[0] === '--studio' && Boolean(args[1])
if (args.length && !studio) throw Error('Expected no arguments or --studio <material directory>')
const read = (file) => readFileSync(file, 'utf8')
const pack = studio ? loadSkinPack(args[1]) : null
const result = await build({
  entryPoints: ['web/main.mjs'],
  write: false,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
})
const css = await transform(read('web/style.css'), { loader: 'css', minify: true, target: 'es2022' })
const thumbnail = readFileSync('docs/collection.webp').toString('base64')
const notices = [
  ...(studio ? ['Private build. Keep this file and its embedded registered skin maps in the studio.'] : []),
  read('LICENSE'),
  read('THIRD-PARTY-NOTICES.md'),
].join('\n\n')
const fields = {
  NOTICES: '<!--\n' + notices.replaceAll('--', '—') + '\n-->',
  CSS: css.code.replace('COLLECTION_DATA', () => thumbnail),
  SCRIPT: result.outputFiles[0].text.replace(/<\/script/gi, () => '<\\/script'),
  PACK: JSON.stringify(pack),
  EDITION: studio ? 'Registered skin · Private maps' : 'Procedural skin',
}
const html = read('web/index.html').replace(
  /<!--([A-Z]+)-->|\/\* (CSS|SCRIPT)_SLOT \*\/|"(PACK)_SLOT"/g,
  (_, comment, section, data) => {
    const key = comment || section || data
    if (!Object.hasOwn(fields, key)) throw Error('Unknown field ' + key)
    return fields[key]
  },
)
// Check the actual data slot. A bare "null" can also appear in the JS bundle.
const embedded = html.match(/<script id="pack" type="application\/json">\s*([^<]+)<\/script>/)?.[1].trim()
if (!html.includes(thumbnail) || !html.includes(fields.SCRIPT) || embedded !== fields.PACK)
  throw Error('Incomplete page template')
const file = studio ? 'private/Faces.html' : 'Faces.html'
if (studio) mkdirSync('private', { recursive: true, mode: 0o700 })
writeFileSync(file, html, { mode: studio ? 0o600 : 0o644 })
console.log(file + ' · ' + fields.EDITION + ' · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
