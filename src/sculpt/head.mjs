import { knCol, knClamp, knMix, knStep, knRand, knTau } from './math.mjs'
import { studioFromLife, studioFurrows } from './life.mjs'
import { studioAuricle, studioNeck, studioBrowTufts, studioCilia, studioMeldThroat } from './features.mjs'
import { studioRoundAla } from './contact.mjs'
import { studioLongBeard, studioBrush, studioBristles, studioCropHair } from './barber.mjs'
import { studioHairline, studioCoiffure } from './hair.mjs'
import { studioSection } from '../fit/section.mjs'

// The parameters are copied before adding derived shape functions. This
// keeps another portrait of the same person independent, even in clay.
function studioHead(p, o) {
  const A = { ...o }
  const F = studioFromLife(A, {}, p.definition)
  if (p.study) {
    Object.assign(A, {
      skin: knCol(o.skin),
      hair: knCol(o.hair),
      iris: 0.43,
      beard: 0,
      tint: 0,
      rough: 0,
      look: 0,
    })
  }
  studioNeck(p, A, F)
  const start = p.P.length
  A.form = F
  const done = studioFaceSurface(p, o, A, F)
  // Apply height once so hair, skin, lips and lids stay attached.
  for (let at = start + 1; at < p.P.length; at += 3) p.P[at] = F.rise(p.P[at])
  if (!p.study && !A.woman) {
    if (F.life.shave) studioBristles(p, A)
    else if (F.life.crop) studioCropHair(p, A)
  }
  studioMeldThroat(p, start / 3, F)
  return done
}
function studioFaceSurface(p, o, A, F) {
  // Effort changes the shared surface at the lids, brow, mouth and cheeks.
  const effort = p.effort
  const { min, max, abs, exp, sin, cos, pow, PI } = Math
  const S = knStep,
    L = knMix
  const bell = (x, s) => exp(-(x * x) / (s * s))
  const fade = (y, a, b, c, d) => S(a, b, y) * S(d, c, y)
  const row = F.row
  const planes = F.living(effort)
  const lipAt = planes.lip
  const glaze = F.life.glaze
  if (F.life.groom && !p.study) {
    F.scalp = studioHairline(F, knRand(A.seed + 718713)() * knTau)
  }
  // Broad local pigment measured independently of small surface detail.
  // The crown, brow, cheek, bridge, tip, chin and lips have their own
  // swatches. Blend the lid rolls around each real aperture. Normalize
  // overlapping weights at the corner so the tints cannot compound.
  const tint = (x, y, z, lip, i, upperLip) => {
    const a = abs(x)
    const top = S(166.76, 169.842, y)
    const side = S(1.46, 3.851, a) * S(8.326, 5.589, a)
    const cheek = side * bell(y - 161.26, 2.057)
    const nose = bell(a, 1.641)
    const ridge = nose * bell(y - 164.32, 1.759)
    const tip = nose * bell(y - 161.44, 0.988)
    const jaw = bell(a, 3.727) * bell(y - 154.723, 1.651)
    const t = F.life.brows[+(x > 0)]
    const distance = (x - F.toX(t[0])) / (F.toX(t[4]) - F.toX(t[0]))
    const detour = S(-0.195, 0.146, distance) * S(1.147, 0.869, distance)
    const level = F.raw(L(t[1], t[5], distance) + (t[3] - 0.5 * (t[1] + t[5])) * sin(distance * PI))
    const edge = detour * bell(y - level, 0.159 + t[6] * F.s * 0.472)
    const shade =
      glaze[0][i] * top +
      glaze[1][i] * edge +
      glaze[2][i] * cheek +
      glaze[3][i] * ridge +
      glaze[4][i] * tip +
      glaze[5][i] * jaw +
      lip * knMix(glaze[7][i], glaze[6][i], upperLip)
    const E = F.eyes[+(x > 0)]
    const unit = abs(E.pupil)
    const rel = a - unit
    const lid = bell(rel, 1.184)
    const u = lid * bell(y - E.top - 0.319, 0.549)
    const l = lid * bell(y - E.bottom + 0.291, 0.392)
    const corner = bell(a - E.outer, 0.801) * bell(y - E.lateral, 0.877)
    const duct = bell(a - E.inner, 0.633) * bell(y - E.nasal, 0.647)
    const trough = bell(rel, 1.288) * bell(y - E.bottom + 0.931 - 0.084 * rel * rel, 0.648)
    const orbit =
      (u * glaze[8][i] + l * glaze[9][i] + duct * glaze[10][i] + corner * glaze[11][i] + trough * glaze[12][i]) /
      max(1, u + l + corner + duct + trough)
    const temple = bell(a - 6.104, 1.591) * bell(y - 167.828, 2.879)
    const filter = bell(a - 0.659, 1.527) * bell(y - 159.63, 0.752) * (1 - lip)
    const mass = bell(a - 4.195, 1.682) * bell(y - 157.712, 2.17)
    const wing = bell(a - 1.586, 0.661) * bell(y - 160.85, 0.527)
    return Math.exp(
      0.01 *
        (shade + orbit + temple * glaze[13][i] + filter * glaze[14][i] + mass * glaze[16][i] + wing * glaze[17][i]),
    )
  }
  const relief = planes.surface
  function skullAt(x, y, R = row(y)) {
    const r = min(1, abs(x) / R.w)
    const f = fade(y, 152, 155, 164, 170)
    const e = 2 + f * (F.box - 2)
    const z = pow(max(0, 1 - pow(r, e)), 1 / e)
    return R.cz + R.front * z + relief(x, y) * S(1, 0.84, r)
  }
  // Carry each measured corner into the surrounding skin. This
  // deformation is part of the orbit, so brow and temple also follow
  // its change in depth without a step at either end of the opening.
  function frontAt(x, y, R = row(y)) {
    const z = skullAt(x, y, R)
    if (y < 160.391) return planes.oral(x, y, z)
    return y > 160.51 && y < 171.39 ? planes.socket(x, y, z, R, skullAt) : z
  }
  function skin(x, y, z, front, lip = 0, rim = 0, upperLip = 0) {
    const a = abs(x),
      f = (xx, yy, u, v) => bell(a - xx, u) * bell(y - yy, v)
    const flush = 0.64 * f(4.65, 161.8, 1.94, 1.75) + 0.9 * f(0, 161.2, 1.52, 0.91) + 0.27 * f(1.7, 162.3, 1.7, 2.7)
    const socket = f(A.eye, 164.97, 2.24, 1.63),
      tear = f(2.62, 163, 0.99, 0.62)
    const dark = min(0.977, planes.nostrils(x, y))
    const beardEdge = 156.8 + min(7, max(0, a - 1.55) * 0.86) + 2.6 * S(5.6, 7.9, a)
    const stubble = A.woman ? 0 : S(beardEdge + 0.6, beardEdge - 0.65, y) + 0.74 * f(0, 159.21, 2.17, 0.79)
    const mask =
      A.beard === 2
        ? S(-0.516, 1.101, z) *
          S(6.34, 1.719, z) *
          S(F.life.length > 0.89 ? 163.719 : 162.691, 159.03, y) *
          S(3.31, 6.226, a)
        : 0
    const mottling =
      sin(3 * x + 0.8 * y) * cos(1.77 * y - x) * 0.024 + sin(0.7 * x - 3 * y) * cos(3.8 * x + 1.3 * y) * 0.019
    const beard = F.life.beardShape
    const moustache = F.life.moustache
    // Soft transitions wherever the first hairs break through the skin.
    // Keep the corners below the lip clear even on very full beards.
    const start = beard?.style === 'round' ? f(0.041, 156.26, 1.936, 0.743) * 0.472 : 0
    const shadow = moustache ? 0.357 * moustache.cover * f(0, 159.13, 2.491, 0.571) : 0
    const shade =
      1 -
      start -
      shadow +
      0.06 * flush -
      0.203 * socket -
      0.112 * tear -
      dark -
      0.1 * f(5, 158.43, 1.8, 1.76) -
      0.061 * f(A.lip, 157.66, 0.36, 0.35) -
      0.093 * f(0, 156.21, 1.92, 0.433) -
      0.08 * bell(a - (1.9 + (160.4 - y) * 0.46), 0.28) * bell(y - 159.7, 1.14)
    const s =
      (1 + 0.04 * bell(y - 166, 5)) *
      (1 + front * (shade - 1 + mottling)) *
      (0.68 + 0.32 * S(152, 154.5, y)) *
      (1 - 0.25 * rim) *
      (1 - (F.life.length > 0.89 ? 0.676 : 0.278) * mask)
    const h = front * min(1, stubble) * (0.311 * A.rough)
    return A.skin.map(
      (v, i) =>
        v *
        s *
        (glaze && front > 0 ? L(1, tint(x, y, z, lip, i, upperLip), front) : 1) *
        (1 + h * [-1.0, -0.71, -0.38][i]) *
        (1 +
          front * ([0.105, -0.135, -0.158][i] * flush * A.tint + [0.03, -0.09, -0.08][i] * socket) +
          lip * [-0.043, -0.243, -0.137][i]),
    )
  }
  const size = F.span
  function eyelid(side, t) {
    return planes.eyelid(side, t)
  }
  function dome(x, y) {
    return planes.dome(x, y)
  }
  // The edges of the aperture are shared by lids and cornea. No eye sphere or
  // lip sphere can escape the surface, even at a grazing angle.
  const cols = [],
    e = 22
  const inner = A.eye - size,
    outer = A.eye + size
  const stops = Array.from({ length: 15 }, (_, j) => (inner * j) / 15)
  for (const a of stops) if (a < inner - 0.075) cols.push({ theta: Math.asin(a / 8) })
  for (let i = 0; i <= e; i++) cols.push({ theta: Math.asin((inner + (2 * size * i) / e) / 8), lid: (i * 2) / e - 1 })
  const span = Math.asin(outer / 8)
  for (let i = 1; i <= 12; i++) {
    const u = i / 12
    cols.push({ theta: L(span, PI / 2, u * (0.399 + 0.601 * u)) })
  }
  for (let i = 1; i <= 16; i++) cols.push({ theta: L(PI / 2, PI, i / 16) })
  const left = cols
    .slice(1)
    .reverse()
    .map((c) => ({ ...c, side: -1 }))
  const around = [...left, ...cols.map((c) => ({ ...c, side: 1 }))]
  const rows = [
    ...[152.32, 152.47, 152.82, 153.22, 153.66, 154.08, 154.57, 155.04, 155.51, 155.92, 156.26, 156.59].map((y) => ({
      y,
    })),
    ...[
      -1, -0.932, -0.8, -0.632, -0.43, -0.246, -0.108, -0.039, 0, 0.043, 0.117, 0.265, 0.432, 0.57, 0.734, 0.859, 0.95,
      1,
    ].map((m) => ({ m })),
    ...[
      158.93,
      159.16,
      159.39,
      159.62,
      159.84,
      160.02,
      160.19,
      160.31,
      160.421,
      ...[
        160.5, 160.564, 160.611, 160.66, 160.702, 160.741, 160.783, 160.82, 160.863, 160.899, 160.94, 160.981, 161.032,
        161.09, 161.174, 161.271,
      ],
      161.41,
      161.61,
      161.78,
      161.94,
      162.11,
      162.31,
      162.56,
    ].map((y) => ({ y })),
    ...[
      -1, -0.831, -0.665, -0.544, -0.414, -0.297, -0.193, -0.113, -0.057, -0.028, -0, +0, 0.031, 0.071, 0.129, 0.221,
      0.299, 0.377, 0.453, 0.535, 0.648, 0.768, 0.89, 1,
    ].map((d) => ({ d })),
    ...[
      166.86, 167.18, 167.53, 168.05, 168.54, 169.24, 169.76, 170.24, 170.92, 171.42, 172.05, 172.62, 173.16, 173.8,
      174.43, 175, 175.53, 176.12, 176.62, 177.1, 177.56, 177.97, 178.34, 178.68, 178.95, 179.1, 179.18, 179.2,
    ].map((y) => ({ y })),
  ]
  if (F.life.furrows) {
    const first = rows.findIndex((row) => row.y === 166.86)
    const end = rows.findIndex((row) => row.y >= 175.53)
    const extra = studioFurrows(F, effort)
    rows.splice(first, end - first, ...extra)
    if (rows[first + extra.length].y > 175.53) rows.splice(first + extra.length, 0, { y: 175.53 })
  }
  {
    const malar = rows.filter(({ y }) => y >= 158.93 && y <= 162.56)
    malar.forEach((row, i) => {
      row.station = (i + 1) / (malar.length + 1)
    })
  }
  p.on(4).use('skin', o.skin)
  p.group++
  // Encode age, sun spots and stubble in the integral part of the chart.
  const shadow = A.woman ? 0 : A.rough > 0.67 ? 2 : A.rough > 0.15 ? 1 : 0
  const skinU = -300 - 64 * shadow
  const skinV = 32 * (Math.round(A.age * 7) + 24 * Math.floor(A.ageSpot * 4) + 96 * (1 + Math.round(A.rough * 3)))
  const data = []
  // The remaining stubble on the shaved heads changes height from
  // forehead to temple, above the ear and then down into the nape.
  const shorn = F.life.shorn
  const shaveLine =
    shorn && studioSection([0, 0.26, 0.55, 0.74, 0.94, 1.1, 1.24, 1.42, 1.68, 1.91, 2.08, 2.37, 2.68, PI], shorn)
  for (const spec of rows) {
    const verts = []
    const upper = spec.d >= 0 && !Object.is(spec.d, -0)
    const lip = spec.m !== undefined
    const eye = spec.d !== undefined
    const fromEye = eye && upper && spec.d === 0
    const rho = eye ? abs(spec.d) : 0
    for (const { theta, side, lid } of around) {
      const k = side,
        s = sin(theta),
        c = cos(theta)
      let y = spec.y ?? (lip ? 157.86 + spec.m * 0.91 : L(164.36, upper ? 166.49 : 162.81, rho))
      if (spec.station && c > 0) y = L(y, planes.latitude(y, theta, spec.station), S(0, 0.452, c))
      const zone = c < 0 ? 0 : S(0, 0.54, c)
      let a = s * row(y).w,
        x = k * a,
        val = 0,
        lipTone = 0,
        dark = 0,
        rim = 0,
        damp = 0,
        plump = 0
      if (spec.track) {
        ;[y, plump] = spec.track(7.074 * k * s, zone)
      }
      if (lip && c > 0) {
        const tissue = lipAt(x, spec.m, y)
        y = tissue.y
        dark = tissue.shade
        val = tissue.color
        plump = tissue.z
      }
      if (eye && lid !== undefined) {
        const q = eyelid(k, lid)
        a = abs(q.x)
        y = planes.lidStation(q, lid, rho, upper)
      }
      if (eye && c > 0 && lid === undefined) {
        // The same polar grid continues into the temple and nasal root.
        // Change the latitude before evaluating depth on the new section.
        const stop = 8 * s < inner ? -1 : 1
        const d = stop < 0 ? inner - 8 * s : 8 * s - outer
        const q = eyelid(k, stop)
        y = L(y, L(q.top, upper ? 166.49 : 162.81, rho), S(1.931, 0, d))
      }
      const R = row(y)
      const u = s * R.w
      x = k * u
      // The inner lid and cornea share their exact rim. Fade that remapping
      // to zero before the temple, where a flat clamp would crease the skull.
      if (eye && c > 0) {
        const E = F.eyes?.[+(k > 0)]
        const projected = !E
          ? 8 * k * s
          : lid !== undefined
            ? eyelid(k, lid).x
            : 8 * s < inner
              ? (k * 8 * s * E.inner) / inner
              : k * (8 * s + (E.outer - outer) * S(PI * 0.45, span, theta))
        // A low fold concentrates several rings into the first millimetre.
        // Move those rings across the socket with anatomical distance,
        // independently of the number compressed by the fold.
        let phase = rho
        if (lid !== undefined) {
          const q = eyelid(k, lid)
          const edge = upper ? q.top : q.bot
          phase = (y - edge) / ((upper ? 166.49 : 162.81) - edge)
        }
        x = L(x, projected, S(1, 0, phase) * S(PI * 0.469, span, theta))
      }
      const above = c < 0 ? R.cz + R.back * c : frontAt(x, y, R)
      let z = above + plump
      if (c > 0 && abs(x) < 5.418 && y > 155.91 && y < 159.73) {
        const q = planes.vermilion(x, y)
        val = q.color
        lipTone = q.top
        dark = q.shade
        damp = q.moisture
      }
      if (eye && lid !== undefined) {
        const q = planes.roll(eyelid(k, lid), lid, rho, upper, y, above)
        z = q.z
        rim = q.rim
        dark = q.dark
        damp = q.humid
      } else if (eye && lid !== undefined) {
        const q = eyelid(k, lid),
          edge = upper ? q.top : q.bot
        const base = dome(q.x, edge)
        // Give the exposed edge its thickness before folding back into
        // the socket. The orbital fat pad overhangs a deep or hooded lid.
        const fold = knClamp(
          0.386 + 0.075 * A.cant - 0.191 * F.hood - 0.045 * lid * lid + 0.033 * k * A.skew,
          0.196,
          0.485,
        )
        const canthus = S(1, 0.68, abs(lid))
        const rimPad = 0.5
        const weight = knClamp(0.9 - 0.48 * F.hood + 0.368 * F.depth, 0.217, 1)
        const top =
          0.154 * bell(rho - 0.165, 0.193) +
          0.071 * bell(rho - 0.044, 0.079) -
          (0.081 + 0.093 * A.age) * weight * bell(rho - fold, 0.061 + 0.033 * A.age) +
          (0.081 + 0.157 * F.hood) * bell(rho - fold - 0.173 - 0.011 * lid, 0.246)
        const bottom =
          0.048 * bell(rho - 0.116, 0.089) +
          (0.061 + 0.085 * rimPad) * bell(rho - 0.177, 0.151) -
          (0.031 + 0.043 * rimPad) * bell(rho - 0.342 + 0.061 * lid, 0.103) +
          (0.087 + 0.169 * rimPad) * bell(rho - 0.551, 0.291)
        const lacrimal = 0.069 * bell(lid + 0.866, 0.11) * bell(rho - 0.087, 0.197)
        const volume = (upper ? top : bottom) * (0.127 + 0.873 * knMix(canthus, q.b, 0.237)) + lacrimal
        const round = base - 0.197 * rho * rho + (upper ? 0.098 : 0.046) * knStep(0, 0.237, rho)
        z = L(round + volume * S(0, 0.058, rho), above, S(0.068, (upper ? 0.846 : 0.693) - 0.259 * abs(lid), rho))
        rim = upper
          ? 0.84 * bell(rho, 0.213) + weight * 0.516 * bell(rho - fold, 0.099)
          : 0.26 * bell(rho, 0.12) + 0.32 * bell(rho - 0.41 + 0.07 * lid, 0.17)
        dark = upper ? 0.938 * bell(rho, 0.084) + 0.261 * weight * bell(rho - fold, 0.079) : 0.187 * bell(rho, 0.076)
      }
      if (eye && c > 0) {
        // Continue the lateral crease over the temple and the inner
        // fold onto the root of the nose. Both canthi occlude the sclera.
        const E = F.eyes[+(k > 0)]
        const lateral = abs(x) - E.outer
        const medial = abs(x) - E.inner
        const crease =
          E.lateral + (0.15 + 0.22 * A.age) * lateral + (0.063 + 0.092 * F.hood) * Math.sin(3.086 * lateral)
        const inner = E.nasal + 0.45 * medial + 0.58 * medial * medial
        const temple =
          bell(y - crease, 0.103 + 0.046 * F.hood) *
          bell(lateral - 0.083, 0.62 + 0.391 * A.age) *
          S(-0.391, 0.05, lateral)
        const duct = bell(y - inner, 0.119) * bell(medial, 0.357) * S(0.31, 0.014, medial)
        const corner =
          bell(medial, 0.415) * bell(y - E.nasal, 0.387) + bell(lateral, 0.472) * bell(y - E.lateral, 0.513)
        z -= (0.037 + 0.052 * A.age) * temple * S(0.0, 0.23, lateral) + 0.08 * duct * S(0, -0.247, medial)
        dark = 1 - (1 - dark) * (1 - (0.128 + 0.212 * A.age) * temple) * (1 - 0.378 * duct) * (1 - 0.29 * corner)
      }
      const color = skin(x, y, z, zone, val, rim, lipTone)
      let whiskers = 0
      if (!p.study && (A.cut === 'shadow' || A.cut === 'shaven' || F.life.tonsure)) {
        const edge = shaveLine
          ? F.raw(shaveLine(theta))
          : L(F.hairline, 169.531, S(0.49, 1.47, theta)) - 7.492 * S(1.26, 2.489, theta)
        const amount = F.life.tonsure ?? (A.cut === 'shaven' ? 0.036 : 0.111)
        const contour = 0.174 * sin(5.26 * theta * k) + 0.091 * cos(15.94 * theta) + 0.056 * sin(26.12 * theta * k)
        const rear = S(1.41, 2.97, theta)
        const weight =
          amount *
          S(-1.21 - 1.476 * rear, 1.67 + 1.693 * rear, y - edge + contour) *
          (1 - 0.495 * rear * S(166.564, 161.507, y))
        whiskers = weight * S(162.633, 164.861 + 1.672 * rear, y)
        const fade = weight * (0.304 + 0.016 * rear)
        for (let i = 0; i < 3; i++)
          color[i] = L(color[i], A.hair[i] * 0.465 + color[i] * [0.071, 0.231, 0.308][i], fade)
      }
      if (F.scalp && y > 155.5) {
        const pigment = F.scalp.roots(k * theta, y)
        // Share the cropped ends with the shaven-scalp shader between
        // short guard hairs where the underlayer gives way to skin.
        if (F.life.groom.fade || F.life.groom.form === 'coil') whiskers = max(whiskers, pigment)
        for (let i = 0; i < 3; i++) color[i] = L(color[i], min(A.hair[i] * 0.681, color[i] * 0.539), pigment)
      }
      p.col = color.map((v) => Math.max(0.0001, v * (1 - dark)))
      const angleLift =
        F.lift * S(158.79, 152.42, y) * S(-0.161, -0.971, c) +
        0.037 * S(153.21, 152.32, y) * s * s +
        F.life.underjaw[8] * S(1.627, 5.897, F.chinDepth - z) * S(154.481, 152.32, y)
      const drop = c > 0 ? planes.overhang(x, y) : 0
      const chart = 8 * k * (c <= 0 ? theta : Math.asin(min(1, abs(x) / R.w)))
      const spread = c > 0 ? planes.flare(x, y) : 0
      const idx = p.vert(
        x + spread,
        y + angleLift + drop,
        z,
        chart + spread * 0.848 + skinU,
        y + drop - 152 + skinV,
        1,
        1,
      )
      {
        // The boot-mud channel is free on the face. Its use is local
        // to each height band, for lip sheen, nostrils or the tear rim.
        const occlusion = c > 0 ? knClamp(planes.nostrils(x, y)) : 0
        p.X[idx * 3 + 2] = 1 - max(damp, 0.942 * occlusion)
        if (whiskers > 0) p.C[idx * 4 + 3] = whiskers
      }
      verts.push(idx)
    }
    // Ground the eye openings in actual topology.
    if (data.length && !fromEye) {
      const prev = data.at(-1)
      for (let i = 1; i < verts.length; i++)
        p.I.push(prev[i - 1], prev[i], verts[i], prev[i - 1], verts[i], verts[i - 1])
    }
    data.push(verts)
  }
  {
    F.rows = data
    // Seat any later whiskers against the finished skin.
    studioRoundAla(p.P, p.U, F)
  }
  // Close the bottom of the mandible. The old cut could show a hollow shelf above the neck.
  const crown = data.at(-1),
    top = p.vert(0, 179.216, row(179.2).cz, skinU, skinV + 27, 0.83, 1)
  for (let i = 1; i < crown.length; i++) p.I.push(top, crown[i - 1], crown[i])
  if (!p.study) p.C[top * 4 + 3] = p.C[crown[0] * 4 + 3]
  const root = data[0],
    center = p.vert(0, 152.31 + 0.23 * F.lift, 3.7, skinU, skinV + 0.1, 0.6, 1)
  for (let i = 1; i < root.length; i++) p.I.push(center, root[i], root[i - 1])
  F.underChin = center
  for (const side of [-1, 1]) {
    const n = 10
    const irisStart = p.C.length
    p.use('skin', 1)
    p.grid(
      e,
      n,
      (s, t, q) => {
        const E = eyelid(side, s * 2 - 1)
        q.x = E.x
        q.y = L(E.bot, E.top, t)
        q.z = dome(E.x, q.y)
        {
          // A small lacrimal papilla rises next to the inner fold. The
          // rounded meniscus returns exactly to the shared edge vertices.
          const duct = 0.058 * bell(s - 0.089, 0.065) * bell(t - 0.445, 0.321)
          const fold = 0.029 * bell(s - 0.156 + 0.061 * t, 0.029)
          const wet = 0.029 * bell(t - 0.096, 0.091) + 0.017 * bell(t - 0.91, 0.079)
          q.z += (duct + fold + wet) * S(0, 0.052, s) * S(1, 0.866, s) * S(0, 0.096, t) * S(1, 0.914, t)
        }
        q.u = -100 + E.x - side * (A.eye - 0.039) - 0.096 * A.skew - A.look * (1 - 0.86 * effort)
        q.v =
          (q.y - 164.457 - 0.139 * side * A.skew) * knClamp(F.rise(164.86) - F.rise(163.86), 0.911, 1.16) +
          4 * (Math.min(7, Math.floor(8 * A.iris)) + (side < 0 ? 8 : 0))
        {
          const aim = F.eyes[+(side > 0)]
          const unit = 1.256 / (F.life.iris * F.s)
          // The exposed arc of the iris locates its centre more
          // reliably than the midpoint between the upper and lower lids.
          const offset = side > 0 ? 2 : 0
          const dx = F.life.gaze[offset] * F.s,
            dy = F.life.gaze[offset + 1] * F.s
          q.u = -100 + (E.x - aim.pupil - dx) * unit
          q.v =
            (F.rise(q.y) - F.rise(aim.level) + dy) * unit +
            4 * (Math.min(7, Math.floor(8 * A.iris)) + (side < 0 ? 8 : 0) + 16 * (1 + Math.round(F.hood * 7)))
        }
        // Relay the actual position between the moving lids for lash shadow.
        q.shade = 0.108 + 0.881 * t
        q.ao =
          (0.981 - 0.519 * t * t * t - 0.122 * (1 - t) ** 7) *
          (0.649 + 0.351 * knStep(0, 0.281, s) * knStep(1, 0.846, s))
      },
      { flip: side < 0 },
    )
    // Four channels travel with the curved aperture. The first holds
    // the distance between lids, the other three the sitter's pigment.
    {
      const rgb = knCol(F.life.limbus)
      for (let j = irisStart; j < p.C.length; j += 4) {
        p.C[j + 1] = rgb[0]
        p.C[j + 2] = rgb[1]
        p.C[j + 3] = Math.sqrt(rgb[2])
        p.X[3 * (j / 4) + 2] = (((j - irisStart) / 4) % (e + 1)) / e
      }
      if (!p.study) studioCilia(p, A, side, eyelid, dome)
    }
    // Brow and the glabella are one gesture, high at the temple, weighted at the nose.

    const brow = (s, t) => {
      return planes.brow(side, s, t, frontAt)
    }
    p.use(
      'skin',
      A.skin.map((v, i) => v * (0.973 - 0.251 * F.life.orbit[4]) + 0.133 * A.hair[i]),
    )

    if (!p.study) studioBrowTufts(p, A, side, brow)
    studioAuricle(p, A, side, row, false)
  }
  if (p.study) return true
  if (!A.woman) {
    if (F.life.beardShape) studioLongBeard(p, A, frontAt, row)
    if (F.life.moustache) studioBrush(p, A, frontAt)
  }
  if (F.scalp) {
    studioCoiffure(p, A, row, frontAt)
    return true
  }
  return A.cut === 'shaven' || A.cut === 'shadow'
}

export { studioHead }
