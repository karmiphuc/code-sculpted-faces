import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { sitters } from '../sitters.mjs'
import { readings } from './readings.mjs'
import { chartSize } from '../skin.mjs'

// The material pack contains signed contrast and pigment only. Check identity
// as well as dimensions. A perfectly valid map can belong to the wrong face.
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
export function loadSkinPack(directory) {
  const { width, height } = chartSize
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'skin.json'), 'utf8'))
  if (manifest.format !== undefined && manifest.format !== 'cast-v1') throw Error('Unknown skin pack format')
  const full = manifest.format === 'cast-v1'
  const first = new Set(sitters.map(([role]) => role))
  const roles = full ? Object.keys(readings) : [...first]
  if (manifest.width !== width || manifest.height !== height) throw Error('Skin chart dimensions changed')
  const index = manifest.faces
  if (!index || Object.keys(index).length !== roles.length || !roles.every((id) => Object.hasOwn(index, id)))
    throw Error(full ? 'Expected all 26 registered skin maps' : 'Expected one skin map for each primary portrait')
  const length = width * height * 2
  const primary = {},
    secondary = {}
  for (const id of roles) {
    const entry = index[id]
    if (!entry || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw Error('Invalid skin entry for ' + id)
    if (entry?.landmarks !== sha256(JSON.stringify(readings[id]))) throw Error('Skin landmarks changed for ' + id)
    // Only the local catalogue supplies file names. Never embed the supplied
    // JSON, file names or source plates in a viewer.
    const file = path.join(directory, id + '.skin.gz')
    const bytes = gunzipSync(fs.readFileSync(file), { maxOutputLength: length })
    if (bytes.length !== length || sha256(bytes) !== entry.sha256) throw Error('Wrong skin data for ' + id)
    const group = first.has(id) ? primary : secondary
    group[id] = bytes.toString('base64')
  }
  return full ? { primary, secondary } : { primary }
}
