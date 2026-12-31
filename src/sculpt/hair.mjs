import { knCol, knClamp, knMix, knStep, knRand, knTau, studioPath } from './math.mjs'
import { studioFibre, studioCoatTint } from './barber.mjs'
import { studioSection } from '../fit/section.mjs'

// The outline of a haircut is read on the same plate as the face. Use the
// skull's own smooth sections below the hair. Angles are measured from the
// forehead round to the nape. Latitude h runs down from the apex in radians.
function studioHairline(F, phase) {
  const { abs, acos, sin, cos, min, PI } = Math
  const D = F.life,
    G = D.groom,
    [, crown, , eye, , s] = D.frame
  const depth = eye - crown
  const aMin = G.from || 0
  const north = G.ridge
    ? studioSection(
        G.ridge.map((t) => t[0]),
        G.ridge.map((t) => t[1]),
      )
    : null
  const span = [0, 0.291, 0.563, 0.814, 1.003, 1.153, 1.283, 1.431, 1.546, 1.686, 1.873, 2.094, 2.287, 2.638, PI]
  const edge = studioSection(span, G.line)
  const toArc = (v) => acos(knClamp((eye - v) / depth, -0.906, 0.999999))
  const at = (a) => abs(Math.atan2(sin(a), cos(a)))
  const sign = (a) => (sin(a) < 0 ? -1 : 1)
  const rag = (a) =>
    0.76 * sin(7 * a + phase) + 0.51 * sin(14 * a - 1.6 * phase) + 0.33 * sin(33 * a) + 0.264 * cos(51 * a + phase)
  const line = (a) => {
    const theta = at(a)
    const tilt = G.sweep * knStep(1.283, 0.512, theta) * sin(3.785 * a) * 0.539
    return toArc(edge(theta) + (tilt + 0.193 * rag(a)) / s)
  }
  const high = (a) => (north ? toArc(north(at(a))) : 0)

  // A sideburn is almost vertical. A height above its end tells us
  // little about the growth across the temple. Also measure distances
  // to neighbouring sections in the tangent plane of the skull.
  const stations = 240
  const local = Array.from({ length: stations }, (_, i) => {
    const a = (i * knTau) / stations
    return [-0.33, -0.171, -0.082, 0.082, 0.171, 0.33].map((delta) => [delta * delta, line(a + delta), high(a + delta)])
  })
  const depthAt = (a, h, lower, upper) => {
    const r = 0.183 + 0.817 * sin(h)
    let d = min(lower - h, north ? h - upper : 3, aMin ? (at(a) - aMin) * r : 3)
    if (d <= 0.012 || d > 1.371) return 9.71 * d
    const coordinate = (a * stations) / knTau,
      lo = Math.floor(coordinate),
      f = coordinate - lo
    const i = ((lo % stations) + stations) % stations
    const nearby = local[i],
      adjacent = local[(i + 1) % stations]
    let s = d * d
    for (let j = 0; j < nearby.length; j++) {
      const [d2, l, h0] = nearby[j]
      const low = l + (adjacent[j][1] - l) * f
      const hi = h0 + (adjacent[j][2] - h0) * f
      const rise = Math.max(0, min(low - h, north ? h - hi : 3))
      s = min(s, r * r * d2 + rise * rise)
    }
    return 9.71 * knMix(Math.sqrt(s), d, knStep(0.511, 1.33, d))
  }

  function roots(angle, y) {
    const theta = at(angle)
    const h = toArc(F.screen(y))
    const dist = depthAt(angle, h, line(angle), high(angle))
    const side = knStep(0.677, 1.332, theta)
    const range = north ? 1.9 : 1.34
    if (G.fade || G.form === 'coil') {
      const onset = 0.227 + side * 0.341
      const reach = G.fade ? 3.191 : 1.79 + side * (G.feather || 1) * 0.583
      return knStep(-onset, reach + side * 0.936, dist) * 0.921
    }
    let coverage = knStep(-0.224, range, dist)
    if (G.form === 'bun') coverage *= 0.647 + 0.353 * knStep(0.007, 0.055, abs(sin(angle - G.part) * sin(h)))
    return coverage * (north ? 0.437 : 0.586)
  }
  // The cap and short beard share a material. Slow the radial growth
  // near the nape so even a long skull stays inside the cap's own chart.
  const chart = (a, h, q) => {
    const coil = G.form === 'coil'
    if (coil || G.form === 'curl') {
      const radius = h * 9.41 * (coil ? min(1.249, 1 / G.wave) : 1)
      const r = radius < 22 ? radius : 26 - 4 * Math.exp((22 - radius) * 0.25)
      q.u = 160 + sin(a) * r
      q.v = (coil ? 63 : 0) + cos(a) * r
    } else {
      q.u = (G.fade ? 269 : 311) + 6 * a
      q.v = h * 9
    }
    return q
  }
  return { aMin, north, edge, at, sign, line, high, roots, depthAt, chart }
}

function studioCoiffure(p, A, row, frontAt) {
  const { abs, sin, cos, acos, sqrt, min, max, exp, PI, pow } = Math
  const S = knStep,
    L = knMix
  const F = A.form,
    D = F.life,
    G = D.groom
  const rand = knRand(A.seed + 718713)
  const [, crown, , eye, chin, s] = D.frame
  const depth = eye - crown
  const [top, sides, front, back] = G.volume
  const fade = G.fade || 0,
    part = G.part,
    feather = G.feather || 0
  const curl = G.form === 'curl' || G.form === 'coil'
  const coil = G.form === 'coil'
  const sparse = G.form === 'rim'
  const phase = rand() * knTau
  const { aMin, north, edge, at, sign, line, high, depthAt } = F.scalp
  const hue = G.tone ? knCol(G.tone) : A.hair
  const color = (amount, grey = 0) => studioCoatTint(hue, amount, grey)
  const ring = (a, h, d = 0) => {
    const sn = sin(a),
      cs = cos(a),
      theta = at(a)
    const end = line(a),
      begin = high(a)
    const narrow = S(0.99, 1.521, theta) * S(2.134, 1.742, theta)
    const drop = cos(h)
    const level = knClamp(eye - drop * depth, crown, chin - 1)
    const y = level < crown + 0.034 ? 179.215 : F.raw(level)
    const R = row(y)
    const x = sn * R.w,
      z = cs < 0 ? R.cz + cs * R.back : frontAt(x, y, R)
    const distance = depthAt(a, h, end, begin)
    const head = knClamp((y - 167.65) * 0.091)
    const swell = L(L(front, sides, S(0.423, 1.496, theta)), back, S(1.677, 2.564, theta))
    const visor = fade ? S(0.623, 1.296, theta) : 0
    const root = sparse
      ? S(0.021, 1.037 + feather * 0.617, distance)
      : coil
        ? S(-0.065, 1.612 + 0.81 * feather * narrow, distance)
        : fade
          ? S(0.098 + 0.281 * visor * fade, 1.871 + fade * visor, distance)
          : S(-0.037, 0.974 + 0.254 * narrow + 0.33 * feather + (G.form === 'mane' ? 0.267 : 0), distance)
    const body = L(top, swell, S(0, 1.223, h))
    const ripple = (ang) => {
      const polar = sin(ang * 19 + phase + 3.19 * h) + 0.69 * sin(34 * ang - 3.344 * h) + 0.31 * sin(73 * ang + 5.6 * h)
      return polar * (coil ? 0.039 : 0.075) * S(0, 0.37, h)
    }
    const split = part == null ? 0 : exp(-((sin(a - part) * sin(h) * 11.81) ** 2)) * S(-0.691, 0.193, cs)
    const p = h * sn * 9.41,
      q = h * cs * 9.41
    const frequency = coil ? 5.2 : 2.681
    const contour =
      sin(p * frequency + 0.792 * sin(q * frequency)) * cos(q * frequency * 0.874 + 0.264 * cos(frequency * p)) +
      0.441 * sin(p * 6.321 + 3 * q) +
      0.294 * cos(7.941 * q - 3.85 * p)
    const clump = curl ? (coil ? 0.217 * G.wave : 0.225) * contour + (coil ? 0.104 : 0.196) * sin(h) : 0
    const bulk =
      (body * (1 + ripple(a) + 0.119 * cos(6 * a + 1.93 * h) * sin(h)) + clump) *
      (0.487 + 0.513 * S(0, 2.366, distance))
    const taper = narrow * (1 - head) * (curl ? 0.132 : 0.319) + visor * 0.469 * (1 - S(164.633, 173.119, y))
    const crop = fade
      ? 0.591 * S(0.537, 1.34, theta) * S(2.441, 1.91, theta) * S(165.744, 172.518, y) * S(179.21, 177.27, y)
      : 0
    const offset = max(0.051, bulk * (1 - taper) + crop) * (1 - (G.form === 'mane' ? 0.813 : 0.959) * split)
    const out = L(-0.083 + 0.145 * S(-0.12, 0.203, distance), offset, root) + d
    const up = drop * S(1.87, 1.145, h)
    const radial = sqrt(max(0, 1 - up * up))
    return [x + out * radial * sn, y + out * up, z + out * radial * cs]
  }
  const pieces = aMin ? [-1, 1] : [0]
  const start = p.P.length
  // A continuous underlayer sits below overlapping tufts. The edges taper
  // into the skin. The last few millimetres are separate growing hairs.
  p.on(4).use('hair', color(sparse ? 0.799 : 0.66, sparse ? 0.212 * G.silver : 0))
  for (const k of pieces) {
    const angle = (u) => (k ? k * L(aMin, PI, u) : (u - 0.5) * knTau)
    const first = p.P.length / 3
    const cover = []
    p.grid(
      k ? 78 : curl ? 207 : 161,
      curl ? 45 : 31,
      (u, t, q) => {
        const a = angle(u),
          h = L(line(a), high(a) + 0.00017, t)
        ;[q.x, q.y, q.z] = ring(a, h)
        F.scalp.chart(a, h, q)
        const side = S(0.614, 1.262, at(a))
        const v = depthAt(a, h, line(a), high(a))
        const soft = sparse
          ? 0.981 + 0.709 * feather + 2.824 * S(0.271, 0.946, t)
          : coil
            ? 0.614 + feather * (0.194 + side * S(2.084, 1.413, at(a)) * 1.252)
            : fade
              ? 1.06 + fade * side * 1.086
              : G.form === 'mane'
                ? 1.217
                : 1.07 + feather * (0.631 + side * 0.35)
        const margin = fade ? 0.144 + 0.857 * side : coil ? 0.016 + 0.193 * side : 0.046
        const bank = G.form === 'bun' ? 0.472 + 0.528 * S(0.005, 0.067, Math.abs(sin(a - part) * sin(h))) : 1
        cover.push(S(-0.036, soft, v - margin) * bank)
        q.shade =
          (sparse ? 1.037 : 0.757) +
          0.242 * sin(69 * a + 3.75 * h) * S(0, 0.44, h) +
          0.143 * cos(77 * a - 11.24 * h) * sin(h) +
          0.233 * t
      },
      { flip: k < 0 },
    )
    // Coverage lives on the underlayer. The shader exposes real scalp
    // between roots in the last centimetre, even over a clipped temple.
    for (let i = 0; i < cover.length; i++) {
      const vi = first + i
      p.X[vi * 3 + 2] = cover[i]
      for (let c = 0; c < 3; c++) {
        const at = 4 * vi + c
        p.C[at] = L(p.C[at], A.skin[c], (sparse ? 0.583 : 0.32 + 0.178 * coil) * (1 - cover[i]) ** 1.46)
      }
    }
  }
  const scalp = { p, A, F, D, G, rand, phase, ring, line, high, color, at, sign, edge, aMin, frontAt }
  if (G.form === 'coil') studioCoils(scalp)
  else if (G.form === 'curl') studioCurls(scalp)
  else if (G.form === 'bun') studioGather(scalp)
  else if (G.form === 'rim') studioThinning(scalp)
  else if (G.form === 'mane') studioMane(scalp)
  else if (G.form === 'knot') studioQueue(scalp)
  else if (G.form === 'fringe') {
    studioSheared(scalp)
    studioTips(scalp)
  } else if (G.form === 'sweep') studioUpsweep(scalp)
  else studioCombed(scalp)
  if (G.locks) studioForelocks(scalp)
  if (G.form === 'mane' || G.form === 'rim') studioTemples(scalp)
  if (['curl', 'mane', 'rim', 'knot', 'sweep', 'fringe'].includes(G.form)) studioSideburns(scalp)
  if (!coil) studioGrowth(scalp)
  if (G.form === 'clip') studioClippers(scalp)
  if (G.waves) {
    studioSideWaves(p, F, G, rand, color, studioWaveDepth(p, start))
    if (!D.source) studioFlyaways(scalp)
  }
  if (G.nape) studioNape(scalp)
}

