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
        name: id,
        role,
        lens,
        definition: heads[id],
        traits: { seed, skin, cant, whisker, woman: role === 'villager' },
      })
      return entry
    })
  }),
)

const composed = new WeakMap()
export function findSitter(id) {
  const record = entries.get(id) ?? composed.get(id)
  if (!record) throw new RangeError('Unknown face ID. Choose one from catalog.')
  return record
}

// Always return a separate copy, including the curve arrays.
export const measurements = (id) => structuredClone(findSitter(id).definition)

const parts = ['style', 'skull', 'eyes', 'nose', 'mouth', 'skin']
const allowed = new Set([...parts, 'seed', 'age', 'width', 'hair'])

/**
 * Create another sitter without registering anything in the collection.
 * Each part names one of the 26 direct studies. Missing parts inherit style.
 * The frozen return value is a plain recipe. Pass it as the face argument,
 * or serialize it and use composeFace again after parsing.
 */
export function composeFace(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw TypeError('Expected a portrait recipe')
  for (const key of Object.keys(options)) if (!allowed.has(key)) throw TypeError('Unknown recipe option ' + key)
  const fields = parts.map((part) => {
    const id = Object.hasOwn(options, part) ? options[part] : options.style
    if (typeof id !== 'string' || !Object.hasOwn(readings, id)) throw RangeError('Choose a direct study for ' + part)
    return id
  })
  const [style, skull, eyes, nose, mouth, skin] = fields
  const base = entries.get(style)
  const { seed = 1, age = base.definition.tissue[0], width = 0, hair = base.definition.paint[1] } = options
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw RangeError('Seed must be a 32-bit unsigned integer')
  if (!Number.isFinite(age) || age < 0 || age > 1) throw RangeError('Age must be between 0 and 1')
  if (!Number.isFinite(width) || Math.abs(width) > 5) throw RangeError('Width adjustment must be within 5 percent')
  if (!Number.isInteger(hair) || hair < 0 || hair > 0xffffff) throw RangeError('Expected an RGB hair swatch')
  const recipe = Object.freeze({ style, skull, eyes, nose, mouth, skin, age, width, hair, seed })
  const definition = design([...fields, age, width, hair], seed, base.definition)
  const traits = {
    ...base.traits,
    seed: (base.traits.seed ^ seed) >>> 0,
    whisker: definition.whisker ?? base.traits.whisker,
  }
  composed.set(recipe, { name: 'mix-' + style + '-' + seed, role: base.role, lens: base.lens, definition, traits })
  return recipe
}
