import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { mock } from 'node:test'
import assert from 'node:assert/strict'
import { chartSize, catalog, measurements, skinMap } from '../src/index.mjs'
import { loadSkinPack } from '../src/fit/primary.mjs'
import { hash } from './reference.mjs'

// Run the complete loader, with in-memory files made from synthetic samples.
// A failure anywhere must reject the pack before the viewer can use it.
export function verifyPack() {
  const bodies = new Map()
  const faces = {}
  const samples = Buffer.alloc(chartSize.width * chartSize.height * 2, 128)
  const checks = {}
  for (const { id, source } of catalog) {
    if (source !== 'study') continue
    samples[0]++
    const sha256 = hash(samples)
    faces[id] = { landmarks: hash(JSON.stringify(measurements(id))), sha256 }
    checks[id] = sha256
    bodies.set(id + '.skin.gz', gzipSync(samples))
  }
  const manifest = { ...chartSize, faces, format: 'cast-v1' }
  let current = manifest
  const load = () => loadSkinPack('synthetic')
  const reader = mock.method(fs, 'readFileSync', (file) => {
    assert.equal(path.dirname(file), 'synthetic')
    const name = path.basename(file)
    if (name === 'skin.json') return JSON.stringify(current)
    if (!bodies.has(name)) throw Error('Missing ' + name)
    return bodies.get(name)
  })
  try {
    const pack = load()
    assert.equal(Object.keys(pack.primary).length, 20)
    assert.equal(Object.keys(pack.secondary).length, 6)
    for (const id of Object.keys(faces)) assert.equal(hash(skinMap(id, { pack })), checks[id])
    const base = skinMap('rifle', { detail: false })
    assert.equal(hash(skinMap('rifle', { detail: false, pack })), hash(base))
    current = { ...chartSize, faces: Object.fromEntries(Object.keys(pack.primary).map((id) => [id, faces[id]])) }
    const small = load()
    assert.equal(small.secondary, undefined)
    assert.equal(hash(skinMap('villager3', { pack: small })), hash(skinMap('villager3')))
    const reject = (changes, expression) => {
      current = { ...manifest, ...changes }
      assert.throws(load, expression)
    }
    reject({ format: 'other' }, /format/)
    reject({ width: 703 }, /dimensions/)
    reject({ faces: { ...faces, other: {} } }, /26/)
    reject({ faces: { ...faces, rifle: { ...faces.rifle, landmarks: faces.leader.landmarks } } }, /landmarks/)
    reject({ faces: { ...faces, rifle: { ...faces.rifle, sha256: '?' } } }, /Invalid skin entry/)
    current = manifest
    bodies.set('rifle.skin.gz', bodies.get('leader.skin.gz'))
    assert.throws(load, /Wrong skin data/)
    bodies.set('rifle.skin.gz', gzipSync(Buffer.alloc(samples.length + 1)))
    assert.throws(load, { code: 'ERR_BUFFER_TOO_LARGE' })
    bodies.delete('rifle.skin.gz')
    assert.throws(load, /Missing rifle/)
  } finally {
    reader.mock.restore()
  }
  console.log('PASS complete and legacy skin packs, landmark registration and damaged inputs')
}
