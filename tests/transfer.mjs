// No images or private pack needed. Project the returned texture addresses
// through the donor skull and compare to its independent measured landmarks.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { heads, catalog } from '../src/catalog.mjs'
import { readings } from '../src/fit/readings.mjs'
import { studioSkullSections } from '../src/fit/section.mjs'
import { studioGrain } from '../src/fit/grain.mjs'
import { studioComplexion } from '../src/fit/complexion.mjs'
import { studioBlendRelief } from '../src/fit/blend.mjs'
import { studioFeatureMap, studioCastFinish } from '../src/fit/transfer.mjs'

const width = 704,
  rows = 594,
  height = rows + 196
const faces = Object.fromEntries(Object.entries(heads).filter(([, d]) => d.source))
const offsets = { lid: [], seam: [], border: [] }
const report = (kind, id, point, naive, plate, px, v) => {
  const { screen, row, toX } = studioSkullSections(plate)
  const error = ({ i, j }) => {
    const level = 152 + ((j + 0.5) * 27.6) / rows
    const angle = (((i + 0.5) / width - 0.5) * 35.2) / 8
    return 10 * Math.hypot((screen(level) - v) * plate.frame[5], row(level).w * Math.sin(angle) - toX(px))
  }
  assert.ok(point?.weight > 0.99 && naive?.weight > 0.99, id + ' lost coverage at ' + kind)
  const mm = error(point)
  assert.ok(mm < 0.01, id + ' missed ' + kind + ' by ' + mm + ' mm')
  offsets[kind].push([mm, error(naive)])
}
let clean = 0
for (const [id, d] of Object.entries(faces)) {
  const [, eyes, mouth, , , cover, , , bare] = d.source
  const E = readings[eyes],
    M = readings[cover[2][1] ? bare : mouth]
  if (cover[2][1]) clean++
  const map = studioFeatureMap(d, E, M, rows, width)
  const same = studioFeatureMap(d, d, d, rows, width)
  const at = (points, u) => points[0] + u * (points[4] - points[0])
  for (let i = 0; i < 2; i++) {
    const t = d.eyes[i],
      s = E.eyes[i]
    for (let j = 0; j < 14; j++) {
      const u = (1 + (j % 7)) / 8,
        x = at(t, u),
        v = t[3] + d.lids[i][j]
      report('lid', id, map.eye(x, v), same.eye(x, v), E, at(s, u), s[3] + E.lids[i][j])
    }
  }
  for (let j = 0; j < 7; j++) {
    const u = (j + 1) / 8,
      x = at(d.mouth, u)
    for (const side of [-1, 0, 1]) {
      const y = (a) => a.mouth[3] + a.seal[j] + (side * a.vermilion[j + (side === 1 ? 7 : 0)] * 0.1) / a.frame[5]
      report(side ? 'border' : 'seam', id, map.lip(x, y(d)), same.lip(x, y(d)), M, at(M.mouth, u), y(M))
    }
  }
}
assert.ok(clean > 0)
assert.deepEqual(
  Object.values(offsets).map((v) => v.length),
  [1512, 378, 756],
)
for (const [kind, pairs] of Object.entries(offsets)) {
  const stats = [0, 1].map((index) => {
    const mm = pairs.map((v) => v[index]).sort((a, b) => a - b)
    return [0.5, 0.95, 1].map((q) => mm[Math.ceil(q * mm.length) - 1].toFixed(5)).join('/')
  })
  console.log(
    'PASS',
    pairs.length,
    kind,
    'points, coordinate error in mm (p50/p95/max), registered',
    stats[0],
    'same address',
    stats[1],
  )
}
console.log('PASS', clean, 'mouths use a clean source')