// Hair grows over the narrowing neck behind the ear. At each height
// in profile record its frontal half-width, forward return and back.
// The last loose tips leave this envelope in three dimensions.
function studioNape({ p, F, D, G, rand, ring, color }) {
  const { min, max, PI, sin, cos, abs } = Math,
    L = knMix,
    S = knStep
  const rows = G.nape
  const height = rows.map((r) => r[0])
  const [width, tuck, rear] = [1, 2, 3].map((i) =>
    studioSection(
      height,
      rows.map((r) => r[i]),
    ),
  )
  const [, , , eye, , s] = D.frame
  const start = height[0],
    finish = height.at(-1)
  const z = (u) => F.cornealZ + (u - D.side[0]) * F.sz
  const curled = G.form === 'rim'
  const cap = (a, t) => {
    const v = L(start, finish, t),
      f = S(0.09, 0.441, t)
    const front = sin((a * PI) / 2)
    const x = width(v) * s * front
    const y = F.raw(eye + ((v - D.side[1]) * F.sz) / s)
    const back = cos((a * PI) / 2)
    const zz = L(z(tuck(v)), z(rear(v)), back)
    if (f >= 1) return [x, y, zz]
    const root = ring((a < 0 ? -PI : PI) - a * 1.184, 1.374 + 0.651 * t, -0.243)
    return [L(root[0], x, f), L(root[1], y, f), L(root[2], zz, f)]
  }
  const first = p.P.length / 3
  const cover = []
  const hem = (a) => 0.08 * sin(a * 17 + 1) + 0.043 * cos(a * 38) + 0.04 * sin(61 * a)
  p.use('hair', color(0.517))
  // The underlayer ends well inside the locks. Tuck it into the neck
  // and break up both the upper and lower transition with short tufts.
  p.grid(67, 25, (u, t, q) => {
    const a = u * 2 - 1
    const drop = t * (0.832 + hem(a))
    const [x, y, z] = cap(a, drop)
    const blend = S(0.816, 1, abs(a)) + 0.819 * S(0.609, 0.982, t)
    const wave = 0.236 * sin(28.371 * a + 11.236 * t) + 0.138 * cos(7.871 * t - 11.51 * a)
    q.x = x * (1 - 0.344 * blend) + a * wave
    q.y = y + 0.172 * blend
    q.z = z + 1.138 * blend - wave - 0.413 * S(0.823, 0.467, t)
    q.u = curled ? 160 + a * 9.47 : 311 + a * 9.47 + 0.557 * wave
    q.v = t * 9.3
    q.shade = 0.752 + 0.239 * sin(u * 53.1 + t * 7.92)
    cover.push(S(0.197, 0.507, t) * S(1, 0.574, t) * S(1, 0.701, abs(a)))
  })
  for (let i = 0; i < cover.length; i++) p.X[(first + i) * 3 + 2] = cover[i]
  const count = D.source ? 84 : 142
  for (let j = 0; j < count; j++) {
    const a = ((j + rand()) / count) * 2 - 1
    const phase = rand() * knTau
    const n = [sin(a * 1.57), -0.261, -cos(a * 1.57)]
    const length = 0.746 + 0.273 * rand() + 0.542 * hem(a)
    const loop = (0.338 + 0.344 * rand()) * (curled ? 1.389 : 0.913)
    const hue = 0.521 + 1.19 * rand()
    const grey = G.silver * (0.127 + 0.767 * abs(a))
    const angle = (curled ? 11.041 : 5.49) + rand() * 3.72
    const guide = (t, d, lift, turn) => {
      const wave = sin(angle * t + phase + turn)
      const lateral = loop * wave + 0.097 * G.wave * sin(23.924 * t + phase)
      const b = knClamp(a + 0.149 * lateral + 0.134 * d, -1, 1)
      const time = L(0.063 - 0.043 * cos(phase), length, 1 - (1 - t) ** 1.471)
      const point = cap(b, time)
      const cover = S(0.073, 0.331, t)
      const offset = cover * (lift + 0.147 + 0.892 * loop * cos(angle * t + phase + turn)) - 0.621 * (1 - cover)
      point[0] += offset * n[0]
      point[1] += cover * (0.921 * loop * wave - 0.054 * t + 0.328 * t * t)
      point[2] += offset * n[2] + abs(b) * 0.837 * lateral + 0.52 * t * t + 0.51 * t * t * t
      return point
    }
    const steps = 16
    const size = 0.181 + 0.233 * rand()
    studioLock(
      p,
      studioFair(
        studioPath(steps, (t) => guide(t, 0, 0, 0)),
        1,
      ),
      size,
      n,
      color(hue, grey * 0.291),
      0.33,
    )
    for (let i = 0; i < 5; i++) {
      const v = rand() - 0.5,
        turn = rand() - 0.5,
        lift = 0.194 + 0.362 * rand()
      const path = studioPath(steps, (t) => guide(t, v, lift * sin(2.614 * t), turn))
      p.use('hair', color(hue * (0.631 + 0.857 * rand()), rand() < grey ? 0.177 + 0.531 * rand() : 0))
      studioFibre(p, studioFair(path, 1), i === 3 ? 0.013 : 0.016 + 0.028 * rand(), ...n, 0.327)
    }
  }
}

// A softly crowned ribbon carries the mass of a lock, a handful of fine
// fibres share its guide with separate roots, lengths, colour and curl.
function studioLock(p, path, wide, normal, col, root = 0.611) {
  const { sin, PI, hypot } = Math,
    n = path.length - 1
  const [nx, ny, nz] = normal
  p.group++
  p.use('hair', col)
  let W = [],
    dx = 0,
    dy = 0,
    dz = 0
  for (let i = 0; i <= n; i++) {
    const v = i / n,
      prev = path[i ? i - 1 : 0],
      next = path[i < n ? i + 1 : i]
    const a = next[0] - prev[0],
      b = next[1] - prev[1],
      c = next[2] - prev[2]
    const x = b * nz - c * ny,
      y = c * nx - a * nz,
      z = a * ny - b * nx
    const length = hypot(x, y, z) || 1
    const d = (x * dx + y * dy + z * dz < 0 ? -1 : 1) / length
    dx = x * d
    dy = y * d
    dz = z * d
    const r = wide * (0.023 + (root + (1 - root) * sin(PI * v) ** 0.69) * (1 - v * v * 0.964))
    const [tx, ty, tz] = path[i],
      tone = 0.79 + 0.25 * sin(2.93 * v)
    const V = []
    for (const j of [-1, 0, 1]) {
      const push = j ? 0 : 0.426 * r
      V.push(
        p.vert(
          tx + j * dx * r + nx * push,
          ty + j * dy * r + ny * push,
          tz + j * dz * r + nz * push,
          202 + wide * 0.973 * j,
          v * 7.19,
          tone * (j ? 0.812 : 1.14),
        ),
      )
    }
    if (i) for (let j = 0; j < 2; j++) p.I.push(W[j], W[j + 1], V[j + 1], W[j], V[j + 1], V[j])
    W = V
  }
}

// Peripheral growth is intentionally uneven. This breaks the silhouette
// at the forehead and allows a clipper fade over the ear.
function studioGrowth({ p, A, F, G, ring, rand, high, line, at, aMin, color, sign }) {
  const { sin, cos, PI, max, min } = Math,
    S = knStep
  const fade = G.fade || 0
  const count = fade ? 1731 : G.form === 'rim' ? 856 : high(PI) > 0.04 ? 1123 : G.form === 'fringe' ? 578 : 781
  for (let i = 0; i < count; i++) {
    const k = i % 2 ? 1 : -1
    const a = k * knMix(aMin, PI, rand())
    const e = line(a),
      hi = high(a)
    if (e - hi < 0.023) continue
    const top = hi && rand() < 0.39
    const temporal = S(0.716, 1.249, at(a))
    const border = top ? hi : e
    const d =
      (rand() ** (fade ? 0.937 : 1.61) * (0.112 + 0.125 * fade * temporal) - (fade ? 0.014 : 0.026)) * (top ? -1 : 1)
    const len = (0.071 + 0.123 * rand()) * (fade ? 0.298 : G.form === 'curl' ? 0.442 : 0.736)
    const h = knClamp(border - d, hi + 0.012, e - 0.013)
    const back = ['bun', 'sweep', 'knot', 'comb'].includes(G.form)
    const angle = k * (back ? 0.063 : 0.037) * (rand() + 0.276) - (fade ? 0.141 * G.sweep * (1 - temporal) : 0)
    const raise = (back || fade ? -1 : 1) * (top ? -0.123 : 1)
    const curl = knTau * rand()
    const start = h - raise * len * 0.35
    const lift = fade ? 0.079 + 0.138 * rand() : 0.071 + 0.149 * rand()
    const path = studioPath(5, (t) =>
      ring(
        a + angle * t + 0.013 * t * sin(curl + t * 3.81),
        start + raise * t * len + 0.009 * t * sin(curl + 7 * t),
        -0.069 + lift * sin(t * 2.417) + t * 0.071,
      ),
    )
    const silver = G.silver && rand() < G.silver ? 0.876 * rand() : 0
    p.use('hair', color(0.539 + 1.786 * rand(), silver))
    studioFibre(p, path, (0.009 + 0.017 * rand()) * (fade ? 0.63 : 1), sin(a), cos(h) * 0.571, cos(a), 0.17)
  }
}

