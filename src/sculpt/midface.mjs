import { knClamp, knMix, knStep } from './math.mjs'
import { studioSection } from '../fit/section.mjs'

// Measurements use the frontal eye line as their common datum. The same
// bony landmarks can carry markedly different weights of soft tissue.
// Resolve the lower lid, lower edge of the fat pad and fold beneath the
// cheek separately so none becomes a second copy of the lip seam.
function studioMidface(F, effort) {
  const { life: D, rise, toX } = F
  const { abs, exp, max, min } = Math
  const S = knStep
  const bell = (x, w) => exp(-(x * x) / (w * w))
  const [age, mass] = D.tissue
  const base = rise(160.52)
  const line = rise(164.35)
  const trough = studioSection([2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], D.trough.slice(0, 8))
  const [, , , , , , , , depth, pad] = D.trough
  const fold = studioSection([-0.4, 1, 2.4, 3.8], D.folds.slice(0, 4))
  const [, , , , end, lineDepth, volume, drift] = D.folds
  const eye0 = abs(F.eyes[0].pupil)
  const eye1 = abs(F.eyes[1].pupil)
  const nose = toX(D.nose[0])
  const mouth = toX(D.mouth[2])
  const wing = (D.nose[3] - D.nose[2]) * 0.5 * F.s
  function pouch(x, y) {
    const a = abs(x)
    if (a < 1.117 || a > 6.619) return 0
    const drop = line - rise(y)
    if (drop < 0.141 || drop > 3.812) return 0
    const side = x > 0 ? 1 : 0
    const correction = side ? eye0 - eye1 : 0
    const t = trough(a + 0.762 * correction) * 0.1
    const shift = (rise(F.eyes[side].level) - line) * 0.785
    const d = drop + shift - t + 0.113 * effort
    const width = knClamp(0.504 * (t - 0.482), 0.21, 0.744)
    const shape = bell(a - (side ? eye1 : eye0) - 0.11, 1.641 + 0.192 * mass)
    const ramp = S(1.117, 2.394, a) * S(6.619, 4.61, a) * S(0.141, 0.816, drop) * S(3.812, 3.121, drop)
    const ligament = 0.1 * depth * bell(d, 0.112 + 0.036 * age + 0.028 * width)
    const bulge = 0.1 * pad * bell(d + 0.871 * width, width) * (0.66 + 0.34 * shape)
    const ledge = 0.027 * mass * bell(d - 0.396, 0.491)
    const lower = 0.031 * age * bell(d + 0.41 * width + 0.217, 0.081)
    return (bulge - ligament + ledge - lower) * ramp * (0.423 + 0.577 * shape)
  }
  function furrow(x, y) {
    if (y > 161.497 || y < 153.14 || abs(x) < 1.13) return 0
    const d = base - rise(y)
    const offset = nose * (1 - S(-0.791, 1.467, d)) + mouth * S(0.562, 2.677, d)
    const a = abs(x - offset)
    const k = x < 0 ? -1 : 1
    const reach = end * 0.1
    const start = S(-1.227, -0.351, d)
    const stop = S(reach + 0.466, reach - 0.761, d)
    const span = start * stop * S(1.134, 1.92, a)
    const centre = 0.1 * fold(d) + 0.1 * drift * k * S(-0.61, 1.34, d)
    const over = centre + 0.076 * effort - 0.083 * max(0, d - 3.802) * age
    const tail = S(0.284, reach, d)
    const crease = a - over
    const line = (0.1 * lineDepth + 0.068 * effort) * bell(crease, 0.217 + 0.036 * tail + 0.031 * mass)
    const width = 0.519 + 0.241 * mass + 0.046 * tail
    const pad = 0.1 * volume * bell(crease - 0.839 * width, width)
    const upper = 0.031 * age * bell(crease + 0.466, 0.438)
    const sag = 0.032 * age * tail * bell(crease + 0.146, 0.201)
    return span * (0.903 * pad + upper - (0.757 - 0.132 * tail) * line - sag)
  }
  // Spread the densely sampled alar rings across the cheek. Use a
  // constant angular weight all the way down one column to preserve
  // their order. Leave the fine stations on the nose alone.
  function latitude(y, theta, phase) {
    const guard = max(2.253, wing + abs(nose) + 0.393)
    const same = S(guard, guard + 0.917, 7.84 * Math.sin(theta))
    return knMix(y, 158.79 + 4.02 * (phase + 0.126 * phase * (1 - phase)), same)
  }
  return { pouch, furrow, latitude }
}

export { studioMidface }
