import assert from 'node:assert/strict'
import { Scene } from 'three'
import { catalog, measurements, chartSize, skinMap, sculptFace, createFace, portraitStage } from '../src/index.mjs'
import { hash } from './reference.mjs'

export function verifyContracts() {
  for (const key of ['unknown', '__proto__', 'constructor', null, {}, []]) {
    for (const read of [measurements, skinMap, sculptFace]) assert.throws(() => read(key), RangeError)
  }
  const id = 'leader3'
  assert.deepEqual(chartSize, { width: 704, height: 790 })
  assert.throws(() => {
    catalog[1].id = 'changed'
  }, TypeError)
  assert.throws(() => skinMap(id, { detail: 0 }), TypeError)
  assert.throws(() => sculptFace(id, { clay: 1 }), TypeError)
  assert.throws(() => sculptFace(id, { bust: null }), TypeError)
  assert.throws(() => portraitStage(null, { shadowSize: 0 }), RangeError)
  assert.throws(() => skinMap('leader', { pack: { primary: { leader: 'AA==' } } }), /dimensions/)
  for (const effort of [-0.01, 1.01, NaN, Infinity, '0']) assert.throws(() => sculptFace(id, { effort }), RangeError)
  const d = measurements(id)
  d.lids[0][0]++
  assert.notEqual(d.lids[0][0], measurements(id).lids[0][0])
  const bytes = skinMap('rifle', { detail: false })
  const original = hash(bytes)
  bytes.fill(0)
  assert.equal(hash(skinMap('rifle', { detail: false })), original)
  const bust = sculptFace(id)
  const short = sculptFace(id, { bust: false })
  const tense = sculptFace(id, { bust: false, effort: 1 })
  bust.computeBoundingBox()
  short.computeBoundingBox()
  assert.ok(short.boundingBox.min.y > bust.boundingBox.min.y + 10)
  assert.notEqual(hash(short.attributes.position.array), hash(tense.attributes.position.array))
  for (const g of [bust, short, tense]) g.dispose()
  // A detail toggle must retain geometry by identity. Disposing one face
  // cannot invalidate a sibling's shared texture resources.
  const a = createFace(id)
  const b = createFace('villager2')
  const scene = new Scene()
  scene.add(a.mesh, b.mesh)
  const g = a.mesh.geometry
  const signature = hash(g.attributes.position.array)
  let disposed = 0
  for (const obj of [g, a.mesh.material]) obj.addEventListener('dispose', () => disposed++)
  a.setDetail(false)
  a.setDetail(true)
  assert.equal(a.mesh.geometry, g)
  assert.equal(hash(g.attributes.position.array), signature)
  assert.throws(() => a.setDetail(0), TypeError)
  assert.throws(() => a.setPixelSize(NaN), RangeError)
  a.dispose()
  a.dispose()
  assert.equal(disposed, 2)
  assert.equal(scene.children.length, 1)
  assert.equal(scene.children[0], b.mesh)
  assert.throws(() => a.setDetail(true), /disposed/)
  b.setDetail(false)
  b.dispose()
  assert.equal(scene.children.length, 0)
  console.log('PASS independent inputs, expression, short neck, material switching and resource ownership')
}
