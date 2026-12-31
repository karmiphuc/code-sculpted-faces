// Produce a portable skill folder from tracked project files. Use a new
// directory every time so stale files cannot leak from a previous build.
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const name = 'code-sculpted-faces'
const prefix = 'skills/' + name + '/'
const sources = [
  'src',
  'scripts',
  'web',
  'examples',
  'tests',
  'docs',
  prefix,
  'package.json',
  'package-lock.json',
  '.gitignore',
  '.prettierrc.json',
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'CHANGELOG.md',
  'README.md',
]
const files = execFileSync('git', ['ls-files', '-z', '--', ...sources], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
for (const entry of [
  prefix + 'SKILL.md',
  'src/index.mjs',
  'docs/collection.webp',
  'web/main.mjs',
  'package-lock.json',
]) {
  if (!files.includes(entry)) throw Error('Run in a complete source checkout. Missing ' + entry)
}
mkdirSync('dist', { recursive: true })
const root = join(mkdtempSync('dist/skill-'), name)
for (const file of files) {
  const stats = lstatSync(file)
  const illustration = /^docs\/(cover|collection|detail)\.webp$/.test(file)
  if (
    !stats.isFile() ||
    stats.size > 512 * 1024 ||
    (!illustration && !/\.(mjs|md|html|css|json|txt)$/.test(file) && !['.gitignore', 'LICENSE'].includes(file))
  )
    throw Error('Check unexpected skill input ' + file)
  const guide = file.startsWith(prefix)
  const out = guide ? join(root, file.slice(prefix.length)) : join(root, 'kit', file)
  const bytes =
    file === 'README.md'
      ? readFileSync(file, 'utf8').replace('(' + prefix + 'SKILL.md)', '(../SKILL.md)')
      : readFileSync(file)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, bytes, { flag: 'wx' })
}
console.log(root)