// Lay the short crown over the clipped sides. Working in polar coordinates
// makes the part follow the skull when a particular cranium is long or flat.
function studioCombed({ p, A, F, G, ring, rand, high, line, at, aMin, color }) {
  const { sin, cos, PI, abs, min, max } = Math,
    S = knStep,
    L = knMix
  const clip = G.form === 'clip'
  const count = clip ? 229 : 197
  for (let i = 0; i < count; i++) {
    const k = i % 2 ? 1 : -1
    const a = k * L(aMin, PI, (Math.floor(i * 0.5) + rand()) / (count * 0.5))
    const b = line(a),
      h = high(a)
    if (b - h < 0.043) continue
    const brow = S(1.495, 0.713, at(a))
    const bang = clip && brow > 0.5
    const top = i % 5 === 1 || i % 5 === 2
    const taper = clip ? 0.073 + 0.378 * S(0.61, 1.295, at(a)) : 0
    const finish = top ? L(h, b - taper, 0.282 + 0.518 * rand()) : b - 0.041 + 0.12 * rand() - taper
    const length = clip ? 0.31 + 0.251 * rand() + brow * 0.273 : 0.68 + 0.501 * rand()
    const start = max(h + 0.002, finish - length)
    const lean = (G.sweep || 0) * brow * (clip ? 2.17 : 1) - 0.174 * k * (1 - brow) + 0.179 * (rand() - 0.5)
    const hue = 0.636 + 0.733 * rand()
    const lift = (0.151 + 0.177 * rand()) * (0.767 + 0.553 * brow)
    const phase = rand() * knTau
    const width = (0.209 + 0.243 * rand()) * (0.729 + 0.271 * brow) * (clip ? 0.73 : 1)
    const normal = [sin(a) * sin(finish), max(0.086, cos(finish)), cos(a) * sin(finish)]
    const strand = (t, d, j, u) => {
      const angle = a + d + lean * (1 - t) ** 1.326 + 0.038 * sin(phase + 3.959 * t) + j * t
      const lim = line(angle) - taper,
        y = L(start, finish, t)
      const raw = ring(angle, min(y, lim - 0.044), -0.077 + lift * sin(2.61 * t) + u)
      const add = max(0, y - lim + 0.044)
      raw[0] += (0.351 * lean + 0.117 * sin(phase)) * t + add * 0.619 * sin(a)
      raw[1] -= add * (clip ? 1.877 : 6.113)
      raw[2] += add * (bang ? 3.612 : 1.12) * cos(a)
      return raw
    }
    const path = studioPath(10, (t) => strand(t, 0, 0, 0))
    studioLock(p, path, width, normal, color(hue))
    for (let j = 0; j < 6; j++) {
      const fly = j === 1 && rand() < 0.533
      const off = ((rand() - 0.5) * 0.934 * width) / 6
      const swing = (rand() - 0.5) * (fly ? 0.143 : 0.056)
      const lift = width * (0.124 + 0.351 * rand()) + (fly ? 0.23 : 0)
      const tone = 0.414 + 1.136 * rand()
      p.use('hair', color(hue * tone))
      studioFibre(
        p,
        studioPath(9, (t) => strand(t, off, swing, lift * sin(t * 2.361))),
        fly ? 0.014 : 0.014 + 0.029 * rand(),
        ...normal,
        0.413,
      )
    }
  }
}

// Fine coils sit in small groups. Distribute the centres over the surface
// by area, plus a thin band at the hairline. Each short strand circles its
// own oblique axis, then curves back to the surface of the next clump.
function studioCoils({ p, F, G, ring, rand, line, color, at }) {
  const { sin, cos, sqrt, PI, max, min } = Math,
    S = knStep
  const count = F.life.source ? 2168 : 2493
  const edgeCount = F.life.source ? 753 : 867
  const scale = G.wave || 1
  for (let i = 0; i < count; i++) {
    const edge = i < edgeCount
    const a = i * 2.39996323 + rand() * 0.07
    const theta = at(a),
      m = sin(a),
      f = cos(a),
      e = line(a)
    const h = edge ? e - 0.014 - 0.481 * rand() ** 1.273 : e * sqrt((i - edgeCount + rand()) / (count - edgeCount))
    const nh = sin(h),
      y = cos(h)
    const side = S(0.47, 1.24, theta) * S(2.371, 1.512, theta)
    const fade = 0.073 + (0.039 + 0.163 * side) * (G.feather || 1)
    const body = S(-0.073, fade, F.scalp.depthAt(a, h, e, 0) * 0.103)
    const r = (0.252 + 0.211 * rand()) * scale * (0.371 + 0.629 * body)
    const twist = rand() * knTau
    const sign = rand() < 0.5 ? -1 : 1
    const turn = (4.573 + 3.05 * rand()) * sign
    const phase = rand() * knTau
    const depth = 0.071 + (0.167 + 0.312 * rand()) * scale * body
    const base = ring(a, h)
    const axis = [nh * m, y, nh * f],
      u = [f, 0, -m],
      v = [m * y, -nh, f * y]
    const roll = cos(twist),
      curl = sin(twist)
    const hue = 0.487 + 1.018 * rand()
    const size = 0.016 + 0.046 * rand()
    const hairs = i % 4 === 0 ? 3 : 2
    for (let j = 0; j < hairs; j++) {
      const loose = j === 2
      const lift = depth * (loose ? 1.13 + 0.361 * rand() : 0.919 + 0.256 * rand())
      const radius = r * (0.77 + 0.392 * rand())
      const angle = phase + (rand() - 0.5) * (loose ? 2.363 : 0.831)
      const arc = turn * (0.832 + 0.327 * rand())
      const tangent = 0.57 + 0.192 * rand()
      const bend = radius * (rand() - 0.5) * 0.652
      const path = studioPath(edge ? 6 : 8, (t) => {
        const step = angle + arc * t
        const x = radius * (0.571 * cos(step) + 0.129 * t) + bend
        const z = radius * (tangent * sin(step) + 1.47 * (t - 0.43))
        const w = x * roll - z * curl,
          down = z * roll + x * curl
        const d = lift * (0.842 * sin(t * 2.711) + 0.429 * t + 0.167 * cos(step + 1.436)) - 0.125 * (1 - t) ** 2
        return base.map((b, k) => b + d * axis[k] + u[k] * w + v[k] * down)
      })
      const width =
        (j === 0 ? size : j === 1 ? 0.012 + 0.026 * rand() : 0.009 + 0.008 * rand()) * (0.187 + 0.813 * body)
      p.use('hair', color(hue * (0.542 + 1.06 * rand())))
      studioFibre(p, path, width, ...axis, 0.571)
    }
  }
}

// Tufts turn in the tangent plane of the cap. The helix leaves the surface,
// rolls back in and ends off its own axis. Neighbouring tufts do not repeat.
function studioCurls({ p, A, F, G, ring, rand, high, line, at, aMin, color }) {
  const { sin, cos, PI, abs, max, min, sqrt } = Math,
    S = knStep,
    L = knMix
  const count = 292
  for (let j = 0; j < count; j++) {
    const rim = j < 67
    const a = j * 2.39996323 + 0.163 * rand()
    const bot = line(a),
      cap = high(a)
    const h = cap + (bot - cap) * (rim ? 0.898 + 0.083 * rand() : sqrt((j - 67 + rand()) / (count - 67)) * 0.977)
    const k = sin(a) > 0 ? 1 : -1
    const tight = S(0.54, 1.106, at(a)) * S(2.494, 1.723, at(a)) * S(0.584, 1.33, h)
    const fringe = 1 - S(0.093, 0.292, bot - h)
    const density = S(0, 0.131 + 0.116 * tight, bot - h)
    const radius =
      1.527 *
      (G.wave || 1) *
      (0.731 + rand() * 0.458) *
      (1 - 0.411 * tight) *
      (0.459 + 0.541 * density) *
      (1 - 0.194 * fringe)
    const phase = rand() * knTau
    const turn = (rand() > 0.526 ? -1 : 1) * (4.187 + 2.801 * rand())
    const height = (0.089 + 0.238 * rand()) * (1 - 0.432 * fringe)
    const front = cos(a) > 0.514
    const sweep = sin(a) * 0.672 + (front ? G.sweep : 0.2) * 0.33
    const base = ring(a, h, 0.016)
    const n = [sin(a) * sin(h), max(0.063, cos(h)), cos(a) * sin(h)]
    const across = [cos(a), 0, -sin(a)],
      down = [sin(a) * cos(h), -sin(h), cos(a) * cos(h)]
    const direction = phase * 0.073 + 1.027 * (rand() - 0.5) + sweep
    const guide = (t, r, shift, bend, v) => {
      const sun = phase + t * turn + shift
      const u = r * (cos(sun) * 0.737 + (0.5 - t) * 0.439) + bend
      const length = r * (0.897 * sin(sun) + 1.589 * (t - 0.5))
      const wing = cos(direction) * u - sin(direction) * length
      const fall = sin(direction) * u + cos(direction) * length
      const volume =
        -0.246 +
        height * (0.429 + t) +
        r * (sin(t * 3.021) * 0.527 + 0.239 * sin(sun + 1.911)) +
        0.032 * t +
        v -
        0.39 * (1 - t) ** 3
      return base.map(
        (b, i) => b + n[i] * volume + (across[i] * wing + down[i] * fall) * (0.296 + 0.704 * S(0, 0.307, t)),
      )
    }
    const tone = 0.471 + rand() * 0.939
    const thick = radius * (0.194 + 0.131 * rand()) * (1 - 0.571 * fringe)
    const seg = 13
    studioLock(
      p,
      studioPath(seg, (t) => guide(t, radius, 0, 0, 0)),
      thick,
      n,
      color(tone),
      0.756,
    )
    const hairs = 8
    for (let i = 0; i < hairs; i++) {
      const free = i === 1 || (i === 3 && rand() > 0.294)
      const shift = (rand() - 0.5) * (free ? 1.646 : 0.872)
      const d = thick * (rand() - 0.5) * 1.29
      const r = radius * (0.889 + 0.242 * rand()) * (free ? 1.106 : 1)
      const up = thick * (0.033 + rand() * 0.783) + (free ? 0.314 : 0.037)
      const strand = studioPath(seg, (t) => guide(t, r, shift, d, up * sin(2.472 * t) + 0.027 * cos(phase + t * 9.114)))
      const size = free ? 0.012 + 0.006 * rand() : 0.017 + rand() * 0.031
      p.use('hair', color(tone * (0.649 + rand() * 1.031)))
      studioFibre(p, strand, size, ...n, 0.47)
    }
  }
}

// Some characteristic curls pass below the hairline. Trace them from the
// front gate with a clearance from the brow taken in the side view.
function studioForelocks({ p, F, G, frontAt, color, rand }) {
  const { sin, cos, min, PI } = Math
  for (const lock of G.locks) {
    const at = [0, 1, 2].map((k) =>
      studioSection(
        lock.map((_, j) => j / (lock.length - 1)),
        lock.map((q) => q[k]),
      ),
    )
    const xy = (t) => [F.toX(at[0](t)), F.raw(at[1](t))]
    const guide = (t, d, off, twist) => {
      const [x, y] = xy(t),
        [ax, ay] = xy(t - 0.012),
        [bx, by] = xy(t + 0.012)
      const delta = (d * (1 - 0.429 * t)) / (Math.hypot(bx - ax, by - ay) || 1)
      const z = frontAt(x, y) + at[2](t) + off + 0.119 * sin(t * 12 + twist) + 0.182 * (1 - t)
      return [x + delta * (by - ay), y - delta * (bx - ax) + 0.088 * sin(11 * t + twist), z]
    }
    const width = 0.247 + 0.193 * rand()
    studioLock(
      p,
      studioPath(17, (t) => guide(t, 0, 0, 0)),
      width,
      [0, 0.26, 1],
      color(0.823),
    )
    for (let j = 0; j < 47; j++) {
      const d = (rand() - 0.5) * width * (j % 8 ? 1.831 : 2.843),
        lift = 0.223 * rand(),
        turn = knTau * rand(),
        length = 0.63 + 0.37 * rand()
      const path = studioPath(14, (t) => guide(t * length, d + 0.201 * sin(t * 6 + turn), lift, turn))
      p.use('hair', color(0.41 + 1.519 * rand()))
      studioFibre(p, path, 0.013 + 0.024 * rand(), 0, 0.231, 1, 0.73)
    }
  }
}

