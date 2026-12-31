import { studioSection, studioSkullSections } from './section.mjs'

// A chart in the same bind space as the calibrated skin. This function
// also runs in the offline page. It needs only the sitter's measurements.
// A fixed chart keeps mottling in place as the head turns under the lights.
export function studioGrain(width, height, name, D) {
  let seed = 2166136261
  for (const c of name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  const random = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
  const count = width * height
  const relief = new Float32Array(count)
  const pigment = new Float32Array(count)
  const texture = new Uint8Array(count * 2)
  const age = D.tissue[0]
  const wear = 0.95 + 0.62 * age + 0.39 * random()
  const smooth = (t) => t * t * (3 - 2 * t)
  function octave(target, stride, amount) {
    const cols = 2 + Math.floor(width / stride)
    const cells = new Float32Array(cols * (2 + Math.floor(height / stride)))
    for (let k = 0; k < cells.length; k++) cells[k] = (2 * random() - 1) * amount
    const blend = new Float32Array(stride)
    for (let i = 0; i < stride; i++) blend[i] = smooth(i / stride)
    for (let y = 0; y < height; y++) {
      const row = Math.floor(y / stride) * cols
      const v = blend[y % stride]
      for (let x = 0; x < width; x++) {
        const k = row + Math.floor(x / stride)
        const a = cells[k] + v * (cells[k + cols] - cells[k])
        const b = cells[k + 1] + v * (cells[k + cols + 1] - cells[k + 1])
        target[x + width * y] += a + blend[x % stride] * (b - a)
      }
    }
  }
  // The face chart is roughly two samples per millimetre. Keep the
  // high-frequency grain out of the red/green channel to avoid colour noise.
  octave(relief, 2, 6.5)
  octave(relief, 5, 4.1)
  octave(relief, 13, 3.9)
  octave(relief, 30, 2.9)
  octave(pigment, 4, 7.4)
  octave(pigment, 13, 10.5)
  octave(pigment, 31, 6.3)
  const top = height - 196
  // Sparse clusters around the cheeks and temples. Distances along the
  // cylindrical chart are signed arc lengths, so both sides get their own marks.
  const freckles = (120 + 600 * random() ** 2) * wear
  for (let k = 0; k < freckles; k++) {
    const x = Math.round(width / 2 + (random() < 0.5 ? -1 : 1) * (34 + 168 * random()))
    const y = Math.round((0.27 + 0.34 * random()) * top)
    const radius = 0.5 + 2.1 * random() ** 3
    const strength = (6 + 24 * random() ** 2) * (1 + pigment[x + width * y] / 35)
    for (let j = -5; j <= 5; j++)
      for (let i = -5; i <= 5; i++) {
        const falloff = Math.exp(-(i * i + j * j) / (radius * radius))
        const p = x + i + (y + j) * width
        relief[p] -= strength * falloff
        pigment[p] += strength * 0.32 * falloff
      }
  }
  // Shade through the cut strands at the brow, then break up the shadow
  // with short, oblique roots. Each arch uses its own three recorded points.
  const { raw, row, screen, toX } = studioSkullSections(D)
  const blur = (x) => Math.exp(-x * x)
  const arches = D.brows.map(([inner, h, peak, y, outer, end, thick]) => ({
    start: toX(inner),
    span: toX(outer) - toX(inner),
    thick,
    center: studioSection([0, (peak - inner) / (outer - inner), 1], [h, y, end]),
  }))
  const density = 1 - 0.52 * ((D.paint[1] >> 16) / 255)
  for (let j = 0; j < top; j++) {
    const level = 152 + ((j + 0.5) * 27.6) / top
    if (level < 162 || level > 170) continue
    const y = screen(level)
    const radius = row(level).w
    for (let i = 0; i < width; i++) {
      const angle = (((i + 0.5) / width - 0.5) * 35.2) / 8
      if (Math.abs(angle) > 1.29) continue
      const side = +(angle > 0)
      const { start, span, thick, center } = arches[side]
      const x = radius * Math.sin(angle)
      const u = (x - start) / span
      if (u < -0.13 || u > 1.09) continue
      const t = Math.max(0, Math.min(1, u))
      const arc = Math.sin(Math.PI * t ** 0.82)
      const taper = (0.46 + 0.54 * arc ** 0.55) * (1.02 - 0.37 * t)
      const d = (y - center(t)) / (thick * taper)
      const weight = blur((u - t) * 15)
      const hairs = Math.sin(u * 137 + 4.8 * d + 1.5 * Math.sin(u * 21))
      const roots = blur(d * 2.09) * (0.73 + 0.36 * random() + 0.18 * hairs)
      const slot = i + width * j
      relief[slot] -= density * weight * (64 * roots + 13 * blur(d))
      pigment[slot] -= weight * roots * 9
    }
  }
  // Furrow stations are in the front chart, from left to right.
  // Darken the groove and give its lower lip a softer ridge.
  for (const [depth, ...row] of D.furrows ?? []) {
    for (let i = -72; i <= 72; i++) {
      const u = (i + 72) / 36
      const k = Math.min(3, Math.floor(u))
      const val = row[k] + (row[k + 1] - row[k]) * smooth(u - k)
      const level = raw(val)
      const x = width / 2 + i
      const y = Math.round(((level - 152) * top) / 27.6)
      const slot = x + width * y
      const strength = depth * (1 - (i / 72) ** 4) * (28 + 8 * random())
      relief[slot] -= strength
      relief[slot + width] -= 0.43 * strength
      relief[slot - width] += 0.42 * strength
    }
  }
  // Compress the rare deep marks under the brows without clipping the
  // gradient used for normals. Keep the lighter pores linear.
  const byte = (n) => {
    const delta = Math.abs(n) - 80
    return Math.round(128 + (delta < 0 ? n : Math.sign(n) * (80 + (46 * delta) / (46 + delta))))
  }
  for (let i = 0; i < count; i++) {
    const grain = (random() + random() - 1) * 14.1
    const pit = random() < 0.046 ? -17 * random() : 0
    texture[i * 2] = byte((relief[i] + grain + pit) * wear)
    // The bottom middle tile stores a second, lateral throat relief.
    const neck = i >= top * width && i % width >= 196 && i % width < width - 168
    texture[i * 2 + 1] = byte(neck ? pigment[i] * 0.43 + grain * 0.71 : pigment[i])
  }
  return texture
}
