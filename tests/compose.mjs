import assert from 'node:assert/strict'
import { catalog, composeFace, measurements, sculptFace, skinMap } from '../src/index.mjs'
import { hash } from './reference.mjs'

export function verifyRecipes() {
  const spec = {
    style: 'falconer',
    skull: 'champion',
    eyes: 'villager',
    nose: 'ironmonk2',
    mouth: 'gunner',
    skin: 'rifle',
    age: 0.58,
    width: 3,
    hair: 0x48332e,
    seed: 724,
  }
  const a = composeFace(spec),
    b = composeFace(JSON.parse(JSON.stringify(a)))
  const donor = measurements('falconer')
  assert.ok(Object.isFrozen(a))
  assert.deepEqual(a, b)
  assert.deepEqual(measurements(a), measurements(b))
  assert.notDeepEqual(measurements(a), donor)
  const geometry = (who) => {
    const g = sculptFace(who)
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    const stamp = hash(g.attributes.position.array)
    g.dispose()
    return stamp
  }
  const expected = geometry(a)
  assert.notEqual(geometry(composeFace({ ...a, eyes: 'huscarl' })), expected)
  assert.equal(geometry(b), expected)
  assert.equal(hash(skinMap(a)), hash(skinMap(b)))
  assert.notEqual(hash(skinMap(a)), hash(skinMap(a, { detail: false })))
  assert.deepEqual(measurements('falconer'), donor)
  assert.equal(catalog.length, 80)
  for (const { id, source } of catalog) {
    const start = composeFace({ from: id })
    const copy = composeFace(JSON.parse(JSON.stringify(start)))
    assert.deepEqual(measurements(copy), measurements(id), id + ' should keep its own landmarks when opened')
    if (source !== 'study') continue
    const defaults = composeFace({ style: id })
    assert.equal(defaults.skull, id)
    assert.equal(defaults.skin, id)
    assert.equal(defaults.age, measurements(id).tissue[0])
    assert.ok(measurements(defaults).source[8], id + ' needs an unobstructed mouth')
  }
  for (const invalid of [
    { skull: '__proto__' },
    { style: 'villager3' },
    { eyes: null },
    { eye: 'radio' },
    { hair: -1 },
    { hair: 0x1000000 },
    { age: 2 },
    { age: NaN },
    { seed: 1.21 },
    { seed: '12' },
    { width: 6 },
    { width: -8 },
    { from: 'missing' },
  ]) {
    assert.throws(() => composeFace({ ...spec, ...invalid }))
  }
  assert.throws(() => composeFace({}))
  assert.throws(() => measurements(JSON.parse(JSON.stringify(a))), RangeError)
  console.log('PASS reproducible recipes, all 26 direct studies and isolated edits')
}