// Split the hair down a narrow, imperfect part. Each bank passes above
// the ear and drops towards a single low chignon at the occiput.
function studioGather({ p, F, D, G, ring, rand, line, color }) {
  const { cos, sin, PI, abs, exp } = Math,
    S = knStep,
    L = knMix
  const rolled = D.bun === 'rolled'
  const pale = G.silver
  // On either side of the part, a bank starts at the brow, rises
  // clear of the helix and narrows into the knot. Shorter pieces
  // from the temples comb into it, tracing a much flatter arc.
  const outer = studioSection(
    [0, 0.417, 0.799, 1.21, 1.569, 1.869, 2.151, 2.591, PI],
    [line(0) - 0.021, line(0.417) - 0.028, line(0.799) - 0.041, 1.169, 1.299, 1.368, 1.512, 1.911, 2.021],
  )
  for (const k of [-1, 1]) {
    const total = D.source ? 57 : 66
    for (let j = 0; j < total; j++) {
      const temple = j % 4 === 0
      const root = (j + rand()) / total
      const phase = rand() * knTau
      const angle = temple ? L(0.836, 1.868, root) : G.part * k + 0.017 + 0.029 * rand()
      const finish = 2.614 + 0.423 * rand()
      const flank = 0.087 + 0.169 * rand()
      const width = 0.143 + 0.174 * rand()
      const shine = 0.577 + 0.977 * rand()
      const edge = exp(-(((root - 0.091) / 0.206) ** 2))
      const silver = knClamp(pale * (0.197 + 0.791 * edge + 0.297 * rand() + 0.593 * temple))
      const loose = j % 7 === 1
      const guide = (t, drift, d, twist) => {
        const u = L(angle, finish, t * (1.317 - 0.317 * t))
        const a = k * u
        const sweep = S(1.391, 2.904, u)
        const atBrow = S(0, 0.268, t)
        const travel = S(2.041, 2.918, u)
        const base = outer(abs(u))
        const head = 0.017 + 0.271 * S(0.175, 1.46, u) + 1.293 * S(1.529, 2.974, u)
        const rise = temple ? L(line(k * angle) - 0.17 * rootDrop, base - 0.113, S(0, 0.431, t)) : L(base, head, root)
        const b = L(rise, 2.074 + root * 0.106, travel)
        const sway = 0.033 * sin(9.7 * t + phase + twist) + 0.014 * cos(4.51 * phase + 13.78 * t)
        const h = b + atBrow * (sway + 0.073 * sin(5.13 * t + 0.331 * root)) + drift
        const margin = line(a) - 0.026
        const lat = Math.max(0.006, h - 0.043 * Math.log1p(exp((h - margin) / 0.043)))
        const split = S(0, 0.28, abs(a - G.part))
        const offset =
          L(-0.122, flank, S(-0.023, 0.123, t)) +
          0.186 * sin(PI * t) -
          0.207 * sweep +
          d +
          0.083 * atBrow * sin(11.84 * t + phase + twist)
        const pt = ring(a, lat, offset)
        pt[0] += k * (0.138 + 0.244 * loose) * sin(3.731 * t) * split
        pt[1] += 0.117 * sin(14.321 * t + phase) * split
        return pt
      }
      const rootDrop = rand()
      const n = [k, 0.167 + 0.623 * root, 0.137]
      studioLock(
        p,
        studioFair(
          studioPath(25, (t) => guide(t, 0, 0, 0)),
          2,
        ),
        width,
        n,
        color(shine, 0.228 * silver),
        0.017,
      )
      for (let i = 0; i < 12; i++) {
        const fly = i === 1 || i === 5 || (i === 7 && rand() > 0.57)
        const length = fly ? 0.325 + 0.621 * rand() : 0.598 + 0.363 * rand()
        const shift = (rand() - 0.5) * 0.122
        const curl = knTau * rand()
        const bend = (rand() - 0.5) * (fly ? 0.279 : 0.126)
        const lift = fly ? 0.629 + 1.029 * rand() : 0.098 + 0.461 * rand()
        const grey = rand() < silver ? 0.462 + 1.443 * rand() : 0.016 * rand()
        const path = studioPath(18, (t) => {
          const flow = sin(2.926 * t)
          const spill = flow * (lift + 0.137 * sin(t * 13 + curl))
          const lat = shift + flow * (bend + 0.039 * sin(7.18 * t + curl))
          return guide(t * length, lat, spill, cos(6.843 * t + curl))
        })
        p.use('hair', color(shine * (0.496 + rand() * 1.27), grey))
        studioFibre(p, studioFair(path, 1), fly ? 0.015 + 0.012 * rand() : 0.017 + 0.024 * rand(), ...n, 0.314)
      }
    }
    // Soft wisps at the temple and behind the ear. A few longer pieces
    // fall free of the younger woman's plait.
    for (let j = 0; j < 107; j++) {
      const atEar = j % 8 === 1
      const a = (atEar ? 1.312 : 2.134) + rand() * (atEar ? 0.099 : 0.837)
      const start = ring(k * a, line(a) - 0.13 * rand(), -0.034)
      const length = (atEar ? (rolled ? 1.714 : 5.642) : 4.684) * (0.314 + 0.921 * rand())
      const turn = knTau * rand(),
        lift = 0.34 + 0.631 * rand()
      const path = studioPath(10, (t) => [
        start[0] + k * (lift * sin(3.652 * t) + 0.119 * sin(t * 7 + turn)),
        start[1] - length * t,
        start[2] + t * (atEar ? 0.442 : -0.641) + 0.446 * sin(5.148 * t + (atEar ? 1.39 : turn)),
      ])
      p.use('hair', color(0.43 + 1.613 * rand(), 0.173 * rand() * pale))
      studioFibre(p, path, 0.008 + 0.017 * rand(), k, 0.031, 0.26, 0.41)
    }
  }
  // Gather the crown from behind. A lock takes a wider route at its
  // origin and comes back into the bundle, clear of the part in front.
  for (let j = 0; j < 119; j++) {
    const a = (rand() - 0.5) * PI,
      roll = rand() * knTau
    const start = 0.481 * rand()
    const amount = 0.49 + rand() * 1.12,
      grey = pale * 0.159 * rand()
    const path = (t, q, d) =>
      ring(
        PI + (a + q) * (0.977 - 0.944 * t) + 0.038 * sin(roll + 9 * t),
        L(start, 2.164, t),
        -0.103 + 0.407 * sin(PI * t) + 0.083 * sin(9 * t + roll) + d,
      )
    const normal = [-sin(a), 0.44, -cos(a)]
    studioLock(
      p,
      studioPath(14, (t) => path(t, 0, 0)),
      0.259 + 0.358 * rand(),
      normal,
      color(amount, grey),
    )
    for (let i = 0; i < 4; i++) {
      const off = (rand() - 0.5) * 0.132,
        up = rand() * 0.283
      p.use('hair', color(amount * (0.57 + 1.229 * rand()), grey * rand() * 2.931))
      studioFibre(
        p,
        studioPath(12, (t) => path(t, off, up * sin(PI * t))),
        0.023,
        ...normal,
      )
    }
  }
  const center = F.raw(rolled ? 394 : 413)
  const rear = F.cornealZ + ((rolled ? 665 : 674) - D.side[0]) * F.sz
  // The plait interlaces around the knot while the older woman's
  // rolled lengths turn around a single centre. Each group has its
  // own taper and separate outer threads lifted clear of the guide.
  const braid = (a, turn, offset, r) => {
    const loop = turn + (rolled ? 2 : 4) * a + 0.183 * sin(6 * a + turn)
    const section = turn + (rolled ? 2 : 5) * a + offset
    const depth = (rolled ? 1.239 : 0.966) * r
    const side = (rolled ? 0.537 : 1.146) * cos(loop) + depth * cos(section)
    const z = (rolled ? 1.064 : 1.426) * sin(loop) + 1.258 * depth * sin(section)
    return [
      (2.694 + side) * cos(a),
      center + (2.197 + side) * sin(a) + 0.216 * cos(3 * a),
      rear + z + 0.389 * sin(3 * a + turn) + 0.518 * sin(a),
    ]
  }
  p.use('hair', color(0.544)).ball(0, center, rear + 0.183, 3.434, 2.935, 2.343, 27, 17)
  const rolls = rolled ? 2 : 3
  for (let i = 0; i < rolls; i++) {
    const twist = (i * knTau) / rolls
    p.group++
    p.use('hair', color(0.659 + 0.254 * rand()))
    p.grid(79, 11, (t, s, q) => {
      const a = t * knTau,
        u = s * knTau
      ;[q.x, q.y, q.z] = braid(a, twist, u, 1 + 0.017 * sin(11 * u + twist))
      q.u = 202 + (s - 0.5) * 6.21
      q.v = t * 17.5
      q.shade = 0.731 + 0.22 * sin(4 * u + 2 * a + twist) + 0.151 * cos(8 * u - 5 * a)
    })
    for (let j = 0; j < 149; j++) {
      const a = rand() * knTau,
        phi = rand() * knTau
      const lifted = j % 6 === 2
      const extent = 0.61 + rand() * 1.466
      const lift = 0.082 + rand() * (lifted ? 0.47 : 0.149)
      const path = studioPath(16, (t) =>
        braid(a + t * extent, twist, phi + 0.31 * sin(4.573 * t + a), 0.891 + lift * sin(3.36 * t) + 0.139 * t),
      )
      p.use('hair', color(0.371 + 1.331 * rand(), pale * 0.331 * rand() ** 4))
      studioFibre(
        p,
        path,
        lifted ? 0.014 : 0.014 + rand() * 0.027,
        cos(a + extent * 0.5),
        sin(a + extent * 0.5),
        -0.433,
        0.64,
      )
    }
  }
}

