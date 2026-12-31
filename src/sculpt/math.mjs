import { Color } from 'three'
const knLin = /* @__PURE__ */ new Map()
function knCol(hex) {
  let c = knLin.get(hex)
  if (!c) {
    const q = new Color(hex)
    knLin.set(hex, (c = [q.r, q.g, q.b]))
  }
  return c
}
const knClamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  knMix = (a, b, t) => a + (b - a) * t,
  knStep = (a, b, x) => {
    x = knClamp((x - a) / (b - a))
    return x * x * (3 - 2 * x)
  }
function knRand(seed) {
  let s = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0
  return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296)
}
const knTau = Math.PI * 2
function studioPath(n, fn) {
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n))
}
export { knCol, knClamp, knMix, knStep, knRand, knTau, studioPath }
