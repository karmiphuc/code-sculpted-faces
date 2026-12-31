import { findSitter } from './catalog.mjs'
import { studioHead } from './sculpt/head.mjs'
import { PortraitPen } from './sculpt/pen.mjs'

// Ellipsoids used by the coarse occlusion pass at the base of the bust.
// They emit no geometry and reproduce the studio's original ambient light.
const occluders = [
  [0, 168, 1, 7, 10, 8],
  [0, 128, 0, 16, 26, 9],
  [0, 92, 0, 14, 16, 9],
  [11, 48, 0, 6, 44, 6],
  [-11, 48, 0, 6, 44, 6],
  [24, 118, 0, 5, 24, 5],
  [-24, 118, 0, 5, 24, 5],
]

/** Create an independently owned Three.js BufferGeometry in centimetres. */
export function sculptFace(id, { clay = false, effort = 0, bust = true } = {}) {
  const { name, traits, definition } = findSitter(id)
  if (typeof clay !== 'boolean' || typeof bust !== 'boolean') throw TypeError('clay and bust must be booleans')
  if (!Number.isFinite(effort) || effort < 0 || effort > 1) throw RangeError('effort must be between 0 and 1')
  const pen = new PortraitPen({ definition, study: clay, bust, effort })
  const profile = clay ? { ...traits, skin: 0xbba897, hair: 0x6b5a52 } : traits
  pen.on(4).use('skin', definition.paint[0])
  if (!studioHead(pen, profile)) throw Error('Incomplete scalp for ' + name)
  const mesh = pen.geometry(occluders)
  mesh.name = name
  return mesh
}