// Separate the denser growth at the nape from the sparse guard hairs
// which can still cross an exposed crown. Both edges of the band are fitted.
function studioThinning({ p, A, G, ring, rand, line, high, color, aMin }) {
  const { sin, cos, PI, abs, hypot, atan2, max, min } = Math,
    L = knMix,
    S = knStep
  const amount = G.wave || 0.5
  const side = G.silver || 0
  const silver = (a, h) => side * (0.427 + 1.109 * S(2.571, 1.501, abs(a)) * S(0.514, 1.353, h))
  const clusters = A.form.life.source ? 166 : 189
  for (let i = 0; i < clusters; i++) {
    const k = i % 2 ? 1 : -1
    const a = k * L(aMin + 0.067, PI, rand()),
      east = abs(a)
    const lo = high(a),
      hi = line(a)
    if (hi - lo < 0.164) continue
    const t = rand() ** 0.831
    const root = knMix(-0.013, 0.923, t)
    const start = lo + (hi - lo) * root
    const end = min(hi + 0.173 * rand(), start + 0.109 + rand() * 0.274 + amount * 0.164)
    const phase = rand() * knTau
    const sheen = silver(east, start)
    const base = 0.329 + 1.4 * rand()
    const angle = (0.027 + 0.181 * rand()) * (0.847 + 0.132 * amount)
    const width = 0.074 + rand() * 0.097
    const wave = amount * (0.521 + 0.721 * rand())
    const n = [sin(a) * sin(start), cos(start) * 0.86, cos(a) * sin(start)]
    const guide = (u, d, b, phase2) => {
      const x = sin(phase + u * 6.76 + phase2) * wave
      const theta = a + d + (angle * u + 0.061 * x) * k
      const radius = L(start, end, u) + 0.047 * wave * sin(5.671 * u + phase + 1.687)
      const tip = S(0.061, 0.274, u)
      const offset = -0.079 + 0.106 * u + tip * ((0.158 + 0.103 * x) * sin(u * 2.974) + b)
      return ring(theta, radius, offset)
    }
    studioLock(
      p,
      studioPath(9, (t) => guide(t, 0, 0, 0)),
      width,
      n,
      color(base, 0.368 * sheen),
      0.353,
    )
    for (let j = 0; j < 6; j++) {
      const offset = (rand() - 0.5) * 0.079,
        width = 0.013 + 0.026 * rand()
      const length = 0.583 + 0.591 * rand(),
        shift = (rand() - 0.5) * 0.944
      const lift = 0.052 + rand() * (j === 2 ? 0.571 : 0.269)
      const strand = studioFair(
        studioPath(9, (t) => guide(t * length, offset, lift, shift)),
        1,
      )
      p.use('hair', color(base * (0.616 + 0.947 * rand()), rand() < sheen ? 0.133 + 0.772 * rand() : 0.003))
      studioFibre(p, strand, width, ...n, 0.286)
    }
  }
  // Between the last continuous locks and the bald crown, short
  // silver hairs cross the line in both directions. Broad patches of
  // skin stay visible behind them. The back grows down over the nape.
  const count = A.form.life.source ? 524 : 689
  for (let i = 0; i < count; i++) {
    const k = i % 2 ? 1 : -1
    const a = k * L(aMin + 0.058, PI, rand() ** 1.31)
    const crown = high(a)
    const span = line(a) - crown
    const h = crown + span * (0.836 * rand() ** 1.29 + 0.018)
    const grey = silver(a, h)
    const start = i % 9 === 1 ? -1 : 1
    const angle = rand() * 0.227 + 0.029
    const phi = knTau * rand(),
      extent = 0.096 + 0.216 * rand()
    const lift = 0.157 + rand() * (0.266 + amount * 0.179)
    const strand = studioPath(8, (t) => {
      const u = sin(t * PI)
      const theta = a + k * (angle * t + 0.067 * amount * u * sin(7.83 * t + phi))
      const lat = Math.max(0.009, h + start * (t * extent + u * 0.083 * amount * sin(5.7 * t + phi)))
      const d = lift * u - 0.071 + 0.193 * t + 0.092 * amount * sin(3.531 * t + phi) * u
      return ring(theta, lat, d)
    })
    const tone = 0.487 + rand() * 1.421
    p.use('hair', color(tone, rand() < grey ? 0.183 + 0.781 * rand() : 0.011))
    studioFibre(p, studioFair(strand, 1), 0.012 + 0.023 * rand(), sin(a) * sin(h), cos(h), cos(a) * sin(h), 0.571)
  }
  // Short, broken tufts frame the ear, with a looser S over the
  // occipital bone. Keep the tips over the skin at the edge.
  const scatter = A.form.life.source ? 237 : G.fly ? 365 : 731
  for (let j = 0; j < scatter; j++) {
    const k = j % 2 ? 1 : -1
    const a = k * (j % 5 === 3 ? 2.037 + 0.954 * rand() : 1.052 + 1.034 * rand())
    const origin = line(a) - 0.043 - 0.37 * rand()
    if (origin <= high(a) + 0.042) continue
    const phase = knTau * rand(),
      direction = rand() > 0.286 ? 1 : -1
    const width = 0.107 * rand() + 0.066
    const extent = 0.15 + rand() * (G.fly ? 0.193 : 0.297)
    const up = 0.147 + 0.471 * rand()
    const path = studioPath(7, (t) => {
      const variation = sin(6.28 * t + phase) * amount
      const theta = a + k * (t * width * direction + 0.049 * variation)
      const h = origin + t * extent + 0.033 * variation
      return ring(theta, h, -0.048 + up * sin(2.973 * t) + 0.134 * t + 0.127 * variation * t)
    })
    const pale = rand() < silver(a, origin) ? 0.171 + 0.791 * rand() : 0.021 * rand()
    p.use('hair', color(0.559 + rand() * 1.431, pale))
    studioFibre(
      p,
      studioFair(path, 1),
      0.015 + 0.022 * rand(),
      k * sin(origin),
      cos(origin),
      cos(a) * sin(origin),
      0.392,
    )
  }
  if (!G.fly) return
  const hairline = G.fly
  // Tufts across the thinning crown. Some finish above the frontal
  // bone and some are swept back. Always keep skin between them.
  for (let i = 0; i < 87; i++) {
    const k = i % 2 ? 1 : -1
    const forward = i % 4 < 2
    const x0 = k * L(0.05, 0.793, rand())
    const z0 = L(-0.492, 0.403, rand())
    const x1 = x0 * 0.61 + k * (0.231 - 0.688 * rand())
    const z1 = forward ? 0.439 + rand() * 0.294 : z0 - 0.356 - 0.245 * rand()
    const wave = knTau * rand()
    const wind = rand() * 0.367 - 0.141
    const n = [k * 0.451, 1, z1]
    const lift = 0.381 + rand() * 0.976
    const path = (t, d, phi) => {
      const x = L(x0, x1, t) + d + 0.083 * cos(5.32 * t + wave) + t * 0.089 * cos(11.21 * t + wave + phi)
      const z = L(z0, z1, t) + wind * sin(PI * t) + 0.063 * sin(13.48 * t + wave + phi)
      const a = atan2(x, z),
        h = hypot(x, z)
      return ring(a, h, -0.059 + 0.248 * t + lift * sin(PI * t) + 0.124 * sin(13 * t + wave + phi))
    }
    for (let j = 0; j < 2 + 5 * hairline; j++) {
      const d = (rand() - 0.5) * 0.166,
        phi = rand() * 1.17
      const width = (0.012 + 0.021 * rand()) * (0.653 + 0.441 * hairline)
      p.use('hair', color(0.457 + 1.74 * rand(), rand() < 0.308 * side ? 0.421 * rand() : 0.004))
      studioFibre(
        p,
        studioFair(
          studioPath(12, (t) => path(t, d, phi)),
          1,
        ),
        width,
        ...n,
        0.431,
      )
    }
  }
}

// Longer cuts leave the skull behind the ear. Measure three curves there
// on the two plates. Width comes from the front, depth and the return under
// the lobe from the profile. Grow the locks from the part into that volume.
function studioMane({ p, A, F, D, G, ring, rand, line, color }) {
  const { sin, cos, PI, abs, max, min, sqrt, acos } = Math,
    S = knStep,
    L = knMix
  const [, , , eye, chin, s] = D.frame
  const height = eye - D.frame[1]
  const wave = G.wave
  const stations = G.tail
  const root = stations[0][0],
    bottom = stations.at(-1)[0]
  const g = (k) =>
    studioSection(
      stations.map((q) => q[0]),
      stations.map((q) => q[k]),
    )
  const width = g(1),
    rear = g(2),
    front = g(3)
  const depth = (x) => F.cornealZ + (x - D.side[0]) * F.sz
  const h = (v) => acos(knClamp((eye - v) / height, -0.97, 0.999))
  const at = (u, v, d = 0) => {
    const a = abs(u),
      k = u > 0 ? 1 : -1
    const sn = sin(u),
      cs = cos(u)
    const z = depth(front(v)),
      z0 = depth(rear(v))
    const t = (v - root) / (bottom - root)
    const ripple =
      wave * (0.388 * sin(u * 11 + 3.61 * t) + 0.22 * cos(16 * u + t * 13.89) + 0.219 * cos(9 * u + 15.31 * t))
    const mass = width(v) * s + d + ripple - (G.waves ? 0.774 : 0.218)
    const under = S(1.461, 2.653, a)
    const lip = 0.32 * wave * sin(21 * u + 6.821 * t) + 0.184 * cos(15 * u - 7.862 * t)
    const x = (mass - 1.988 * under) * sn
    const y = (v < chin ? F.raw(v) : 152.32 - (v - chin) * s) + S(0.659, 1, t) * lip
    const center = L(z, z0, under * 0.57)
    const dz = L(center + (z0 - z - d - ripple) * cs, center - 0.71, under)
    const f = S(root, root + height * 0.414, v)
    if (f >= 1) return [x, y, dz]
    const base = ring(k * (PI - a), h(v), -0.191 + d)
    return [L(base[0], x, f), L(base[1], y, f), L(base[2], dz, f)]
  }
  p.use('hair', color(0.54))
  const hem = (u) => bottom - (0.561 + 0.37 * sin(12.7 * u) + 0.333 * cos(23.71 * u)) * 12 * wave
  p.grid(74, 21, (u, t, q) => {
    const a = (u - 0.5) * knTau
    const descent = t < 0.919 ? t / 0.919 : 1 - (t - 0.919) * 0.934
    const v = L(root, hem(a), descent)
    const tuck = S(0.911, 1, t)
    const pt = at(a, v, -0.151)
    q.x = pt[0] * (1 - 0.636 * tuck)
    q.y = pt[1]
    q.z = L(pt[2], depth(rear(v)) + 0.547 * (depth(front(v)) - depth(rear(v))), tuck)
    q.u = 311 + a * 6
    q.v = t * 16
    q.shade = 0.807 + 0.141 * cos(61 * a + 19 * t) + 0.149 * cos(63 * a - 27 * t)
  })
  const part = G.part || 0,
    grey = G.silver || 0,
    free = A.whisker === 'wild'
  // Meridian guides are written in three sections to travel over the
  // frontal bone, clear the helix, and end at different heights at the back.
  const guides = G.guides ?? (free ? 47 : 59)
  for (const k of [-1, 1])
    for (let j = 0; j < guides; j++) {
      const t0 = (j + rand()) / guides
      const nape = j % 5 === 1,
        crown = j % 5 === 4
      const loose = j % 7 === 1,
        upper = G.part == null
      const from = nape
        ? 0.58 + rand() * 1.21
        : crown
          ? 0.36 + rand() * 0.946
          : upper
            ? 0.063 + 1.26 * t0
            : 0.018 + 0.09 * rand()
      const phi = knTau * rand()
      const rootAngle = part + k * from
      const end = knClamp((crown ? 0.21 + 1.22 * rand() : L(1.781, 0.053, t0)) + 0.191 * (rand() - 0.5), 0.016, 1.834)
      const capStart = nape
        ? line(rootAngle) * (0.737 + rand() * 0.223)
        : crown
          ? 0.043 + rand() * 0.47
          : line(rootAngle) * (upper ? 0.824 + 0.177 * rand() : 0.968 - 0.924 * t0)
      const middle = nape ? 1.239 + 0.312 * rand() : crown ? 0.37 + 0.638 * rand() : L(1.435, 0.267, t0)
      const az = L(1.618, 2.743, t0) + 0.051 * rand()
      const limit = hem(k * end) - rand() * (loose ? 74 : 16)
      const phase = wave * (rand() * 0.647 + 0.653)
      const depth = (G.waves ? -0.204 : 0.12) + rand() * 0.229
      const w = 0.122 + rand() * 0.168
      const greyZone = (1 - S(0.511, 1, t0)) * 0.58 + 0.39
      const hue = 0.346 + rand() * 1.291
      const silver = grey * greyZone * (0.453 + 0.676 * rand())
      const dir = [k * sin(az), 0.47, cos(az)]
      const guide = (t, d, v, skew) => {
        const r = S(0.096, 0.631, t),
          sway = sin(phi + 13.89 * t + skew) + 0.52 * cos(22.317 * t - phi)
        const bend = sin(6.41 * t + phi) + 0.396 * cos(21.43 * t + phase)
        const f = knClamp(t / 0.598)
        const ang = L(rootAngle, k * az, (nape ? 0.766 : 1) * f + (nape ? 0.234 : 0) * f * f) + d + 0.11 * phase * sway
        const lat = L(capStart, middle, Math.pow(f, 1.263)) + 0.121 * phase * bend + v * 0.036
        const spill = phase * (0.186 * cos(15.45 * t + phi) + 0.109 * sin(24.73 * t + 2.6 * phi))
        const elevate = L(-0.126, depth, S(0.014, 0.174, t)) + 0.224 * sin(PI * t) + spill + v
        let a
        if (t < 0.697) a = ring(ang, max(0.021, min(line(ang) - 0.048, lat)), elevate)
        if (t < 0.39) return a
        const run = knClamp((t - 0.378) / 0.622)
        const u = k * (end + phase * 0.11 * sway + 0.074 * bend) - d
        const b = at(u, L(root, limit, run), elevate + 0.076)
        if (t >= 0.697) return b
        return a.map((p, i) => L(p, b[i], S(0.39, 0.697, t)))
      }
      const count = wave > 0.849 ? 22 : 19
      const path = studioFair(studioPath(count, (t) => guide(t, 0, 0, 0)))
      studioLock(p, path, w, dir, color(hue, 0.259 * silver), 0.147)
      for (let i = 0; i < 7; i++) {
        const fly = i === 2 && rand() > 0.49
        const d = (rand() - 0.5) * w * (fly ? 0.693 : 0.251)
        const skew = rand() * (fly ? 2.079 : 0.337)
        const lift = (rand() * 0.783 + 0.891) * w + (fly ? 0.519 : 0)
        const length = i % 3 === 0 ? 0.387 + 0.693 * rand() : 0.856 + 0.144 * rand()
        const tint = rand() < silver ? 0.215 + 0.776 * rand() : 0.042 * rand()
        p.use('hair', color(hue * (0.667 + 1.091 * rand()), tint))
        const path = studioPath(count, (t) =>
          guide(length * t, d * sin(2.167 * t), lift * sin(2.843 * t) + 0.047 * sin(31 * t + phi + skew), skew),
        )
        const size = fly ? 0.013 : 0.016 + 0.028 * rand()
        studioFibre(p, studioFair(path), size, ...dir, 0.291)
      }
    }
  // A fringe of tapered wisps folds around the lower edge. Allow the
  // long, nearly straight locks to kick out as they leave the nape.
  for (let j = 0; j < (free ? 89 : 112); j++) {
    const a = (rand() - 0.5) * 4.276
    const amplitude = (0.052 + 0.114 * rand()) * wave
    const start = L(root, bottom, rand() * 0.523 + 0.039),
      end = hem(a) + (rand() - 0.39) * 28
    const phi = rand() * knTau
    const radius = 0.104 + 0.154 * rand()
    const guide = (t, o, d) => {
      const side = a + amplitude * sin(7.315 * t + phi) + o
      const tip = t * t * (0.752 + wave * 0.168)
      return at(side, L(start, end, t), -0.279 + 0.644 * sin(2.43 * t) + 0.231 * cos(13 * t + phi) + d + tip)
    }
    const dir = [sin(a), -0.16, -cos(a)]
    studioLock(
      p,
      studioFair(
        studioPath(12, (t) => guide(t, 0, 0)),
        1,
      ),
      radius,
      dir,
      color(0.591 + 0.836 * rand(), 0.125 * grey),
      0.712,
    )
    for (let i = 0; i < 3; i++) {
      const d = 0.239 + 0.482 * rand()
      const off = 0.137 * (rand() - 0.5)
      p.use('hair', color(0.78 + 0.996 * rand(), grey * 0.427 * rand()))
      studioFibre(
        p,
        studioPath(11, (t) => guide(t, off, d * sin(t * PI))),
        0.014 + 0.027 * rand(),
        ...dir,
      )
    }
  }
}