// Exercise the complete transfer with generated input in a public checkout.
// Poisoning one shared source would alter a later wearer, even if the first
// comparison looked fine. Also check tiles beyond the frontal chart.
const hash = (array) => createHash('sha256').update(array).digest('hex')
const donors = Object.fromEntries(Object.entries(readings).map(([id, d]) => [id, studioGrain(width, height, id, d)]))
const read = (id) => donors[id]
const donorHashes = () => Object.values(donors).map(hash)
const before = donorHashes()
const profiles = new Set(),
  procedural = new Set()
const first = new Set(catalog.map(({ role }) => role))
const lower = rows * width * 2
for (const [id, d] of Object.entries({ ...readings, ...faces })) {
  if (first.has(id)) continue
  const grain = donors[id] ?? studioGrain(width, height, id, d)
  const original = hash(grain)
  const skin = studioComplexion(width, height, d, grain)
  assert.deepEqual(skin.subarray(lower), grain.subarray(lower))
  assert.notEqual(hash(skin), original)
  assert.ok(!skin.includes(0) && !skin.includes(255), id + ' invalid procedural skin')
  procedural.add(hash(skin))
  if (d.source) {
    const base = studioBlendRelief(d.source, width, height, read)
    const make = () => {
      const seen = new Set()
      return studioCastFinish(
        width,
        height,
        d,
        readings,
        (k) => {
          assert.ok(!seen.has(k), id + ' read a chart twice')
          seen.add(k)
          return read(k)
        },
        grain,
      )
    }
    const applied = make()
    assert.equal(applied.length, grain.length)
    assert.notEqual(hash(applied), hash(base))
    assert.notEqual(hash(applied), hash(skin))
    assert.deepEqual(applied.subarray(lower), base.subarray(lower))
    // The last lock can fall below eye height in profile. A mask that
    // protects only the upper temple still prints it on a bare cheek.
    for (let j = 174; j < rows; j += 7) {
      for (const i of [0, width - 144]) {
        const at = (j * width + i) * 2
        assert.deepEqual(applied.subarray(at, at + 288), grain.subarray(at, at + 288), id + ' sideburn')
      }
    }
    for (const j of [rows - 1, rows - 2]) {
      assert.deepEqual(
        applied.subarray(j * 2 * width, (j + 1) * 2 * width),
        grain.subarray(j * 2 * width, (j + 1) * 2 * width),
      )
    }
    if (id === 'marksman4' || id === 'villager3') assert.equal(hash(make()), hash(applied))
    profiles.add(hash(applied))
  }
  assert.equal(hash(grain), original, id + ' changed its grain')
}
assert.deepEqual(donorHashes(), before)
assert.equal(procedural.size, 60)
assert.equal(profiles.size, 54)
console.log('PASS 60 procedural and 54 transferred finishes, shared donors, scalp and auxiliary tiles preserved')

// Even a broad, high-contrast band in the frontal source must fade under
// both nostrils, without flattening the septum, bridge or adjacent cheek.
const flood = new Uint8Array(width * height * 2).fill(224)
const flat = new Uint8Array(flood.length).fill(128)
for (const id of ['rifle2', 'radio3', 'legionary4']) {
  const d = faces[id]
  const result = studioCastFinish(width, height, d, readings, () => flood, flat)
  const { toX, row } = studioSkullSections(d)
  const [tip, , left, right] = d.nose
  for (const sign of [-1, 1]) {
    for (const [level, fraction, masked] of [
      [160.52, 0.58, true],
      [160.52, 0, false],
      [160.52, 1.52, false],
      [162, 0.58, false],
    ]) {
      const j = Math.floor(((level - 152) * rows) / 27.6)
      const x = toX(tip + 0.5 * sign * fraction * (right - left))
      const i = Math.floor((0.5 + (8 * Math.asin(x / row(level).w)) / 35.2) * width)
      for (const c of [0, 1]) {
        const gain = (result[2 * (j * width + i) + c] - 128) / 96
        assert.ok(masked ? gain > 0.1 && gain < 0.32 : gain > 0.65, [id, sign, level, fraction, c, gain].join(' '))
      }
    }
  }
}
console.log('PASS masked nostril rims, preserved septum, bridge and cheeks')
