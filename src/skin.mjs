import { findSitter, heads } from './catalog.mjs'
import { studioGrain } from './fit/grain.mjs'
import { studioComplexion } from './fit/complexion.mjs'
import { studioBlendRelief } from './fit/blend.mjs'
import { studioCastFinish } from './fit/transfer.mjs'

export const chartSize = Object.freeze({ width: 704, height: 790 })
const { width, height } = chartSize

// Keep reusable grain for direct studies only. Base maps handed to callers
// are copied. No module holds a reference to an optional material pack.
const generated = new Map()
function grain(id) {
  if (!generated.has(id)) generated.set(id, studioGrain(width, height, id, heads[id]))
  return generated.get(id)
}
function decode(data) {
  if (typeof data !== 'string') throw TypeError('No skin data for this study')
  const bytes =
    typeof Uint8Array.fromBase64 === 'function'
      ? Uint8Array.fromBase64(data)
      : Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  if (bytes.length !== width * height * 2) throw Error('Incorrect chart dimensions')
  return bytes
}

/** Interleaved local contrast and pigment, centred on 128. */
export function skinMap(id, { detail = true, pack } = {}) {
  const { definition: d, name } = findSitter(id)
  if (typeof detail !== 'boolean') throw TypeError('detail must be a boolean')
  if (!detail) return d.source ? studioBlendRelief(d.source, width, height, grain) : grain(name).slice()
  const direct = d.source ? undefined : (pack?.primary?.[name] ?? pack?.secondary?.[name])
  if (direct !== undefined) return decode(direct)
  const local = d.source ? studioGrain(width, height, name, d) : grain(name)
  if (d.source && pack?.secondary) {
    const read = (key) => decode(pack.primary[key] ?? pack.secondary[key])
    return studioCastFinish(width, height, d, heads, read, local)
  }
  return studioComplexion(width, height, d, local)
}

// Interleave the two signed fields with their finite differences. Keep
// sampling order identical to the previously approved skin atlas.
export function reliefPixels(data, bytes = new Uint8Array(width * height * 4)) {
  if (data.length !== width * height * 2 || bytes.length !== width * height * 4) throw Error('Wrong chart length')
  for (let i = 0; i < data.length; i += 2) {
    const at = i * 2
    bytes[at] = data[i]
    bytes[at + 1] = data[i + 1]
    const gx = (data[i + 2] ?? 128) - (data[i - 2] ?? 128)
    const gy = (data[i + width * 2] ?? 128) - (data[i - width * 2] ?? 128)
    bytes[at + 2] = 128 - Math.round(gx * 0.46)
    bytes[at + 3] = 128 - Math.round(gy * 0.46)
  }
  return bytes
}