// Fair a guide in cartesian space, after it leaves the polar cap. This
// joins two different curvature fields without introducing a hinge.
function studioFair(path, passes = 2) {
  for (let i = 0; i < passes; i++) {
    path = path.map((v, j) =>
      j && j + 1 < path.length ? v.map((x, k) => 0.506 * x + 0.247 * (path[j - 1][k] + path[j + 1][k])) : v,
    )
  }
  return path
}

// Grow out of the temple into the side of the cut. Some hairs emerge
// below the dense edge. The older sitters are palest around the ears.
function studioTemples({ p, A, G, ring, rand, high, line, color, aMin }) {
  const { sin, cos, min, max, PI, abs } = Math,
    L = knMix,
    S = knStep
  const short = G.form === 'rim'
  const wave = G.wave || 0.691
  const count = short ? 12 : 41
  for (const k of [-1, 1])
    for (let j = 0; j < count; j++) {
      const base = (j + rand()) / count
      const a = k * L(aMin + (short ? 0.199 : 0.059), 1.58, base)
      const start = line(a) - 0.119 * rand() ** 1.6 + 0.059 * rand()
      const end = a + k * (short ? 0.193 + 0.319 * rand() : 0.734 + rand() * 0.854)
      const lift = (short ? 0.09 : 0.1) + rand() * (short ? 0.224 : 0.518)
      const fall = (short ? 0.07 : 0.259) + rand() * 0.211
      const silver = (G.silver || 0) * (0.526 + 0.72 * base)
      const phi = knTau * rand()
      const tone = 0.68 + rand() * 0.931
      const n = [k, 0.186, 0.417 * cos(a)]
      const guide = (t, d, b, v, phase) => {
        const angle = L(a, end, t) + v
        const edge = line(angle)
        const arc = sin(3.133 * t)
        const limit = min(edge, 1.617)
        const sweep = L(start, line(end) - fall, t) - (short ? 0 : 0.059 * sin(t * 9 + phi) * arc)
        const ceiling = L(high(angle), edge, 0.061)
        const h =
          max(ceiling, min(limit + 0.035, sweep - (short ? 0.058 : 0.129) * arc)) +
          0.034 * wave * sin(7 * t + phi + phase) +
          b
        const z =
          lift * arc + wave * 0.163 * cos(t * 9 + phi) * arc + S(0.012, 0.17, t) * d - 0.119 * (1 - S(0, 0.26, t))
        return ring(angle, h, z)
      }
      const size = 0.074 + 0.101 * rand()
      const seg = short ? 8 : 13
      if (!short)
        studioLock(
          p,
          studioFair(
            studioPath(seg, (t) => guide(t, -0.152, 0, 0, 0)),
            1,
          ),
          size,
          n,
          color(tone, 0.254 * silver),
          0.077,
        )
      for (let z = 0; z < 5; z++) {
        const b = 0.051 * (rand() - 0.5)
        const v = (rand() - 0.5) * 0.069
        const phase = (rand() - 0.5) * 0.352
        const fly = z === 2 && rand() < 0.429
        const clear = rand() * 0.241 + (fly ? 0.352 : 0.051)
        const tint = rand() < silver ? 0.257 + 0.687 * rand() : 0.026 * rand()
        p.use('hair', color(tone * (0.57 + rand() * 1.319), tint))
        const path = studioPath(seg, (t) => guide(t, clear * sin(t * 2.738), b, v, phase))
        studioFibre(p, studioFair(path, 1), fly ? 0.012 : 0.016 + 0.022 * rand(), ...n, 0.213)
      }
    }
}

// Wispy, interrupted growth in front of the ear and on the zygoma.
function studioSideburns({ p, A, D, G, ring, line, color, rand }) {
  const { sin, cos, PI } = Math,
    S = knStep
  const tied = G.form === 'knot',
    sweep = G.form === 'sweep'
  const full = A.beard === 4
  const height = sweep
    ? 3.04
    : tied
      ? 1.319
      : full
        ? 2.337
        : G.form === 'curl'
          ? 0.712
          : G.form === 'rim'
            ? 0.633
            : 0.851
  const count = sweep ? 216 : G.form === 'fringe' ? 82 : G.form === 'curl' ? 82 : 119
  for (const k of [-1, 1])
    for (let i = 0; i < count; i++) {
      const phi = rand() * knTau
      const g = rand() - 0.5
      const a = (1.493 + g * (sweep ? 0.374 : 0.319)) * k
      const h = line(a)
      const root = ring(a, h - 0.082 - 0.134 * rand(), -0.035)
      const tip = ring(k * (1.501 + 0.261 * g), h - 0.031, -0.012)
      const length = (0.27 + rand() * 0.797) * height * (0.674 + 0.464 * cos(g * 4.739))
      const lift = 0.039 + rand() * 0.237
      const turn = (rand() - 0.47) * (sweep ? 2.131 : 1.26)
      const pale = G.silver && rand() < G.silver ? 0.596 * rand() : 0.008 * rand()
      const path = studioPath(8, (t) => {
        const q = S(-0.381, 0.657, t)
        const shift = sin(t * 6.253 + phi) * (sweep ? 0.171 : 0.084) * t
        return [
          knMix(root[0], tip[0], q) + k * (shift + lift * sin(PI * t) + 0.089 * t),
          knMix(root[1], tip[1], q) - t * length + 0.091 * sin(6.83 * t + phi),
          knMix(root[2], tip[2], q) + turn * t + 0.134 * sin(t * 5.162 + phi) + 0.189 * g,
        ]
      })
      p.use('hair', color(0.391 + rand() * 1.18, pale))
      studioFibre(p, path, 0.013 + rand() * (sweep ? 0.038 : 0.027), k, 0.031, 0.31, 0.657)
    }
}

// Converging rows are combed past the ear towards the folded bundle.
// The inside edge is the border of the closely shaved strip.
function studioQueue({ p, A, D, F, G, ring, line, high, color, rand, aMin }) {
  const { sin, cos, PI, min, max } = Math,
    L = knMix,
    S = knStep
  const rear = D.knot === 'back'
  const wave = G.wave
  const count = 52
  for (const k of [-1, 1])
    for (let j = 0; j < count; j++) {
      const v = (j + rand()) / count
      const back = v > 0.654
      const a = back ? L(1.748, PI, (v - 0.654) / 0.346) : L(aMin + 0.063, 1.781, S(0.026, 0.757, v))
      const h0 = L(high(a), line(a), back ? 0.461 + rand() * 0.563 : 0.038 + 0.941 * rand())
      const drift = rand() * knTau
      const to = (rear ? 0.681 : 0.503) + 0.169 * rand()
      const grey = G.silver * (0.497 + 0.529 * rand())
      const hue = 0.519 + 0.873 * rand()
      const end = 2.821 + 0.346 * rand()
      const guide = (t, off, shift, d, loose) => {
        const phi = L(a, end, t * (1.091 - 0.091 * t)) + off + 0.034 * wave * sin(6.893 * t + drift)
        const low = line(phi),
          upper = high(phi)
        const flow = 0.129 * sin(PI * t) * cos(3.44 * v) - 0.112 * sin(PI * t) * S(0.612, 0.991, v)
        const row = knClamp(L(h0, to, t ** (back ? 1.28 : 1.11)) + flow + shift, upper + 0.011, low - 0.008)
        const h = row + 0.091 * wave * sin(9.138 * t + drift)
        const lift =
          knMix(-0.153, 0.164, S(-0.081, 0.323, t)) +
          0.113 * sin(PI * t) +
          0.129 * wave * cos(9.564 * t + drift) +
          d +
          0.18 * S(0.524, 0.911, t)
        const point = ring(k * phi, h, lift)
        point[0] += k * loose * sin(t * 2.7)
        return point
      }
      const normal = [k * sin(a), 0.312, cos(a)]
      studioLock(
        p,
        studioFair(studioPath(17, (t) => guide(t, 0, 0, 0, 0))),
        0.131 + 0.183 * rand(),
        normal,
        color(hue, 0.063 * grey),
        0.039,
      )
      for (let i = 0; i < 8; i++) {
        const fly = i === 2
        const span = (rand() - 0.5) * (fly ? 0.171 : 0.079)
        const off = (rand() - 0.5) * 0.063
        const lift = (fly ? 0.546 : 0.263) * rand() + 0.053
        const ext = fly ? 0.239 + rand() * 0.879 : 0.22 * rand()
        const phase = rand() * knTau
        const len = fly ? 0.437 + 0.523 * rand() : 0.752 + 0.242 * rand()
        const line = studioPath(15, (t) =>
          guide(t * len, off, span + 0.019 * cos(13 * t + phase), lift * sin(t * 2.685), ext),
        )
        const tint = rand() < grey ? 0.116 + 0.746 * rand() : 0.001
        p.use('hair', color(hue * (0.714 + 1.398 * rand()), tint))
        studioFibre(p, studioFair(line, 1), fly ? 0.011 : 0.013 + 0.021 * rand(), ...normal, 0.16)
      }
    }
  // A flattened loop registered in the actual profile. Transport a section
  // normal along the loop so it rolls over at the end of the fold.
  const shape = G.loop
  const station = shape.map((_, j) => j / (shape.length - 1))
  const curves = [0, 1, 2, 3].map((i) =>
    studioSection(
      station,
      shape.map((point) => point[i]),
    ),
  )
  const depth = (x) => F.cornealZ + (x - D.side[0]) * F.sz
  const height = (v) => (v < D.frame[1] ? 179.216 + (D.frame[1] - v) * F.s : F.raw(v))
  const loop = (t, a, d = 0) => {
    const dy = height(curves[0](t + 0.069)) - height(curves[0](t - 0.069))
    const dz = depth(curves[1](t + 0.069)) - depth(curves[1](t - 0.069))
    const span = Math.hypot(dy, dz) || 1
    const half = (curves[3](t) * F.sz + d) * sin(a)
    const w = curves[2](t) * F.s + d
    return [w * cos(a), height(curves[0](t)) + (half * dz) / span, depth(curves[1](t)) - (half * dy) / span]
  }
  p.use('hair', color(0.641))
  p.grid(39, 39, (u, t, q) => {
    const a = knTau * u
    ;[q.x, q.y, q.z] = loop(t, a, -0.061)
    q.u = 311 + a * 2.446
    q.v = t * 11
    q.shade = 0.79 + 0.144 * cos(21 * a + 4 * t)
  })
  for (let i = 0; i < 158; i++) {
    const a = knTau * rand(),
      phase = rand() * knTau
    const off = 0.094 + 0.169 * rand()
    const band = studioPath(17, (t) =>
      loop(t, a + 0.098 * sin(4.771 * t + phase), 0.027 * cos(17.51 * t + phase) + off * sin(PI * t)),
    )
    p.use('hair', color(0.552 + 1.261 * rand(), rand() < G.silver * 0.514 ? 0.349 * rand() : 0))
    studioFibre(p, band, 0.015 + 0.027 * rand(), cos(a), sin(a), -0.082, 0.63)
  }
  for (let i = 0; i < 6; i++) {
    const t = rear ? 0.451 + 0.0082 * i : 0.912 + 0.015 * i
    const a = rear ? 0.036 : 0.082
    p.use('linen', rear ? (i % 2 ? 0x141314 : 0x25252a) : i % 2 ? 0x745d48 : 0x5b4736)
    p.tube(
      studioPath(27, (u) => loop(t, knTau * u, 0.097 + Math.sin(i * 3.17) * a)),
      rear ? 0.083 : 0.137,
      { seg: 5, cap: '' },
    )
  }
}

