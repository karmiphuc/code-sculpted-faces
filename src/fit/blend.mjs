// Only the 26 measured studies have their own relief maps. For an extra
// wearer combine signed skin detail at the same anatomical stations as
// the shape. This avoids storing 54 more maps or interpolating whole heads.
// Called lazily by the viewer. Also exercised without WebGL in the tests.
export function studioBlendRelief(
  [skin, eyes, lips, seed, bridge, cover, age, style, clean, from, to],
  width,
  height,
  fetchLayer,
) {
  const cache = new Map()
  function read(id) {
    if (!cache.has(id)) cache.set(id, fetchLayer(id))
    return cache.get(id)
  }
  const base = read(skin),
    orbital = read(eyes),
    mouth = read(lips),
    profile = read(bridge),
    native = read(style),
    bare = read(clean)
  const field = new Uint8Array(base.length)
  const { PI, sin, abs, min, max, round, exp } = Math
  const reverse = seed % 2 === 0
  const turn = seed % 3 === 0
  const phase = seed * 0.01671
  const bell = (x, w) => exp(-((x / w) ** 2))
  const fade = (x) => {
    const t = min(1, max(0, x))
    return t * t * (3 - 2 * t)
  }
  // Exclude the hairline and facial hair of each source independently.
  // Anchor the masks in face coordinates so the transition follows a
  // receding temple or an upturned jaw through an expression or a turn.
  const count = width * 2,
    columns = new Float32Array(width)
  // Preserve the pinna, neck and nose in their own coordinates.
  // Mirroring is only useful for the frontal chart.
  const rows = height - 196
  for (let i = 0; i < width; i++) columns[i] = (i + 0.5 - width * 0.5) * (35.2 / width)
  for (let j = 0; j < height; j++) {
    const y = 152 + (j + 0.5) * (27.6 / rows)
    const head = j < rows
    const upper = bell(y - 164.633, 2.673),
      lower = bell(y - 157.891, 2.035)
    const displacement = sin(y * 0.814 + phase) * 2.637 + sin(y * 0.379 + 2 * phase) * 2.361
    const strength = sin(((y - 152) * PI) / 27.6)
    const brow = fade((y - 166.2) / 2.1)
    const crown = cover.map(([line, , years]) => {
      const exposed = 1 - fade((y - line + 2.66) / 2.147)
      return exposed * (1 - brow * 0.673 * fade((years - age - 0.098) / 0.424))
    })
    const sill = fade((y - 159.82) / 0.534) * fade((161.4 - y) / 0.578)
    const tip = fade((y - 160.08) / 0.469) * fade((164.167 - y) / 1.997)
    const brush = fade((160.86 - y) / 0.807) * fade((y - 153.04) / 1.741)
    for (let i = 0; i < width; i++) {
      const t = columns[i],
        x = abs(t)
      const slot = count * j + 2 * i
      if (!head && i >= width - 168) {
        field[slot] = profile[slot]
        field[slot + 1] = profile[slot + 1]
        continue
      }
      const eye = head ? upper * bell(x - 3.524, 2.769) : 0
      const lip = head ? lower * bell(x, 3.987) : 0
      const primary = 0.656 - 0.388 * eye - 0.384 * lip
      const secondary = 0.176 + 0.53 * eye - 0.086 * lip
      const variation = 0.168 - 0.142 * eye + 0.47 * lip
      const a = head ? round((reverse ? width - i - 1 : i) + displacement * bell(t, 11.16) * strength) : i
      const b = head
        ? round(j + (3.199 * sin(0.826 * t + phase) + 2.827 * sin(0.537 * t + y * 0.614)) * (1 - eye - lip) * strength)
        : j
      const shifted = count * min(height - 1, max(0, b)) + 2 * min(width - 1, max(0, a))
      const temple = count * j + 2 * (head && turn ? width - i - 1 : i)
      let w0 = primary,
        w1 = secondary,
        w2 = variation
      if (head && (y > 166 || y < 164)) {
        const chin = fade((158.66 + min(4.97, max(0, x - 2.11) * 0.79) - y) / 1.791)
        // x is arc length on a nominal eight-centimetre radius.
        // Even a small upper lip can span a wide arc on a narrow jaw.
        const moustache = brush * fade((9.261 - x) / 2.166)
        const under = max(moustache, chin)
        const free = (n) => crown[n] * (1 - (cover[n][1] === 2 ? under : cover[n][1] === 1 ? moustache : 0))
        w0 *= free(0)
        w1 *= free(1)
        w2 *= free(2)
        // Raise the weight of the remaining skin gently on the way
        // into the patch. Abrupt renormalization produces a hard band.
        const amp = 1 / (0.546 + 0.454 * (w0 + w1 + w2))
        w0 *= amp
        w1 *= amp
        w2 *= amp
      }
      // Fill with the wearer's hairline above and bare skin below. Keep
      // the folds and border of the upper lip at their own stations.
      const fill = head ? max(0, 1 - w0 - w1 - w2) : 0
      // A displaced nostril looks like a second hole on the wing of
      // the nose. Follow the source tip and each ala separately, and
      // sample between columns to keep the local gradient continuous.
      let nasal = 0,
        rim = 0,
        col = 0,
        f = 0
      if ((sill > 0 || tip > 0) && x < 7.5) {
        const side = t < to[0] ? 1 : 2
        const ratio = (t - to[0]) / (to[side] - to[0])
        nasal = tip * fade((1.636 - ratio) / 0.548)
        rim = sill * fade((1.398 - ratio) / 0.472) * fade((ratio - 0.123) / 0.342)
        const location = ((from[0] + ratio * (from[side] - from[0])) * width) / 35.2 + 0.5 * width - 0.5
        col = Math.floor(location)
        f = location - col
      }
      for (let k = 0; k < 2; k++) {
        let variationAtSite =
          fill * ((y < 164 ? bare : native)[slot + k] - 128) * 0.882 +
          w0 * (base[shifted + k] - 128) +
          w1 * (orbital[temple + k] - 128) +
          w2 * (mouth[slot + k] - 128)
        if (nasal > 0) {
          const i = j * count + 2 * col + k
          const sample = profile[i] + (profile[i + 2] - profile[i]) * f
          variationAtSite += (0.873 * (sample - 128) - variationAtSite) * nasal
        }
        // Let the shaped rim cast its own shadow. Keep pore contrast
        // and colour on the sill while rolling off deep borrowed shadows.
        if (!k && rim && variationAtSite < -6) {
          const shade = -variationAtSite - 6
          variationAtSite += rim * (shade - shade / (1 + shade * 0.142))
        }
        field[slot + k] = max(0, min(255, round(128 + (k === 0 ? 1.16 : 1.093) * variationAtSite)))
      }
    }
  }
  return field
}
