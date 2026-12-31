// Repeating microstructure for linen, wool, leather, skin, hair and mottling.
// These six tiles are generated from scratch. No images are read.
import { DataArrayTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { fibres } from '../fit/growth.mjs'
export const hues = {
  rifle: 2969495,
  huscarl: 10497060,
  swordsman: 2065538,
  legionary: 13803550,
  leader: 2969495,
  radio: 2969495,
  marksman: 2969495,
  gunner: 2969495,
  rocket: 2969495,
  longbow: 2969495,
  ironmonk: 6832268,
  falconer: 3900472,
  halberdier: 13920538,
  handgunner: 11225211,
  berserker: 10497060,
  samurai: 2065538,
  pathfinder: 2065538,
  champion: 2969495,
  archer: 3900472,
  villager: 13920538,
}
function knNoise(seed) {
  // Tileable value noise: n(x, y, period) with x and y in 0..1.
  const T = new Float32Array(4096)
  let s = seed >>> 0
  for (let i = 0; i < 4096; i++)
    ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0), (T[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296))
  const at = (x, y, p, q) => T[((((x % p) + p) % p) + (((y % q) + q) % q) * 61 + p * 7) & 4095]
  return (x, y, p, q = p) => {
    ;((x *= p), (y *= q))
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j,
      u = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b)
    return (
      (at(i, j, p, q) * (1 - u) + at(i + 1, j, p, q) * u) * (1 - v) +
      (at(i, j + 1, p, q) * (1 - u) + at(i + 1, j + 1, p, q) * u) * v
    )
  }
}
function knWeaves() {
  const S = 256,
    L = 6,
    data = new Uint8Array(S * S * 4 * L),
    n = knNoise(77),
    H = new Float32Array(S * S),
    B = new Float32Array(S * S),
    A = new Float32Array(S * S),
    PI = Math.PI
  const fract = (x) => x - Math.floor(x),
    clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    step = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x))
  const fbm = (x, y, p, q = p) => n(x, y, p, q) * 0.55 + n(x, y, p * 2, q * 2) * 0.28 + n(x, y, p * 4, q * 4) * 0.17
  // Each maker returns height, shade and mask at x, y in 0..1. bump is the steepness of the height.
  const make = [
    // 0 linen: a fine plain weave whose threads are never the same, thick here, thin there, and washed soft
    [
      1.5,
      (x, y) => {
        const w = (n(x, y, 7) - 0.5) * 0.05,
          u = (x + w) * 46,
          v = (y - w) * 46,
          over = (Math.floor(u) + Math.floor(v)) & 1,
          a = Math.sin(fract(u) * PI),
          b = Math.sin(fract(v) * PI),
          slub = n(x, y, 5, 92) * 0.5 + n(x, y, 92, 5) * 0.5,
          soft = step(0.3, 0.75, fbm(x + 0.6, y + 0.2, 6))
        return [
          (over ? a * 0.6 + b * 0.4 : b * 0.6 + a * 0.4) * (0.25 + 0.5 * soft) + slub * 0.55,
          0.8 + 0.07 * (a * b - 0.4) * soft + 0.2 * (slub - 0.5) + 0.1 * (fbm(x, y, 6) - 0.5),
          fbm(x, y, 5),
        ]
      },
    ],
    // 1 wool: a twill nearly lost under a felted nap
    [
      1.6,
      (x, y) => {
        const d = fract(x * 40 + y * 40 + (n(x, y, 9) - 0.5) * 0.9),
          f = fbm(x, y, 46),
          t = Math.sin(d * PI),
          nap = step(0.35, 0.72, fbm(x + 0.3, y, 7))
        return [
          t * 0.22 * nap + f * 0.9,
          0.79 + 0.04 * t * nap + 0.26 * (fbm(x, y, 7) - 0.5) + 0.12 * (f - 0.5),
          fbm(x, y, 6),
        ]
      },
    ],
    // 2 leather: grain cells and creases
    [
      2.6,
      (x, y) => {
        const c = Math.abs(n(x, y, 34) - 0.5) * 2,
          k = Math.abs(fbm(x, y, 6, 5) - 0.5) * 2,
          w = step(0, 0.16, k)
        return [
          step(0, 0.5, c) * 0.5 + w * 0.5,
          0.66 + 0.16 * w + 0.12 * step(0, 0.6, c) + 0.26 * (fbm(x, y, 4) - 0.45),
          fbm(x, y, 9),
        ]
      },
    ],
    // 3 skin
    [
      0.7,
      (x, y) => {
        const p = n(x, y, 70),
          m = fbm(x, y, 6)
        return [p, 0.9 + 0.12 * (m - 0.5) + 0.05 * (p - 0.5), m]
      },
    ],
    // 4 hair locks along y
    [
      3.2,
      (x, y) => {
        const w = n(x, y, 7, 4) * 0.16,
          a = n(x + w, y, 46, 4),
          b = n(x + w * 0.6, y, 90, 7),
          lock = n(x + w, y, 11, 3)
        return [a * 0.6 + b * 0.25 + lock * 0.6, 0.42 + 0.42 * a + 0.12 * b + 0.3 * (lock - 0.3), n(x, y, 8, 5)]
      },
    ],
    // 5 low-frequency pigmentation
    [0, (x, y) => [0, fbm(x, y, 5), fbm(x + 0.37, y + 0.21, 11)]],
  ]
  for (let l = 0; l < L; l++) {
    const [bump, f] = make[l],
      o = l * S * S * 4
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        const r = f(x / S, y / S)
        ;((H[i] = r[0]), (B[i] = r[1]), (A[i] = r[2]))
      }
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        const dx = (H[y * S + ((x + 1) & 255)] - H[y * S + ((x - 1) & 255)]) * bump * 1.6,
          dy = (H[((y + 1) & 255) * S + x] - H[((y - 1) & 255) * S + x]) * bump * 1.6,
          k = 1 / Math.sqrt(1 + dx * dx + dy * dy),
          p = o + i * 4
        ;((data[p] = 127.5 - dx * k * 127.5),
          (data[p + 1] = 127.5 - dy * k * 127.5),
          (data[p + 2] = clamp(B[i]) * 255),
          (data[p + 3] = clamp(A[i]) * 255))
      }
  }
  return data
}
let common
export function acquireTiles() {
  if (!common) {
    const tile = (bytes, width, depth) => {
      const t = new DataArrayTexture(bytes, width, width, depth)
      t.wrapS = t.wrapT = RepeatWrapping
      t.magFilter = LinearFilter
      t.minFilter = LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.anisotropy = 4
      t.needsUpdate = true
      return t
    }
    common = { samples: tile(knWeaves(), 256, 6), strands: tile(fibres(), 512, 1), count: 0 }
  }
  common.count++
  const shared = common
  let held = true
  return {
    samples: shared.samples,
    strands: shared.strands,
    release() {
      if (!held) return
      held = false
      if (--shared.count === 0) {
        shared.samples.dispose()
        shared.strands.dispose()
        common = null
      }
    },
  }
}