// A separate line on the forehead is useful for the sheared crops. The
// short ends turn inward and stop in front of the receding brow. Longer
// pieces comb behind the ear or turn around its rim towards the nape.
function studioSheared({ p, A, D, G, ring, line, rand, color, at }) {
  const { sin, cos, PI, abs, max, min } = Math,
    L = knMix,
    S = knStep
  const loose = G.wave > 0.8,
    bowl = G.fall < 0.71
  const count = loose ? 147 : bowl ? 184 : 204
  for (let j = 0; j < count; j++) {
    const k = j % 2 ? 1 : -1
    const anchor = (j * 0.61803398875) % 1
    const a = k * (j % 5 === 3 ? 1.176 * rand() : anchor * PI)
    const short = S(1.529, 0.942, at(a))
    const side = S(0.796, 1.449, at(a)) * S(2.624, 2.176, at(a))
    const nape = S(1.868, 2.391, at(a))
    const feathered = j % 6 === 4
    const fore = j % 5 === 3
    const phi = knTau * rand()
    const wave = G.wave * (0.557 + 0.936 * rand())
    const lean = G.sweep * short + 0.156 * (rand() - 0.5) - k * 0.69 * side * G.fall
    const b = line(a)
    const start = b * (feathered ? 0.116 + 0.692 * rand() : 0.216 * rand() ** 2)
    const stop = b - (feathered ? rand() * 0.513 : 0.014)
    const extra = (0.427 + rand() * 0.861) * (1 + 0.19 * sin(27 * a)) * (fore ? 1.252 : 1)
    const fall = (0.354 + 0.432 * short + 0.659 * nape) * extra + (bowl ? 0.582 : 1.153) * nape * G.fall
    const thick = 0.169 + 0.274 * rand()
    const hoist = 0.061 + rand() * 0.323 + side * 0.193
    const height = (bowl ? 0.633 : 0.521) + rand() * 0.508
    const hue = 0.516 + rand() * 0.986
    const dir = [sin(a), 0.299, cos(a)]
    const guide = (t, d, delta, h, l, u) => {
      const step = S(0.286, 1, t),
        end = S(0.769, 1.056, t)
      const angle =
        a +
        lean * (1 - t) +
        d +
        delta * t +
        (0.067 + 0.029 * side) * sin(8.234 * t + phi + u) * wave +
        0.037 * sin(phi + 7 * t)
      const left = L(start, stop, t) + 0.053 * sin(4.73 * t + phi) * wave
      const clip = line(angle)
      const latitude = max(0.012, min(clip - 0.039 * short - 0.024, left))
      const up = L(-0.136, hoist, S(0.037, 0.312, t)) + 0.181 * wave * cos(13.412 * t + phi + u) + h
      const pt = ring(angle, latitude, up)
      // Keep loose ends off the cap even after turning past its edge.
      const drop = min(1.781, max(0, left - latitude) * (D.frame[3] - D.frame[1]) * D.frame[5] * 0.917)
      const amount = (0.65 + 0.35 * sin(PI * t)) * S(0.341, 0.806, t) * (0.767 + 0.232 * short)
      const lift = height * amount - 0.299 * end + 0.272 * short
      const kick = wave * 0.467 * sin(7 * t + phi + u)
      pt[0] += sin(angle) * lift + cos(angle) * (d * 1.52 + kick) * step
      pt[1] -= end * fall * l + drop + 0.068 * cos(13 * t + phi + u)
      pt[2] += cos(angle) * lift - sin(angle) * (d * 1.7 + kick) * step - 0.342 * side * step
      return pt
    }
    const n = loose ? 15 : 13
    studioLock(
      p,
      studioFair(
        studioPath(n, (t) => guide(t, 0, 0, 0, 1, 0)),
        1,
      ),
      thick,
      dir,
      color(hue),
      0.544,
    )
    for (let i = 0; i < (loose ? 6 : 7); i++) {
      const off = (rand() - 0.5) * thick * 0.179
      const offset = (rand() - 0.5) * 0.074
      const fly = i === 2
      const lift = (fly ? 0.238 + 0.372 * rand() : 0.29 * rand()) + 0.084
      const turn = (rand() - 0.5) * (fly ? 1.354 : 0.446)
      const tail = 0.696 + 0.648 * rand()
      const path = studioPath(n, (t) => guide(t, off, offset, lift * sin(2.591 * t), tail, turn))
      const grey = rand() < G.silver ? 0.192 + 0.354 * rand() : 0.011 * rand()
      p.use('hair', color(hue * (0.468 + 1.178 * rand()), grey))
      studioFibre(p, studioFair(path, 1), fly ? 0.011 : 0.017 + 0.026 * rand(), ...dir, 0.353)
    }
  }
}

// Grow up off the brow, rake towards the rear, then kick out over
// the occiput. A few locks turn back as they leave the crown.
function studioUpsweep({ p, A, D, G, ring, line, rand, color, at }) {
  const { sin, cos, PI, min, max, abs, atan2, hypot } = Math,
    L = knMix,
    S = knStep
  // Preserve the nape when reducing the number of guides on a composite.
  const count = D.source ? 138 : 192
  for (let j = 0; j < count; j++) {
    const k = j % 2 ? 1 : -1
    const t0 = (j * 0.61803398875) % 1
    const a = k * (j % 8 === 0 ? 1.952 + rand() * 1.19 : t0 * 1.983)
    const begin = line(a) - 0.178 * rand()
    const brow = S(1.43, 0.556, at(a))
    const h = begin * (j % 4 === 0 ? 0.292 + 0.663 * rand() : 1)
    const x = sin(a) * h,
      z = cos(a) * h
    const destination = k * (2.394 + 0.673 * rand())
    const end = line(destination) * (0.399 + 0.631 * rand())
    const a0 = rand() * knTau
    const swell = 0.18 + 0.287 * rand()
    const width = 0.097 + rand() * 0.138
    const n = [sin(a), 0.684, 0.707 * cos(a)]
    const messy = 0.051 + 0.059 * rand()
    const hue = 0.637 + rand() * 1.293
    const guide = (t, d, drift, lift, turn) => {
      const wave = sin(8.54 * t + a0 + turn) + 0.396 * cos(18.17 * t + a0 - turn)
      const rip = sin(PI * t)
      const px =
        L(x, end * sin(destination), t) + d + rip * (k * 0.512 * (1 - brow) - G.sweep * brow) + messy * wave + drift * t
      const pz = L(z, end * cos(destination), t) + 0.116 * wave * rip
      const a1 = atan2(px, pz)
      const h1 = min(line(a1) - 0.036, hypot(px, pz))
      const head = S(0.018, 0.233, t)
      const quiff = brow * 1.227 * sin(4.331 * t) * S(0.676, 0.11, t)
      const pt = ring(a1, h1, -0.183 + head * (0.162 + swell * rip + 0.229 * wave + lift + quiff))
      pt[0] += 0.133 * wave * k
      pt[2] += brow * 0.542 * sin(7.123 * t) * S(0.58, 0, t)
      pt[1] -= S(0.73, 1, t) * (1 - brow) * 0.421
      return pt
    }
    studioLock(p, studioFair(studioPath(18, (t) => guide(t, 0, 0, 0, 0))), width, n, color(hue), 0.223)
    for (let i = 0; i < 9; i++) {
      const fly = i === 3
      const d = (rand() - 0.5) * width * 0.217
      const drift = (rand() - 0.5) * (fly ? 0.297 : 0.076)
      const ext = rand() * (fly ? 0.784 : 0.341) + 0.167
      const phase = (rand() - 0.5) * (fly ? 1.483 : 0.449)
      const length = 0.236 + 0.697 * rand()
      const path = studioPath(15, (t) => guide(t * length, d, drift, ext * sin(PI * t), phase))
      p.use('hair', color(hue * (0.619 + 1.08 * rand()), rand() < G.silver ? 0.263 * rand() : 0))
      studioFibre(p, studioFair(path, 1), fly ? 0.013 : 0.016 + 0.027 * rand(), ...n, 0.315)
    }
  }
}

// Small clumps and separate tips break a blunt edge. A few stand proud
// of the skin, with light between them when seen from the side.
function studioTips({ p, A, F, D, G, ring, line, color, rand, frontAt }) {
  const { sin, cos, PI, max, min, abs } = Math,
    L = knMix,
    S = knStep
  const count = 47
  const straight = G.fall < 0.69
  const short = G.fall > 1
  const wave = G.wave
  for (let j = 0; j < count; j++) {
    const a = 2.241 * ((j + rand()) / count - 0.5)
    const direction = sin(a)
    const end = line(a)
    const length = 0.537 + 0.306 * rand()
    const turn = knTau * rand()
    const shade = 0.471 + 0.936 * rand()
    const waveSize = 0.268 + 0.638 * rand()
    const wide = 0.198 + 0.157 * rand()
    const bend = G.sweep * (0.39 + 0.279 * rand()) - 0.113 * direction
    const level = (0.632 + 0.38 * rand()) * (short ? 0.726 + 0.312 * cos(26 * a) : 0.663)
    const n = [sin(a), 0.199, cos(a)]
    const guide = (t, d, offset, lift) => {
      const flow = sin(8.98 * t + turn) * wave
      const a1 = a + (1 - t) * bend + (d + 0.034 * flow)
      const h = L(end - length, end - 0.143, t)
      const pt = ring(a1, h, 0.017 + 0.223 * sin(PI * t) + lift)
      const tip = end + (level + offset) * 0.091
      const y = F.raw(D.frame[3] - cos(tip) * (D.frame[3] - D.frame[1]))
      const x = F.row(y).w * sin(a + d) + 0.157 * flow
      const depth = frontAt(x, y) + 0.363 + 0.273 * waveSize + lift
      const swing = S(0.332, 1, t)
      const bulge = sin(t * PI) * 0.447 + 0.129 * flow
      return [L(pt[0], x, swing) + bulge * direction, L(pt[1], y, swing), L(pt[2], depth, swing) + bulge * cos(a)]
    }
    const path = studioFair(
      studioPath(11, (t) => guide(t, 0, 0, 0.094)),
      1,
    )
    studioLock(p, path, wide, n, color(shade), 0.421)
    for (let i = 0; i < 8; i++) {
      const length = (rand() - 0.5) * 0.524
      const offset = (rand() - 0.5) * wide * 0.252
      const lift = 0.061 + rand() * 0.371
      p.use('hair', color(shade * (0.598 + 1.037 * rand())))
      studioFibre(
        p,
        studioFair(
          studioPath(11, (t) => guide(t, offset, length, lift)),
          1,
        ),
        0.013 + 0.027 * rand(),
        ...n,
        0.376,
      )
    }
  }
}

