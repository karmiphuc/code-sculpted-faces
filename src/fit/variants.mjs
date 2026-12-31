// Each part is brought across in physical units before it is registered
// in the haircut's chart. Keep the small asymmetries on either side of the
// midline. Global scale alone cannot make two people recognisably different.
import { studioSection, studioSkullSections } from './section.mjs'
import { readings } from './readings.mjs'

const mix = (a, b, t) => a + (b - a) * t
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const decimals = (x) => Math.round(x * 1e4) / 1e4
const unit = (d) => d.frame[5]
const side = (d) => (unit(d) * (d.frame[4] - d.frame[3])) / (d.side[5] - d.side[1])
const height = (d) => (d.frame[4] - d.frame[3]) * unit(d)
const xCm = (d, x) => (x - d.frame[0]) * unit(d)
const zCm = (d, x) => (x - d.side[0]) * side(d)
const color = (a, b, t) => {
  let rgb = 0
  for (const shift of [16, 8, 0]) {
    const component = (v) => (v >>> shift) & 255
    rgb |= Math.round(clamp(mix(component(a), component(b), t), 0, 255)) << shift
  }
  return rgb
}
function generator(seed) {
  let z = seed
  return (span) => {
    z = (Math.imul(z, 1664525) + 1013904223) >>> 0
    return span * (z / 2147483648 - 1)
  }
}

