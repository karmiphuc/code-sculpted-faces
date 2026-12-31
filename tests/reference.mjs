// Generated independently from the 80 public portrait meshes at the source
// commit in docs/checkpoints.md. Do not bless changes by regenerating these
// digests from the implementation under test.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { catalog, sculptFace, skinMap } from '../src/index.mjs'
import { verifyFrame } from './framing.mjs'
import { reliefPixels } from '../src/skin.mjs'

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const names = ['index', 'position', 'normal', 'color', 'uv', 'skin', 'extra']
const fixtures = readFileSync(new URL('./reference.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .map((row) => row.split(' '))
export function verifyCatalog() {
  assert.deepEqual(
    catalog.map((item) => item.id),
    fixtures.map((row) => row[0]),
  )
  assert.equal(catalog.length, 80)
  assert.equal(catalog.filter((item) => item.source === 'study').length, 26)
  const bodies = new Set(),
    clays = new Set(),
    skins = new Set()
  let total = 0
  for (const [id, n, t, digest, cn, ct, cdigest, detailDigest, baseDigest] of fixtures) {
    for (const [clay, vertices, triangles, expected] of [
      [false, n, t, digest],
      [true, cn, ct, cdigest],
    ]) {
      const g = sculptFace(id, { clay })
      const note = id + (clay ? ' clay' : ' colour')
      assert.equal(g.name, id)
      assert.equal(g.index.count, Number(triangles) * 3, note)
      const attr = { index: g.index, ...g.attributes }
      assert.deepEqual(Object.keys(attr).sort(), names.slice().sort())
      for (const a of Object.values(g.attributes)) assert.equal(a.count, Number(vertices), note)
      assert.ok(g.attributes.position.array.every(Number.isFinite), note + ' finite positions')
      assert.ok(g.attributes.uv.array.every(Number.isFinite), note + ' finite coordinates')
      assert.ok(
        g.index.array.every((i) => i < Number(vertices)),
        note + ' triangle index in range',
      )
      const actual = names.map((k) => hash(attr[k].array))
      assert.equal(
        hash(actual.join('')),
        expected,
        note + ' mesh (indices, positions, normals, colour, UV, skin, extra)',
      )
      ;(clay ? clays : bodies).add(actual[1])
      if (!clay) verifyFrame(id, g)
      g.dispose()
    }
    const detailed = hash(reliefPixels(skinMap(id)))
    const base = hash(reliefPixels(skinMap(id, { detail: false })))
    assert.equal(detailed, detailDigest, id + ' detailed skin')
    assert.equal(base, baseDigest, id + ' base skin')
    assert.notEqual(base, detailed, id + ' missing skin pass')
    skins.add(detailed)
    if (++total % 20 === 0) console.log('PASS', total, 'portraits · two geometries and two skin finishes per sitter')
  }
  for (const set of [bodies, clays, skins]) assert.equal(set.size, catalog.length)
}