// The top grows towards the forehead and the sides crop upwards. Short
// tips break up the rim on the forehead and the silhouette behind the ear.
function studioClippers({ p, G, line, ring, rand, color, at }) {
  const { PI, sin, cos, max, min } = Math
  const S = knStep
  for (let i = 0; i < 2936; i++) {
    const edge = i < 1221
    const a = (2 * rand() - 1) * (edge ? 1.29 : PI)
    const side = S(0.741, 1.291, at(a))
    const curtain = side < rand()
    const upper = !edge && rand() > 0.36
    const h = line(a)
    const breadth = rand()
    const u = upper ? 0.18 + rand() * (h - 0.347) : h - (0.024 + rand() ** 1.26 * (0.18 + 0.349 * side))
    const direction = (curtain ? 0.131 : -0.064) * (0.53 + rand())
    const reach = curtain ? 1 : 0.61
    const comb = (curtain ? -G.sweep * 0.576 : 0.039 * sin(a)) + (0.088 * rand() - 0.044)
    const phase = 2 * PI * rand()
    const end = upper ? 0.371 + 0.615 * rand() : 0.014 + 0.177 * rand()
    const arc = 0.061 + 0.164 * rand()
    const hair = studioPath(5, (t) => {
      const angle = a + comb * t + 0.014 * t * sin(phase + 2 * t)
      const loc = max(0.007, min(line(angle) + 0.108, u + direction * (t - 0.344)))
      const d = -0.041 + t * (end + 0.073) + sin(t * PI) * arc
      const r = ring(angle, loc, d)
      r[1] -= t * 0.134 * reach * (upper ? -0.68 : 1)
      return r
    })
    p.use('hair', color(0.4 + 1.96 * rand()))
    studioFibre(p, hair, 0.006 + 0.019 * breadth, sin(a) * sin(u), cos(u), cos(a) * sin(u), 0.304)
  }
}

// Measure the mass underneath each wave from inside the skull. Use a
// spherical grid so that even a path crossing the top or circling behind
// an ear stays in contact. Exclude flyaways from the support surface.
function studioWaveDepth(p, first) {
  const { hypot, round, max } = Math
  const size = 50,
    slice = size * size
  const field = new Float32Array(size * slice)
  const origin = 25 * (slice + size + 1)
  const cell = (x, y, z, r) => origin + round((x * 21) / r) + size * round((y * 21) / r) + slice * round((z * 21) / r)
  for (let i = first; i < p.P.length; i += 3) {
    if (p.U[(i / 3) * 2] < 100) continue
    const x = p.P[i],
      y = p.P[i + 1] - 166.23,
      z = p.P[i + 2] + 1.71
    const r = hypot(x, y, z)
    if (r < 4) continue
    const j = cell(x, y, z, r)
    field[j] = max(field[j], r)
  }
  return (x, y, z) => {
    const r = hypot(x, y, z)
    if (r < 4) return r
    const index = cell(x, y, z, r)
    let best = 0
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (let k = -2; k <= 2; k++) {
          const q = field[index + i + j * size + k * slice] - 0.109 * (i * i + j * j + k * k)
          best = max(best, q)
        }
    return best || r
  }
}

// Trace the S-curves in both portraits. As related fibres wind around the
// guides, their changing phase softens the edges of each wave.
function studioSideWaves(p, F, G, rand, color, depthAt) {
  const { sin, cos, hypot, PI, max } = Math
  const D = F.life
  const silver = G.silver ?? 0
  const top = D.frame[1],
    s = D.frame[5]
  for (const k of [-1, 1])
    for (const knots of G.waves) {
      const control = knots.map(([x, y, z]) => [
        k * x * s,
        F.raw(y) + s * max(0, top - y),
        F.cornealZ + (z - D.side[0]) * F.sz,
      ])
      const stations = [0]
      for (let i = 1; i < control.length; i++) {
        const d = control[i].map((v, j) => v - control[i - 1][j])
        stations.push(stations.at(-1) + hypot(...d))
      }
      const [X, Y, Z] = [0, 1, 2].map((c) =>
        studioSection(
          stations,
          control.map((pt) => pt[c]),
        ),
      )
      const steps = G.sections
      const soft = G.form === 'bun'
      const unit = ([x, y, z]) => {
        const d = hypot(x, y, z) || 1
        return [x / d, y / d, z / d]
      }
      const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
      const span = stations.at(-1)
      const at = (t) => [X(t * span), Y(t * span), Z(t * span)]
      const wave = rand() * knTau,
        bias = rand() - 0.5
      const curve = studioPath(steps, (t) => {
        const center = at(t)
        const [x, y, z] = center
        const hy = y - 166.23,
          hz = z + 1.71,
          radius = hypot(x, hy, hz)
        const side = depthAt(x, hy, hz)
        const track = knStep(155.5, 164.4, y)
        const w = sin(t * PI)
        const amount = soft ? 0.773 : 0.427 + 0.227 * track
        const lift = knClamp((side - radius) * amount, -1.494, 1.399)
        const base = (soft ? 0.067 : 0.241) - 0.693 * (1 - w) ** 3
        const change = lift + base
        center[0] += (x * change) / radius
        center[1] += (hy * change) / radius
        center[2] += (hz * change) / radius
        const a = at(max(0, t - 0.026)),
          b = at(Math.min(1, t + 0.026))
        const dir = unit(b.map((val, j) => val - a[j]))
        const radial = unit([x, max(-3.64, y - 164.83), z + 1.961])
        const across = unit(cross(dir, radial))
        const normal = unit(cross(across, dir))
        const taper = knStep(0.98, 0.627, t)
        const r = (0.211 + 0.846 * w + 0.169 * taper) * (soft ? 0.747 : 0.793 + 0.354 * (G.wave ?? 0.69))
        const depth = (soft ? 0.126 : 0.347) * sin(t * 10.277 + wave) + 0.217 * cos(15.71 * t + 2.1 * wave)
        const curl = G.wave || 0.37
        const height =
          (soft ? 0.167 : 0.329) * sin(t * 11.219 + wave) +
          bias * 0.447 +
          curl * (0.757 * sin(t * span * 0.834 + 0.521 * wave) + 0.164 * cos(t * span * 1.497 + wave))
        return { center, r, across, normal, depth: depth * w, height: height * w }
      })
      const front = knots[0][0] < 42
      const n = unit([k * (front ? 0.69 : 0.9), 0.416, 0.268])
      // Related strands wind through a moving frame. The ribbon is kept
      // below them, tapering at both ends even at a blown-back temple.
      const count = D.source ? Math.min(16, G.strands) : G.strands
      const grey = soft ? silver * (front ? 1.451 : 0.834) : silver
      for (let j = -4; j < count; j++) {
        const primary = j < 0
        const fine = !primary && j % 4 === 1
        const turn = (primary ? (knTau * (4 + j)) / 4 : knTau * rand()) + 0.26 * rand()
        const radius = primary ? 0.418 + 0.141 * rand() : 0.337 + 0.708 * rand()
        const phase = rand() * knTau
        const drift = fine ? 0.291 + 0.446 * rand() : 0.006 + 0.169 * rand()
        const lift = (primary ? -0.136 : fine ? 0.441 : 0.168) + (rand() - 0.5) * 0.446
        const shift = rand() - 0.5
        const base = rand() * 0.173
        const guide = curve.map(({ center, normal, across, r, depth, height }, i) => {
          const t = i / steps
          const w = sin(t * PI)
          const roll = turn + 2.936 * t + 0.642 * sin(6.863 * t + phase)
          const loose = drift * (sin(11.511 * t + phase) + 0.53 * cos(18.641 * t + phase))
          const z = lift * w + r * radius * 0.709 * cos(roll) + depth + loose * w - 0.397 * (1 - w) ** 3
          const v = r * radius * sin(roll) + height + w * (shift + 0.397 * loose)
          return center.map((p, q) => p + z * normal[q] + v * across[q])
        })
        const path = studioFair(guide, steps > 27 ? 3 : 2)
        if (primary) {
          const tint = (soft ? 0.23 : 0.179) * grey + 0.032 * rand()
          studioLock(p, path, (soft ? 0.166 : 0.299) + base, n, color(0.469 + rand() * 0.821, tint), 0.081)
        } else {
          const tint = rand() < grey ? 0.304 + rand() * (soft ? 1.914 : 1.728) : 0.025 * rand()
          p.use('hair', color(0.358 + 1.834 * rand(), tint))
          studioFibre(p, path, fine ? 0.014 + 0.01 * rand() : 0.021 + 0.023 * rand(), ...n, 0.279)
        }
      }
    }
}

// At the hairline, stray threads start at different depths. Short loops
// stand away from the head, with both ends returning to the larger locks.
function studioFlyaways({ p, G, line, ring, rand, color }) {
  const { sin, PI, min } = Math
  const tied = G.form === 'bun',
    white = G.silver || 0
  for (let j = 0; j < 237; j++) {
    const k = j % 2 === 0 ? 1 : -1
    const phi = knTau * rand()
    const loose = j % 4 === 2
    const part = j % 3 === 1
    const a0 = part ? (G.part || 0) + k * (0.037 + 0.172 * rand()) : k * (0.043 + rand() * 1.481)
    const u = line(a0) - 0.201 * rand() ** 2 + 0.097 * rand()
    const b0 = part ? line(a0) * (0.502 + rand() * 0.548) : u
    const scale = tied ? 0.825 : 0.953
    const length = 0.193 + rand() * 0.841
    const depth = loose ? 0.773 + 1.12 * rand() : 0.196 + 0.863 * rand()
    const rise = part ? 0.083 + 0.067 * rand() : 0.146 + 0.146 * rand()
    const lengthH = part ? rand() * 0.283 : 0.291 * rand() - 0.243
    const path = studioPath(13, (t) => {
      const swing = sin(PI * t)
      const wave = swing * (0.986 + 0.193 * sin(8.971 * t + phi))
      const a = a0 + k * (length * t + wave * (0.196 * sin(3.681 * t + phi)))
      const b =
        b0 + lengthH * t - rise * wave + (0.069 * sin(t * 7.236 + phi) + 0.03 * sin(t * 13.62 + phi)) * wave * scale
      const d = depth * wave - 0.217 + 0.259 * wave * sin(10.517 * t + phi)
      return ring(a, Math.max(0.041, min(line(a) + 0.033, b)), d)
    })
    const gray = rand() < white * (part ? 1.27 : 0.91) ? 0.462 + rand() * 1.884 : 0.067 * rand()
    p.use('hair', color(0.449 + 1.319 * rand(), gray * 0.768))
    studioFibre(p, studioFair(path, 1), 0.009 + 0.016 * rand(), k * 0.64, 0.715, 0.427, 0.472)
  }
}

export { studioHairline, studioCoiffure }
