import { studioSection, studioSkullSections } from './section.mjs'
import { studioBlendRelief } from './blend.mjs'
import { studioComplexion } from './complexion.mjs'

// Resolve a point on the recipient into the same part of the donor's face.
// x and v are front-plate coordinates. The photos and both skulls can differ
// in scale, eye spacing, lip thickness and local slope.
export function studioFeatureMap(target, eyes, lips, rows, width) {
  const { min, max, abs, asin } = Math
  const fade = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const knots = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const aperture = (d, k) => {
    const [start, y0, , center, end, y1] = d.eyes[k]
    const edge = (i) => studioSection(knots, [y0, ...d.lids[k].slice(i, i + 7).map((h) => h + center), y1])
    const [a, inner, peak, high, b, outer] = d.brows[k]
    const arch = studioSection([0, (peak - a) / (b - a), 1], [inner, high, outer])
    return { start, span: end - start, top: edge(0), bottom: edge(7), brow: (p) => arch((p - a) / (b - a)) }
  }
  const mouth = (d) => {
    const [start, a, , mid, end, b] = d.mouth
    const edge = (i) => studioSection(knots, [0, ...d.vermilion.slice(i, i + 7).map((mm) => 0.1 * mm), 0])
    return {
      start,
      span: end - start,
      seam: studioSection(knots, [a, ...d.seal.map((dy) => mid + dy), b]),
      up: edge(0),
      down: edge(7),
    }
  }
  // Invert the actual sampled rows. Interpolating the landmarks in the
  // other direction is only an approximation of the inverse cubic curve.
  function chart(d) {
    const { screen, row, toX } = studioSkullSections(d)
    const height = [],
      radius = []
    for (let j = 0; j < rows; j++) {
      const level = 152 + (27.6 * (j + 0.5)) / rows
      height.push(screen(level))
      radius.push(row(level).w)
    }
    return (px, v, w) => {
      let lo = 0,
        hi = rows - 1
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1
        if (height[m] >= v) lo = m
        else hi = m
      }
      const q = min(1, max(0, (v - height[lo]) / (height[hi] - height[lo])))
      const r = radius[lo] + q * (radius[hi] - radius[lo])
      const sine = toX(px) / r
      if (abs(sine) >= 1) return null
      return { i: (0.5 + (asin(sine) * 8) / 35.2) * width - 0.5, j: lo + q, weight: w * fade(0.995, 0.916, abs(sine)) }
    }
  }
  const dst = [0, 1].map((k) => aperture(target, k)),
    src = [0, 1].map((k) => aperture(eyes, k))
  const toEye = chart(eyes),
    toLip = chart(lips)
  const scale = target.frame[5]
  const a = mouth(target),
    b = mouth(lips)
  const eye = (px, v) => {
    const side = +(px > target.frame[0])
    const t = dst[side],
      s = src[side]
    const u = (px - t.start) / t.span
    if (u < -0.37 || u > 1.55) return null
    const x = s.start + u * s.span
    const upper = t.top(8 * u),
      lower = t.bottom(8 * u)
    const above = (upper - v) * scale,
      below = (v - lower) * scale
    const brow = t.brow(px)
    const weight =
      fade(-0.37, -0.035, u) * fade(1.55, 1.028, u) * fade(1.41, 0.32, (brow - v) * scale) * fade(2.41, 0.73, below)
    if (!weight) return null
    const hi = s.top(8 * u),
      low = s.bottom(8 * u)
    let y
    if (above > 0) {
      const rise = max(0.08, (upper - brow) * scale)
      y = hi - min(1, above / rise) * (hi - s.brow(x)) - max(0, above - rise) / eyes.frame[5]
    } else if (below >= 0) y = low + below / eyes.frame[5]
    else y = hi + ((low - hi) * (v - upper)) / max(0.001, lower - upper)
    return toEye(x, y, weight)
  }
  const lip = (px, v) => {
    const t = (px - a.start) / a.span
    if (t < -0.24 || t > 1.24) return null
    const u = 8 * t
    const delta = (v - a.seam(u)) * scale
    const edge = delta > 0 ? 'down' : 'up'
    const reach = max(0.07, a[edge](u))
    const outside = abs(delta) - reach
    const weight = fade(-0.24, 0.034, t) * fade(1.24, 0.966, t) * fade(0.82, 0.07, outside)
    if (!weight) return null
    const dist = min(1, abs(delta) / reach) * max(0.07, b[edge](u)) + max(0, outside)
    return toLip(b.start + t * b.span, b.seam(u) + (Math.sign(delta) * dist) / lips.frame[5], weight)
  }
  return { eye, lip }
}

