import { knClamp, knMix, knStep } from './math.mjs'
import { studioSection } from '../fit/section.mjs'

// The frontal photograph fixes the contact curve and the separate red
// borders. The side view gives the outward turn of the two rolls. Work
// in cm after the head has been fitted, so that a 4 mm upper lip stays
// thin even when the distance from the eyes to the chin changes.
function studioMouth(F, C, effort) {
  const { life: D, rise, raw, toX, s } = F
  const { abs, exp, min, max, pow } = Math
  const g = (d, r) => exp((-d * d) / (r * r))
  const S = knStep,
    L = knMix
  const [l, ly, c, h, r, ry, up, low, peak] = D.mouth
  const [turn, full, hue] = D.labial
  const [setback, arc, tubercle, part] = D.dental
  const x0 = toX(l),
    x1 = toX(r),
    centre = toX(c)
  const origin = rise(157.78)
  const upper = (h - up) * s
  const lower = (low - h) * s
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const profile = [0, 0.125, 0.25, 0.5, 0.75, 1, 1.32, 1.66]
  const line = studioSection(
    indices,
    [ly - h, ...D.seal, ry - h].map((q) => -q * s),
  )
  const heightAtCentre = origin + line(4)
  const edge = [7, 0].map((j) => studioSection(indices, [0, ...D.vermilion.slice(j, j + 7).map((q) => q * 0.1), 0]))
  const curve = [8, 1].map((j) =>
    studioSection(
      profile,
      [D.oralSide[0], ...D.oralSide.slice(j, j + 7)].map((q) => q * 0.1),
    ),
  )
  const cusp = peak * s
  const zBase = C[13]
  const topY = 158.859
  const bottomY = 156.698
  const upperLimit = rise(topY)
  const lowerLimit = rise(bottomY)
  function coordinates(x) {
    const v = (8 * (x - x0)) / (x1 - x0)
    const a = abs(x - centre)
    const k = x > centre ? 1 : -1
    const u = a / (k > 0 ? x1 - centre : centre - x0)
    const pinch = effort * min(1, u) * (0.094 * k - 0.121 * min(u, 1))
    const p = line(v) + pinch + turn * (0.139 * g(a - cusp, 0.281) - 0.116 * g(a, 0.396))
    const crease = origin + p
    return { a, u, v, crease }
  }
  // Invert the same mapping that is used when the points are committed.
  // The interpolant through the inverse knots is close enough for the
  // initial guess. Solve the residual before placing the narrow rolls.
  function at(height) {
    let y = raw(h - (height - origin) / s)
    for (let i = 0; i < 2; i++) {
      const slope = (rise(y + 0.006) - rise(y - 0.006)) / 0.012
      y += (height - rise(y)) / max(0.146, slope)
    }
    return y
  }
  // Concentrate the rows at the meeting of the lips. The upper and
  // lower borders have independent heights even in the same column.
  const rings = [
    studioSection(
      [0, 0.039, 0.108, 0.246, 0.43, 0.632, 0.8, 0.932],
      [0, 0.052, 0.135, 0.289, 0.509, 0.743, 0.942, 1.074],
    ),
    studioSection(
      [0, 0.043, 0.117, 0.265, 0.432, 0.57, 0.734, 0.859, 0.95],
      [0, 0.051, 0.127, 0.262, 0.497, 0.682, 0.861, 0.993, 1.108],
    ),
  ]
  function lip(x, t, level) {
    const { u, v, crease } = coordinates(x)
    if (u > 1.404) return { y: level, z: 0, color: 0, shade: 0 }
    const top = +(t > 0)
    const limit = top ? upperLimit : lowerLimit
    const gap = abs(limit - crease)
    const f = abs(t),
      last = top ? 0.95 : 0.932
    const border = edge[top](v) * (1 - 0.081 * effort)
    const reach = knClamp(border, 0.491 * gap, 0.843 * gap)
    const far = reach * rings[top](last)
    const offset = f <= last ? reach * rings[top](f) : L(far, gap, (f - last) / (1 - last))
    const y = at(crease + (top ? offset : -offset))
    return { y: L(level, y, S(1.404, 0.961, u)), z: 0, color: 0, shade: 0 }
  }
  function tissue(x, y) {
    const { u, v, a, crease } = coordinates(x)
    const d = rise(y) - crease
    const top = +(d >= 0)
    const border = edge[top](v) * (1 - 0.081 * effort)
    const centre = top ? upper : lower
    const height = max(0.047, border)
    const phase = d / height
    const centreFall = S(0.062, 0.701, u)
    const thick = L(centre, max(0.398 * centre, height), 0.689 * centreFall)
    const centred = L(crease, heightAtCentre, S(0.576, 0, u) * S(0.09, 0.549, abs(d)))
    const along = abs(rise(y) - centred) / thick
    return { u, a, top, phase, d, along }
  }
  function form(x, y, base) {
    if (y > 160.391 || y < 154.67 || x < x0 - 0.856 || x > x1 + 0.856) return base
    const { u, a, top, phase, d, along } = tissue(x, y)
    if (u > 1.211) return base
    const dot = g(a, 0.438 + 0.209 * full)
    const peak = g(a - cusp, 0.338 + 0.144 * full)
    const lateral = g(u - 0.419, 0.237)
    // The tubercle and the two lateral lobes have separate highlights.
    // The lower lip has a shallow divide between the two fatty pads.
    const roll = curve[top](along)
    const rollHeight = roll - curve[top](0)
    const height = curve[top](0) + (1 - 0.134 * effort) * rollHeight
    const setbackZ = 0.1 * setback * pow(u, arc)
    const keel = (0.006 + 0.035 * tubercle) * dot * g(along - 0.285, 0.271)
    const arms = (0.049 + 0.059 * full) * lateral * g(along - 0.539, 0.471)
    const bow = (0.045 * peak - 0.063 * dot) * g(phase - 0.984, 0.354)
    const rim = 0.024 * g(abs(phase) - 0.961, 0.179)
    const valley = 0.041 * g(a - 0.539, 0.232) * g(along - 0.486, 0.447)
    const twins = (0.096 + 0.051 * full) * g(u - 0.281, 0.249) - 0.066 * part * g(a, 0.304)
    const swell = top ? keel + arms + bow - valley : twins * g(along - 0.682, 0.429)
    const cut = g(d, 0.051 + 0.017 * full)
    const fissure = S(1.031, 0.734, u) * (0.032 + 0.037 * full) * cut
    const notch = 0.077 * g(u - 0.947, 0.154) * g(d, 0.268)
    const weight = S(1.047, 0.242, u)
    const after = L(curve[0](1.391), curve[1](1.391), S(-0.839, 0.832, d))
    // Near the modiolus the lip sinks into the cheek. Lose volume,
    // then blend back over a wide area, avoiding two ledges at the tips.
    const seam = L(0.267 * after, height, 0.105 + 0.895 * weight) - setbackZ
    const front = zBase + seam + weight * (S(0, 0.121, abs(d)) * (swell + rim) - fissure) - notch
    const side = S(1.206, 0.334, u)
    const span = abs(d) / (top ? max(0.682, upper) : max(0.917, lower))
    const reach = S(2.438, top ? 1.516 : 1.112, span) * S(160.391, 159.738, y) * S(154.67, 155.816, y)
    const mass = reach * side
    return L(base, front, mass)
  }
  function colour(x, y) {
    const { u, d, phase } = tissue(x, y)
    const edge = abs(phase)
    const side = S(1.069, 0.757, u)
    const mask = S(1.182, 0.764, edge)
    const gap = g(d, 0.052 + 0.032 * full)
    const line = 0.382 * gap + 0.074 * g(d - 0.06, 0.161)
    const shade =
      side * (line + 0.021 * g(phase - 0.217, 0.368) + 0.046 * g(phase + 0.983, 0.164)) +
      0.203 * g(u - 0.972, 0.121) * g(d, 0.247)
    const color = side * mask * (0.391 + 0.368 * hue + 0.042 * phase)
    const moisture = side * S(1.418, 0.756, edge) * (0.189 + 0.591 * S(0.214, -0.344, phase))
    return { shade, color, moisture, top: S(-0.178, 0.121, phase) }
  }
  return { lip, form, colour }
}

export { studioMouth }
