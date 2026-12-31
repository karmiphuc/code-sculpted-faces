import { sitters } from './sitters.mjs'
import { readings } from './fit/readings.mjs'
import { cast } from './fit/casting.mjs'
import { design } from './fit/variants.mjs'

// Each identity owns its measurements, independent of selection order.
// The twenty stems and six second sittings keep their original study IDs.
const entries = new Map()
export const heads = { ...readings }
export const catalog = Object.freeze(
  sitters.flatMap(([role, title, choices], i) => {
    const direct = readings[role + '2'] ? 2 : 1
    if (choices.length !== 4 || cast[role]?.length !== choices.length - direct) throw Error('Incomplete group ' + role)
    return choices.map(([variation, seed, skin, cant, whisker, lens], j) => {
      const id = role + (j ? j + 1 : '')
      if (entries.has(id)) throw Error('Duplicate portrait ' + id)
      if (j >= direct) heads[id] = design(cast[role][j - direct], (i + 1) * 7919 + variation * 2179, readings[role])
      const entry = Object.freeze({ id, title, number: j + 1, role, source: j < direct ? 'study' : 'composite' })
      entries.set(id, {
        role,
        lens,
        definition: heads[id],
        traits: { seed, skin, cant, whisker, woman: role === 'villager' },
      })
      return entry
    })
  }),
)

export function findSitter(id) {
  const record = entries.get(id)
  if (!record) throw new RangeError('Unknown face ID. Choose one from catalog.')
  return record
}

// Always return a separate copy, including the curve arrays.
export const measurements = (id) => structuredClone(findSitter(id).definition)