// Keep the skin's broad variation and the dedicated nose, neck and ear
// charts. Register the short, high-contrast features *before* gradients.
export function studioCastFinish(width, height, D, heads, fetchLayer, grain) {
  const rows = height - 196
  const [, eyeId, mouthId, , , cover, age, , bare] = D.source
  const lipId = cover[2][1] ? bare : mouthId
  const cache = new Map()
  const read = (id) => {
    if (!cache.has(id)) cache.set(id, fetchLayer(id))
    return cache.get(id)
  }
  const out = studioBlendRelief(D.source, width, height, read)
  const detail = studioComplexion(width, height, D, grain)
  const { row, screen } = studioSkullSections(D)
  const { eye, lip } = studioFeatureMap(D, heads[eyeId], heads[lipId], rows, width)
  const orbital = read(eyeId),
    mouth = read(lipId)
  const { max, min, abs, round, sin } = Math
  const fade = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const columns = Array.from({ length: width }, (_, i) => {
    const arc = ((i + 0.5) / width - 0.5) * 35.2
    const temple = fade(4.15, 10.34, abs(arc))
    const sideburn = fade(7.04, 10.34, abs(arc))
    // A borrowed lock of hair makes a dark stripe even on a shaved head.
    // Retain the recipient's own grain above the hairline and over the ears.
    return {
      lateral: sin(arc / 8),
      front: fade(11.54, 9.04, abs(arc)),
      low: 170.32 - 6.51 * temple - 6.9 * sideburn,
      high: 174.1 - 7.38 * temple - 6.7 * sideburn,
    }
  })
  const sample = (field, point, c) => {
    const i = Math.floor(point.i),
      j = min(rows - 2, Math.floor(point.j))
    const base = 2 * (j * width + i) + c
    const dx = point.i - i,
      dy = point.j - j
    const across = (k) => field[k] + dx * (field[k + 2] - field[k])
    const a = across(base)
    return a + dy * (across(base + width * 2) - a)
  }
  const soften = max(0, heads[eyeId].tissue[0] - age)
  const [tip, , left, right] = D.nose
  for (let j = 0; j < rows; j++) {
    const level = 152 + ((j + 0.5) * 27.6) / rows
    const v = screen(level),
      r = row(level).w
    const upper = level > 161.68
    const strength = upper ? 0.86 * fade(161.68, 162.27, level) : 0.88 * fade(161.68, 160.96, level)
    // The base and tip sit at stations 160.52 and 161.39 on every head.
    // A second rim from the front study can show up below the sculpted
    // nostril. Taper both channels under each wing into local pore noise.
    const sill = 0.77 * fade(159.84, 160.39, level) * fade(161.72, 160.93, level)
    for (let i = 0; i < width; i++) {
      const { lateral, front, low, high } = columns[i]
      const scalp = fade(low, high, level)
      if (!front && !scalp) continue
      const px = D.frame[0] + (r * lateral) / D.frame[5]
      const match = front && (upper ? eye(px, v) : lip(px, v))
      const w = match ? match.weight * strength * front : 0
      const span = (2 * abs(px - tip)) / (right - left)
      const wing = sill && front ? sill * fade(1.25, 0.92, span) * fade(0.07, 0.36, span) : 0
      const slot = 2 * (j * width + i)
      for (let c = 0; c < 2; c++) {
        const k = slot + c
        let value = out[k] - 128
        if (w) {
          const v = sample(upper ? orbital : mouth, match, c) - 128
          value += (v * (upper ? 1.046 - 0.21 * soften : 0.992) - value) * w
        }
        value += (detail[k] - 128) * (0.116 * front + w * 0.128) - 0.044 * front * value
        value += wing * (0.5 * (grain[k] - 128) - value)
        value += scalp * (grain[k] - 128 - value)
        out[k] = max(0, min(255, round(128 + value)))
      }
    }
  }
  return out
}