export function design(row, seed, neckFit) {
  const [style, shape, eyes, nose, mouth, tone, age, bias, hue] = row
  const [base, jaw, orbital, bridge, lips, dermis] = row.slice(0, 6).map((key) => readings[key])
  const d = structuredClone(base),
    jitter = generator(seed)
  const [cx, vertex, , eye, oldChin, s] = base.frame
  const [cornea, sideEye] = base.side
  const sz = side(base)
  const Y = (cm) => eye + cm / s
  const Z = (cm) => cornea + cm / sz
  const X = (cm) => cx + cm / s
  const size = 1 + bias * 0.01
  const initialHeight = clamp(0.625 * height(jaw) + 0.375 * height(base) + jitter(0.61), 11.38, 13.96)
  const cap = clamp(1 + jitter(0.056), 0.954, 1.05)
  d.frame[1] = eye + (vertex - eye) * cap
  const lowWidth = jitter(0.066)
  const temples = jitter(0.029)
  const widthControl = studioSection([0, 3, 6, 10, 14], [lowWidth * 0.64, lowWidth, 0, temples, 0])
  d.outline = jaw.outline.map((v, i) => {
    const proportion = i < 8 ? 0.817 : i < 11 ? 0.681 : 0.358
    const width = mix(base.outline[i], (v * unit(jaw)) / s, proportion)
    return width * (size + widthControl(i))
  })
  // Position both eyes from their own local opening. Recessing or widening
  // the sockets leaves the tear ducts and each of the traced eyelids joined.
  const scaleEye = 1 + jitter(0.07),
    open = 1 + jitter(0.146),
    shift = jitter(0.241)
  // Re-register the lateral canthi against this jaw. Both the distance
  // between pupils and the skin left on the temple constrain the opening.
  const [a, b] = orbital.eyes
  const ipd = (b[2] - a[2]) * unit(orbital)
  const halfWidth = d.outline[7] * s
  const reach = Math.max(-xCm(orbital, a[4]), xCm(orbital, b[4]))
  const minIPD = Math.max(5.76, halfWidth * 0.748)
  const maxIPD = Math.min(7.79, halfWidth * 1.021)
  const inside = (b[0] - a[0]) * unit(orbital)
  const span = Math.min(
    scaleEye,
    (halfWidth - 1.412 - 0.5 * minIPD) / (reach - ipd / 2),
    (halfWidth - 1.412 - 1.31) / (reach - inside / 2),
  )
  const gap = clamp(
    shift,
    Math.max((minIPD - ipd * span) * 0.5, 1.31 - inside * span * 0.5),
    Math.min((maxIPD - ipd * span) * 0.5, halfWidth - 1.412 - reach * span, 2.131 - inside * span * 0.5),
  )
  const front = (d, i, x) => X(xCm(d, x) * span + (i ? gap : -gap))
  const yEye = (y) => Y((y - orbital.frame[3]) * unit(orbital) * open)
  d.eyes = orbital.eyes.map((e, i) => e.map((q, j) => ([0, 2, 4].includes(j) ? front(orbital, i, q) : yEye(q))))
  d.lids = orbital.lids.map((list) => list.map((v) => (v * open * unit(orbital)) / s))
  const browHeight = jitter(0.262)
  d.brows = orbital.brows.map((v, i) =>
    v.map((q, j) =>
      j === 6
        ? ((q * unit(orbital)) / s) * (1 + jitter(0.18))
        : j % 2 === 0
          ? front(orbital, i, q)
          : Y((q - orbital.frame[3]) * unit(orbital) + browHeight),
    ),
  )
  // Vary the peak, angle and imbalance of the arches together. Preserve
  // clearance for the inner brow when the sitter braces.
  const arch = generator(seed ^ 0x71a5)
  const angle = arch(0.207),
    archHeight = arch(0.178),
    held = arch(0.084)
  for (const [side, brow] of d.brows.entries()) {
    const lid = d.eyes[side]
    const skew = side ? held : -held
    brow[1] = Math.min(lid[1] - 1.28 / s, brow[1] + (angle + skew * 0.67) / s)
    brow[3] = Math.min(lid[6] - 0.824 / s, brow[3] + (archHeight + skew) / s)
    brow[5] = Math.min(lid[5] - 0.756 / s, brow[5] - (angle - skew) / s)
  }
  d.eyefold = orbital.eyefold.map((q, i) => q * (i === 3 ? 1 : open))
  d.ridge = orbital.ridge.map((v, i) => mix(v, jaw.ridge[i], 0.248 + 0.079 * i))
  d.ocular = orbital.ocular.slice()
  d.ocular[0] *= span
  d.ocular[3] *= 1.08 - 0.201 * age
  d.orbit = orbital.orbit.slice()
  d.orbit[2] = clamp(d.orbit[2] + jitter(0.192), 0.023, 1.279)
  d.orbit[3] = clamp(0.391 * age + 0.609 * d.orbit[3], 0.051, 1.21)
  d.orbit[4] = clamp(d.orbit[4] + jitter(0.17), 0.43, 1.25)
  // The diameter of the iris changes much less than the corner span.
  // Keep the pupil under the upper lid and ease the lower lid towards
  // the limbus if a wide aperture would leave the wearer looking up.
  const diameter = clamp(orbital.iris * unit(orbital) * (1 + jitter(0.033)) * clamp(span, 0.974, 1.023), 1.163, 1.403)
  d.iris = diameter / s
  d.gaze = orbital.gaze.map((v, i) => (v * unit(orbital) * (i % 2 ? 0.648 * open : span)) / s)
  for (const [i, edge] of d.eyes.entries()) {
    const mid = edge[3],
      dy = d.gaze[2 * i + 1]
    const top = Math.min(1, (0.446 * d.iris - dy) / (mid - edge[6]))
    const low = Math.min(1, (0.499 * d.iris + dy + 0.043 / s) / (edge[7] - mid))
    edge[6] = mix(mid, edge[6], top)
    edge[7] = mix(mid, edge[7], low)
    d.lids[i] = d.lids[i].map((v, j) => v * (j < 7 ? top : low))
  }
  d.limbus = color(orbital.limbus, dermis.limbus, 0.238)
  d.light = orbital.light.map((q, i) => mix(q, dermis.light[i], i === 0 ? 0.384 : 0.171))
  // Keep the span of the upper jaw and dental arch consistent with the
  // septum. The lip seam can turn or slope independently on the two sides.
  const ns = unit(bridge),
    ls = unit(lips)
  const broad = 1 + jitter(0.112)
  const skew = jitter(0.16)
  const bridgeHeight = clamp((bridge.nose[4] - bridge.frame[3]) * ns + jitter(0.279), 3.578, 5.806)
  // A short nose on a long skull used to leave the lower lip too far
  // above the chin. Keep the donor's philtrum. Split any excess between
  // the midface and lower jaw, easing towards the range in the studies.
  const setback = (lips.mouth[3] - lips.nose[4]) * ls
  const philtrum = clamp(setback + jitter(0.257), 1.934, Math.min(initialHeight - bridgeHeight - 3.611, 3.56))
  const lowerFace = initialHeight - bridgeHeight - philtrum
  const trim = 0.814 * (lowerFace - clamp(lowerFace, 4.57, 5.948))
  const h = initialHeight - 0.771 * trim
  const septum = bridgeHeight + 0.229 * trim
  const chin = Y(h)
  d.frame[4] = chin
  d.side[5] = sideEye + h / sz
  const tip = septum - (bridge.nose[4] - bridge.nose[1]) * ns
  d.nose = bridge.nose.map((q, i) =>
    i === 1 ? Y(tip) : i === 4 ? Y(septum) : i > 4 ? (q * ns * broad) / s : X(xCm(bridge, q) * broad + skew),
  )
  d.nasal = bridge.nasal.slice()
  d.nasal[0] *= broad
  d.nasal[1] *= ns / s
  d.nasal[2] *= broad
  d.alar = bridge.alar.slice()
  d.nares = bridge.nares.map((line) => line.map((v, i) => ((v * ns) / s) * (i === 6 || i % 2 ? 1 : broad)))
  d.side[2] = sideEye + tip / sz
  d.side[3] = sideEye + septum / sz
  const line = septum + philtrum
  const width = 1 + jitter(0.095)
  const drift = jitter(0.082),
    flesh = 1 + jitter(0.122)
  const level = (q) => Y(line + (q - lips.mouth[3]) * ls * flesh)
  d.mouth = lips.mouth.map((q, i) =>
    i === 8 ? (q * ls * width) / s : [0, 2, 4].includes(i) ? X(xCm(lips, q) * width + drift) : level(q),
  )
  d.seal = lips.seal.map((v) => (v * ls * flesh) / s)
  d.vermilion = lips.vermilion.map((v) => flesh * v)
  d.oralSide = lips.oralSide.map((v) => v * (0.775 + 0.225 * flesh))
  d.dental = lips.dental.slice()
  d.dental[0] *= width
  d.labial = lips.labial.slice()
  d.labial[1] = clamp(flesh * d.labial[1], 0.15, 1.091)
  d.side[4] = sideEye + line / sz
  const delta = jitter(0.239)
  const variation = jitter(0.31)
  const chinShift = jitter(0.31)
  // Transfer each profile relative to the dental arch of its own wearer.
  // An absolute splice can leave a buried nose or a fold in front of the
  // lower lip when the original chins differ by several centimetres.
  const Zat = (ref, i) => zCm(ref, ref.contour[i])
  const dental = Zat(lips, 13) * 0.54 + Zat(jaw, 13) * 0.21 + Zat(bridge, 13) * 0.25 + delta * 0.71
  const anchor = dental + mix(Zat(lips, 11) - Zat(lips, 13), Zat(bridge, 11) - Zat(bridge, 13), 0.55)
  const lower = clamp(Zat(jaw, 15) - Zat(jaw, 13) + 0.38 * chinShift, -0.851, 0.012)
  const adjust = dental + lower - Zat(jaw, 15)
  const project = anchor - Zat(bridge, 11)
  const reachNose = Zat(bridge, 8) + project - Zat(lips, 11) + Zat(lips, 13) - dental
  const projection = clamp(variation, 0.871 - reachNose, 2.759 - reachNose)
  d.contour = base.contour.map((v, i) => {
    if (i <= 3) return Z(mix(Zat(base, i), Zat(jaw, i), 0.24))
    if (i === 4) return Z(mix(Zat(orbital, i), Zat(base, i), 0.233))
    if (i <= 10) {
      const j = i - 5
      return Z(
        Zat(bridge, i) + project * [0.14, 0.49, 0.91, 1, 1, 0.871][j] + projection * [0, 0.39, 0.87, 1, 0.89, 0.25][j],
      )
    }
    if (i <= 14)
      return Z(
        dental + (i === 11 ? mix(Zat(lips, 11) - Zat(lips, 13), anchor - dental, 0.52) : Zat(lips, i) - Zat(lips, 13)),
      )
    return Z(Zat(jaw, i) + adjust + (i > 15 ? 0.461 * chinShift : 0))
  })
  // Above eye level blend into the new brow. Below, stretch the
  // bridge along the new nasal length and feed it into the projected tip.
  const zProfile = studioSection(
    bridge.radix.map((_, j) => 0.2 * j - 3.2),
    bridge.radix,
  )
  const length = (bridge.nose[1] - bridge.frame[3]) * ns
  const riseAtRoot = 10 * (Zat(d, 5) - Zat(bridge, 5))
  const tipSlide = 10 * (Zat(d, 8) - Zat(bridge, 8))
  d.radix = bridge.radix.map((v, i) => {
    const down = 0.2 * i - 3.2
    if (down < 0) {
      const t = clamp(-down / 1.972, 0, 1)
      const brow = mix(orbital.radix[i], base.radix[i], 0.233)
      return mix(v + riseAtRoot, brow, t * t * (3 - 2 * t))
    }
    const s = clamp(down / tip, 0, 1)
    return zProfile((down * length) / tip) + mix(riseAtRoot, tipSlide, s)
  })
  for (const i of [0, 2, 4, 6]) d.alar[i] += projection * 0.168
  // The donor's section is measured back from the tip. As the nose
  // changes projection, leave the root and dental arch with this skull.
  d.dorsum = bridge.dorsum.map(
    (mm, i) => mm + 10 * projection * (i < 9 ? (0.203 * (9 - i)) / 9 : 0.75 * clamp((i - 12) / 6, 0, 1)),
  )
  const root = zCm(d, d.contour[16]) - zCm(base, base.contour[16])
  d.underjaw = base.underjaw.map((v, i) =>
    i === 8 ? mix(v, jaw.underjaw[8], 0.528) : v + root * [0.871, 0.661, 0.454, 0.197, 0.081, 0, 0, 0][i],
  )
  d.vault = base.vault.map((v, i) => Z(mix(zCm(base, v), zCm(jaw, jaw.vault[i]), 0.281)))
  // The external ear is measured in the profile's coordinate frame.
  const hz = (v) => Z(zCm(jaw, v))
  const hy = (v) => sideEye + ((v - jaw.side[1]) * side(jaw)) / sz
  const scale = side(jaw) / sz
  d.shell = jaw.shell.map((v, i) => (i === 11 ? v * scale : i % 2 ? hy(v) : hz(v)))
  d.ear = jaw.ear.map((v, i) => (i < 2 ? Y((v - jaw.frame[3]) * unit(jaw)) : i === 2 ? hz(v) : i === 3 ? v * scale : v))
  d.splay = jaw.splay.map((v) => v + jitter(0.109))
  d.pinna = jaw.pinna.map((v) => v * (1 + jitter(0.136)))
  // Preserve the stand-off from this person's temples when the width
  // of the donor jaw changes. The two ears need not flare equally.
  const temple = ((d.outline[7] + d.outline[8]) * s - (jaw.outline[7] + jaw.outline[8]) * unit(jaw)) * 5
  d.earEdge = jaw.earEdge.map((edge, j) => {
    const mount = d.splay[3 * j + 1] - jaw.splay[3 * j + 1]
    return edge.map((v) => (v === null ? null : v + temple + 10 * mount))
  })
  d.cartilage = jaw.cartilage.slice()
  d.throat[0] = mix(base.throat[0], (jaw.throat[0] * unit(jaw)) / s, 0.68) * size
  d.throat[3] = mix(base.throat[3], jaw.throat[3], 0.726)
  d.throat[1] = base.throat[1].map((v, i) =>
    Z(mix(zCm(base, v), zCm(jaw, jaw.throat[1][i]), 0.089 + 0.284 * Math.min(1, i / 5))),
  )
  const mass = clamp(mix(jaw.tissue[1], orbital.tissue[1], 0.302) + jitter(0.23), 0.137, 1.094)
  const hollow = clamp(mix(jaw.tissue[2], lips.tissue[2], 0.177) + jitter(0.183), 0.04, 0.987)
  d.tissue = [
    age,
    mass,
    hollow,
    clamp(orbital.tissue[3] + jitter(0.179), 0.061, 0.996),
    clamp(jaw.tissue[4] + jitter(0.246), 0.046, 0.997),
    clamp(jaw.tissue[5] + jitter(0.31), 1.44, 2.79),
    clamp(jaw.tissue[6] + jitter(0.11), 2.034, 2.681),
    bridge.tissue[7] + jitter(0.136),
  ]
  // Keep the under-eye pad with the orbit and the folds with the jaw.
  // Fade the strength of deep creases on younger combinations.
  const season = (source) => clamp(1 + 0.928 * (age - source.tissue[0]), 0.239, 1.523)
  d.trough = orbital.trough.map((v, i) => (i < 8 ? mix(v, jaw.trough[i], 0.186) : v * season(orbital)))
  d.folds = jaw.folds.map((v, i) =>
    i < 4 ? size * mix(v, lips.folds[i], 0.373) : i === 5 || i === 6 ? v * season(jaw) : v,
  )
  // Register the weathering pattern between brow and vertex, preserving
  // the relative spacing of the folds as they cross a different skull.
  const aged = [dermis, orbital, jaw, base].find((d) => d.furrows)
  if (aged && age > 0.393) {
    const frac = (eye - d.frame[1]) / (aged.frame[3] - aged.frame[1])
    const multiplier = clamp(age / aged.tissue[0], 0.371, 1.37)
    d.furrows = aged.furrows.map(([strength, ...points]) => [
      strength * multiplier,
      ...points.map((y) => eye + (y - aged.frame[3]) * frac),
    ])
  } else delete d.furrows
  d.glaze = dermis.glaze.map((swatch, i) => swatch.map((v, j) => mix(v, base.glaze[i][j], 0.241)))
  // Stubble follows the haircut. Keep grey beard shadow and moustache
  // tints away from clean upper lips and smooth chins.
  if (!d.moustache && !d.crop && !d.beardShape) {
    for (const i of [5, 6, 7, 14, 16]) {
      d.glaze[i] = d.glaze[i].map((v, j) =>
        mix(v, base.glaze[i][j], dermis.moustache || dermis.crop || dermis.beardShape ? 0.794 : 0.294),
      )
    }
  }
  d.paint = [
    color(dermis.paint[0], base.paint[0], 0.174),
    hue,
    orbital.paint[2],
    clamp(base.paint[3] + jitter(0.11), 0, 1),
    clamp(dermis.paint[4] + jitter(0.161), 0.04, 0.994),
  ]
  // Keep the same barbering tradition within the period. Move the growth
  // line, ends of the moustache, hair pigment and crown volume per wearer.
  const barber = generator(0x1de73 ^ seed)
  const dy = chin - oldChin
  d.collar = neckFit.collar.map((v, i) => (i === 0 ? chin + ((v - neckFit.frame[4]) * unit(neckFit)) / s : v))
  d.neckband = neckFit.neckband.map((y) => d.side[5] + ((y - neckFit.side[5]) * side(neckFit)) / sz)
  d.trapezius = neckFit.trapezius.slice()
  d.opening = neckFit.opening.map((v, i) =>
    i ? chin + ((v - neckFit.frame[4]) * unit(neckFit)) / s : (v * unit(neckFit)) / s,
  )
  if (d.shorn) {
    const temple = barber(0.85)
    const crown = barber(0.56)
    d.tonsure = clamp(d.tonsure * (1 + barber(0.278)), 0.09, 0.986)
    d.shorn = d.shorn.map((v, j) => eye + (v - eye) * cap + (j < 3 ? crown : j < 6 ? temple : barber(0.364)) / s)
  }
  if (d.groom) {
    const g = d.groom
    g.tone = hue
    g.silver = clamp((age - 0.35) * 1.404 + jitter(0.086), 0, 0.951)
    g.sweep = clamp(g.sweep + jitter(0.219), -0.773, 0.71)
    g.volume = g.volume.map((q) => q * (1 + jitter(0.159)))
    g.line = g.line.map((q, i) => eye + (q - eye) * cap + jitter(i < 4 ? 6 : 3))
    if (g.ridge) for (const a of g.ridge) a[1] = eye + (a[1] - eye) * cap
    if (g.loop) {
      // Keep the tie seated in the original crown while changing the
      // tilt and bulk of the folded section.
      const lean = barber(0.827),
        loopWidth = 1 + barber(0.224),
        lift = barber(0.414)
      const north = Math.min(...g.loop.map((p) => p[0])),
        tie = g.loop[0][0]
      for (const point of g.loop) {
        const strength = clamp((tie - point[0]) / (tie - north), 0, 1)
        point[0] = eye + (point[0] - eye) * cap + (strength * lift) / s
        point[1] += (strength * lean) / sz
        point[2] *= loopWidth
        point[3] *= 1 + (loopWidth - 1) * 0.55
      }
    }
    if (g.locks) {
      // A curl stays in its original strip of scalp. Let gravity and
      // the parting pull its tip to either side of the original spiral.
      const direction = barber(1) < 0 ? 1 : -1,
        swing = barber(0.715)
      for (const lock of g.locks) {
        const reach = 0.81 + barber(0.293)
        const sway = swing + barber(0.771),
          turn = barber(0.332)
        const oy = lock[0][1]
        for (const [i, knot] of lock.entries()) {
          const t = i / (lock.length - 1)
          knot[0] = cx + direction * ((knot[0] - cx) * size + (sway * t + turn * Math.sin(t * Math.PI)) / s)
          knot[1] = eye + (oy - eye) * cap + (knot[1] - oy) * cap * reach
          knot[2] *= 0.871 + 0.129 * reach
        }
      }
    }
    if (g.nape)
      for (const pt of g.nape) {
        pt[0] = sideEye + (pt[0] - sideEye) * cap
        pt[1] *= size
      }
    if (g.waves)
      for (const lock of g.waves) {
        for (const pt of lock) {
          pt[0] *= size
          pt[1] = eye + (pt[1] - eye) * cap
        }
      }
    if (g.wave) g.wave *= 1 + jitter(0.19)
    if (g.part != null) g.part += jitter(0.076)
  }
  if (d.moustache) {
    const m = d.moustache
    m.tint = color(hue, m.tint, 0.12)
    m.lift *= 1 + jitter(0.18)
    const rise = m.lift / base.moustache.lift
    d.comb[3] *= rise
    d.comb[4] *= rise
    d.comb[7] = clamp(d.comb[7] + 0.39 * (age - base.tissue[0]), 0.011, 0.783)
    const reach = clamp((d.mouth[4] - d.mouth[0]) / (base.mouth[4] - base.mouth[0]), 0.837, 1.21)
    const sweep = barber(0.136),
      endDrop = barber(0.357),
      density = barber(0.192)
    d.comb[0] *= 1 + barber(0.48)
    d.comb[1] *= 1 + barber(0.47)
    d.comb[2] *= 1 + barber(0.31)
    d.comb[6] *= 1 + density
    m.arc = m.arc.map(([x, y, u, v], j) => {
      const t = j / (m.arc.length - 1)
      return [
        x * reach * (1 + 0.517 * sweep * t),
        y + d.nose[4] - base.nose[4] + (0.36 * t * t * endDrop) / s,
        u * reach * (1 + sweep * t),
        v + d.mouth[3] - base.mouth[3] + (t * t * endDrop) / s,
      ]
    })
  }
  if (d.beardShape) {
    d.beardShape.tone = hue
    for (const a of d.beardShape.rings) {
      a[0] += dy * 0.64
      a[1] *= size
    }
  }
  if (d.shave) {
    for (const a of d.shave.edge) {
      a[0] += dy * 0.613
      a[1] += dy * 0.969
    }
    d.shave.tuft[1] += dy * 0.731
  }
  if (d.crop) {
    d.crop.tint = hue
    d.crop.age = age
    for (const a of d.crop.edge) {
      a[0] *= size
      a[1] += dy
      a[2] += (root * 0.61) / sz
      a[3] += dy * 0.62
    }
    if (d.crop.patch) {
      d.crop.patch[0] += dy * 0.63
      d.crop.patch[1] += dy * 0.81
    }
  }
  // A fringe and a short beard both leave contrast in the reference
  // plate. Keep a description of each donor alongside the skin recipe.
  const hairline = (v) => {
    const tip = v.groom?.locks ? Math.max(...v.groom.locks.flat().map((p) => p[1])) : 0
    return studioSkullSections(v).raw(Math.max(v.frame[2], tip))
  }
  const cover = [dermis, orbital, lips].map((v) => [
    ['shadow', 'shaven', 'queue', 'thinning', 'receding'].includes(v.cut) ? 182 : hairline(v),
    v.crop || v.beardShape || v.shave ? 2 : v.moustache ? 1 : 0,
    v.tissue[0],
  ])
  // The moustache mesh already casts its own shadow. Never transfer
  // even a matching beard's silhouette to a lip with a different span.
  const clean = [
    mouth,
    tone,
    style,
    eyes,
    nose,
    shape,
    age > 0.67 ? 'ironmonk' : age > 0.32 ? 'legionary' : 'swordsman',
  ].find((key) => {
    const v = readings[key]
    return !v.shave && !v.crop && !v.beardShape && !v.moustache
  })
  // Re-cut curls expose bare forehead where their former tips lay.
  const crown = base.groom?.locks ? (age > 0.45 ? 'samurai' : age > 0.263 ? 'ironmonk2' : 'swordsman') : style
  // Register the nasal detail in the same angular coordinates as the
  // finished mesh. A broad face can carry a narrow nose, and vice versa.
  const noseArc = (v) => {
    const { toX, row } = studioSkullSections(v)
    const r = row(161.023).w
    return [0, 2, 3].map((k) => 8 * Math.asin(toX(v.nose[k]) / r))
  }
  d.source = [tone, eyes, mouth, seed, nose, cover, age, crown, clean, noseArc(bridge), noseArc(d)]
  // Keep build products small without changing input readings or precision
  // at the resolution of the plate. Never round physical unit conversions.
  const roundField = (k, v) => (typeof v === 'number' && Math.abs(v) > 0.1 ? decimals(v) : v)
  return JSON.parse(JSON.stringify(d, roundField))
}
