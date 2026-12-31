import { knCol, knClamp, knMix, knStep, knRand, knTau, studioPath } from './math.mjs'
import { studioContact, studioSkinNormals } from './contact.mjs'
import { studioFibre, studioPepper, studioWhiskerShade } from './barber.mjs'
import { studioSection, studioNeckSections } from '../fit/section.mjs'

// Use the profile measurements as a scaffold, including the two points
// where the helix curls into the concha. Roll the back into the mastoid.
// The interiors below are relief in bone space and remain in a bare cast.
function studioAuricle(p, A, k, row, hidden) {
  const F = A.form,
    D = F.life
  const { sin, cos, min, max, abs, exp, sqrt } = Math
  const S = knStep,
    L = knMix
  const [roll, lobe, slant, shell, worn = 0] = D.pinna
  const [curl, rimMass, lowerFold, free] = D.cartilage
  const [hx, hy, bx, by, lx, ly, tx, ty, cx, cy, ax, bulb] = D.shell
  const h = ly - hy,
    b = (by - hy) / h,
    t = (ty - hy) / h,
    c = (cy - hy) / h
  const flare = D.ear[4]
  const spread = studioSection([0.123, 0.493, 0.855], D.splay.slice(k < 0 ? 0 : 3, k < 0 ? 3 : 6))
  const section = (stations, values) => studioSection(stations, values)
  const median = section([0, b, t + 0.134, 0.911, 1], [hx, L(bx, tx, 0.568), L(ax, tx, 0.735), lx - 0.086 * bulb, lx])
  // Squared breadth gives the ends a horizontal tangent and lets the
  // narrow fold above the lobule change direction without a hard corner.
  const radius = (stops, side) =>
    section(
      stops,
      side.map((x, i) => (x - median(stops[i])) ** 2),
    )
  const back = radius(
    [0, 0.158, b, 0.601, 0.794, 0.923, 1],
    [hx, L(hx, bx, 0.932), bx, L(bx, ax, 0.179), L(bx, lx, 0.399), lx - 0.611 * bulb, lx],
  )
  const fore = radius(
    [0, 0.093, 0.181, t, 0.73, 0.917, 1],
    [
      hx,
      L(hx, cx, 0.778) + 0.297 * bulb,
      cx + 0.437 * bulb,
      tx + 0.842 * bulb,
      tx + 0.756 * bulb,
      lx + (0.396 + 0.111 * lobe) * bulb,
      lx,
    ],
  )
  const seat = (y) => F.raw(D.frame[3] + ((y - D.side[1]) * F.sz) / F.s)
  const axis = row(seat(ty)).w
  // Coordinates of the antihelix and the two crura are measured in
  // fractions of total height, so short and pendulous ears differ.
  const A0 = (ax - tx) / h,
    C0 = (cx - tx) / h,
    B0 = (bx - tx) / h
  const high = L(c, t, 0.122),
    forkX = A0 + 0.068
  const g = (x, w) => exp(-((x / w) ** 2))
  const n = hidden ? 22 : 32
  const local = (s, j, q) => {
    const turn = knClamp((j - n) / 5)
    const r =
      j > n ? 1 - 0.272 * turn * turn : j > n - 3 ? 1 - 0.098 * ((n - j) / 3) ** 1.76 : 0.0001 + (0.9019 * j) / (n - 3)
    const u = r * sin(s * knTau),
      v = r * cos(s * knTau),
      w = 0.5 - 0.5 * v
    const V = hy + w * h
    const U = median(w) - u * sqrt(max(0, u > 0 ? back(w) : fore(w)) / max(0.000001, 1 - v * v))
    const x = (U - tx) / h
    // Front and side studies have slightly different head pitch. Split
    // the discrepancy at the two free edges, away from the attachment.
    const edgeY = knMix(D.ear[0], D.ear[1], w)
    const y = L(seat(V), F.raw(edgeY), 0.387) + k * 0.047 * u
    const z = F.cornealZ + (U - D.side[0]) * F.sz
    const R = row(y)
    const base = R.w * sqrt(max(0.01, 1 - ((z - R.cz) / (z < R.cz ? R.back : R.front)) ** 2))
    const lower = S(0.579, 0.986, w)
    const lowerRim = S(0.72, 0.986, w)
    const roundness = S(0.583, 0.882, w) * S(1.08, 0.918, w)
    const ridge = (a, b, c, d, sz) => {
      const dx = c - a,
        dy = d - b
      const f = knClamp(((x - a) * dx + (w - b) * dy) / (dx * dx + dy * dy))
      return exp(-(((x - a - f * dx) ** 2 + (w - b - f * dy) ** 2) / sz ** 2))
    }
    // A curled upper rim can thin out lower down, or thicken from
    // scarring. Do not give the concha a raised ring of constant width.
    const topTurn = S(0.04, 0.39, w)
    const depth = L(curl, rimMass, topTurn)
    const rimCentre = 0.902 - 0.037 * depth - 0.028 * (1 - topTurn)
    const helix =
      g(r - rimCentre, 0.079 + 0.105 * depth + 0.034 * topTurn) *
      S(-0.692, -0.145, u + v * 0.966) *
      S(0.923, 0.685 - 0.053 * free, w)
    const groove =
      g(r - rimCentre + 0.128 + 0.092 * depth, 0.074 + 0.046 * roll) * S(-0.59, 0.42, u + 0.71 * v) * S(0.801, 0.57, w)
    // Glide around the bowl from the intertragic notch to the top fork.
    const stem = max(
      ridge(-0.092, t + 0.197, A0 + 0.057, t + 0.121, 0.041 + 0.033 * lowerFold),
      ridge(A0 + 0.057, t + 0.121, A0, t - 0.021, 0.066 + 0.021 * worn),
      ridge(A0, t - 0.021, forkX, high, 0.096 + 0.061 * worn),
    )
    // The two branches share one base. Adding their heights there
    // produces a spike in front view, particularly on prominent ears.
    const upper = max(
      ridge(forkX, high, B0 * 0.624, 0.154, 0.085 + 0.025 * roll),
      ridge(forkX, high, C0 - 0.041, c - 0.066, 0.045 + 0.017 * roll),
    )
    const fork = stem + upper - stem * upper
    const crus = max(ridge(0.068, t - 0.164, C0, c, 0.053), ridge(C0, c, A0 + 0.111, t - 0.041, 0.044))
    const inlet = g(x - C0 - 0.024, 0.052) * g(w - c - 0.052, 0.096)
    const fold = g(x - C0 + 0.089, 0.082) * g(w - c + 0.113, 0.059)
    const tragus = ridge(0.045, t - 0.041, 0.053, t + 0.072, 0.063 + roll * 0.009)
    const antitragus = ridge(-0.134, t + 0.192, -0.029, t + 0.185, 0.044 + 0.012 * lowerFold)
    const notch = g(x - 0.034, 0.052) * g(w - t - 0.144, 0.041)
    const concha = g(x - 0.478 * A0, -0.433 * A0) * g(w - t - 0.064, 0.108)
    const canal = g(x + 0.017, 0.041) * g(w - t + 0.006, 0.052)
    const foundation = g(w - 0.806, 0.066 + 0.011 * rimMass) * g(x + 0.149, 0.159)
    const lobuleFold = g(w - t - 0.255, 0.034) * g(x + 0.112, 0.12)
    const lobule = g(w - 0.848, 0.152) * g((U - lx) / bulb + 0.084, 0.571)
    const knot = g(x - A0 + 0.013, 0.168) * g(w - 0.371, 0.207)
    const swelling =
      worn *
      (0.647 * knot +
        0.206 * g(w - 0.718, 0.16) * g(x - A0, 0.19) +
        0.294 * g(x - C0 + 0.089, 0.162) * g(w - c + 0.059, 0.175))
    const foot = g(x - 0.073, 0.099) * g(w - t - 0.136, 0.146)
    const root = S(-0.047, 0.208, x) * S(0.046, 0.213, w) * S(1.076, 0.831 + 0.073 * (1 - free), w)
    // The front end of the upper helix rolls down into the cheek and
    // folds back over the opening. Ease the concave side into the temple.
    const lip = S(-0.319, 0.102, x) * S(0.362, 0.014, w)
    const arch = S(-0.267, 0.08, x) * S(0.462, 0.069, w)
    const outer = S(0.075, B0, x)
    const rise = (0.696 + 0.711 * flare) * (0.469 + 0.619 * outer) * (0.793 + 0.361 * slant) * (0.996 - 0.129 * lower)
    const seatX = L(base, axis, 0.537 + 0.087 * lower)
    const under = (0.166 + 0.087 * lower) * S(0.845, 1.02, r) + 0.131 * sin(turn * Math.PI)
    const foldHeight =
      (0.162 + 0.121 * depth + 0.118 * (1 - topTurn)) * helix -
      (0.092 - 0.075 * worn) * groove +
      (0.273 + 0.044 * lowerFold) * fork +
      swelling +
      0.173 * crus * (1 - 0.8 * fork) +
      (0.219 + 0.051 * roll) * tragus +
      (0.135 + 0.126 * lowerFold) * antitragus -
      (0.048 + 0.058 * lowerFold) * notch -
      0.123 * lobuleFold +
      0.045 * foundation -
      0.228 * inlet -
      0.102 * fold -
      0.143 * concha -
      0.176 * canal
    const out =
      0.061 + rise + shell * foldHeight + (0.153 + 0.207 * lobe) * lobule - (1.152 - 0.235 * foot) * root - under
    const rim = S(0.146, -0.374, x + 0.035) * (0.914 + 0.086 * r)
    const edge = spread(w) * rim
    // With the ear seen frontally the rim turns back into the cheek.
    // Roll the lower edge in to avoid a wedge below the concha.
    const pad = g(w - 0.822, 0.155) * (0.096 + 0.088 * lobe)
    const lap =
      0.261 * lowerRim +
      0.055 * roundness -
      0.061 * g(w - 0.527, 0.202) -
      (0.168 + 0.318 * lobe) * g(w - 0.896, 0.091) +
      0.201 * worn +
      0.086 * g(w - 0.647, 0.104)
    const tip = knClamp((U - lx) / bulb, -1, 1)
    const rollBack = S(-0.13, 0.961, turn)
    const tuck = S(-0.019, 0.132, x) * S(0.658, 0.921, w) * (0.228 + 0.157 * worn)
    q.x =
      k *
      L(seatX + out + edge + pad - lap - 0.023 * lobule - (0.408 + 0.264 * slant) * arch - tuck, base - 0.408, rollBack)
    q.z =
      z -
      0.118 * turn +
      0.118 * foldHeight -
      0.054 * tragus -
      0.102 * root +
      0.025 * sin(3 * s * knTau) * helix +
      (0.087 + 0.109 * free) * lowerRim
    q.z -= 0.028 * lower * S(0.611, 1, r) * S(0.34, -0.104, u)
    q.y =
      y -
      (0.105 + 0.136 * free) * lobule -
      (0.339 + 0.222 * curl) * lip -
      (0.118 + 0.062 * topTurn) * S(0.243, 0.012, w) +
      (0.067 + 0.24 * lower - (0.483 + 0.361 * curl) * S(0.31, 0.032, w)) * turn -
      0.054 * lowerRim * g(tip - 0.076, 0.476) -
      0.089 * helix +
      0.061 * stem +
      D.splay[6] * rim * (0.53 + 0.241 * lower) +
      (0.063 - 0.142 * lower) * g(r - 0.984, 0.108) +
      (0.174 + 0.093 * (1 - lobe)) * S(0.746, 0.974, w) * S(0.006, 0.171, x) -
      0.065 * u * u * S(0.67, 0.995, w) +
      0.186 * tip * tip * lowerRim +
      0.083 * S(0.77, 1, w) * turn * turn +
      0.101 * lowerRim
    q.u = 72 + 8 * (x + 0.75)
    q.v = 8 * w
    q.shade =
      0.869 +
      0.299 * swelling +
      0.172 * fork +
      0.145 * helix +
      0.246 * lobule +
      0.058 * tragus +
      0.216 * antitragus -
      0.047 * groove -
      0.111 * lobuleFold +
      0.047 * concha -
      0.344 * inlet -
      0.293 * fold -
      0.586 * canal -
      0.133 * notch -
      0.124 * turn
    q.ao = 0.981 - 0.224 * inlet - 0.091 * concha - 0.362 * canal - 0.12 * turn - 0.093 * foot - 0.058 * groove
  }
  p.use(
    'skin',
    A.skin.map((v, i) => v * [1.044, 0.882, 0.852][i]),
  )
  const steps = hidden ? 42 : 66,
    start = p.P.length / 3
  p.grid(steps, n + 5, (s, t, q, i, j) => local(s, j, q), { flip: k < 0 })
  // Round the transition over the outer helix and the free end of
  // the lobule. The centre of the bowl keeps the traced cartilage.
  const at = (i, j) => 3 * (start + j * (steps + 1) + ((i + steps) % steps))
  for (let pass = 0; pass < 7; pass++) {
    const old = p.P.slice(3 * start)
    for (let j = n - 8; j < n + 5; j++)
      for (let i = 0; i <= steps; i++) {
        const d = at(i, j) - 3 * start
        const tilt = 0.5 - 0.5 * cos((knTau * i) / steps)
        const rate = 0.477 * S(n - 8, n - 0.25, j) * (0.726 + 0.274 * tilt)
        for (let a = 0; a < 3; a++) {
          const across = old[at(i - 1, j) - 3 * start + a] + old[at(i + 1, j) - 3 * start + a]
          const away = old[at(i, j - 1) - 3 * start + a] + old[at(i, j + 1) - 3 * start + a]
          p.P[3 * (start + j * (steps + 1) + i) + a] = L(old[d + a], 0.19 * across + 0.31 * away, rate)
        }
      }
  }
  for (let i = start; i < p.P.length / 3; i++)
    p.X[3 * i + 2] = 1 - 0.631 * S(0.723, 1.076, Math.floor((i - start) / (steps + 1)) / n)
  studioEarSpread(p.P, start, F, k, n, steps)
}

// The visible outer margin of a rolled helix lies inside the boundary
// of the profile chart. Measure it after smoothing the return, then
// carry the correction through the free cartilage. Keep the root fixed.
function studioEarSpread(pos, start, F, sign, rings, steps) {
  const D = F.life
  const [top, low] = D.ear
  const stations = [0.09, 0.223, 0.38, 0.54, 0.692, 0.821, 0.914]
  const target = D.earEdge[+(sign > 0)]
  const width = steps + 1
  const heights = new Float32Array(pos.length / 3 - start)
  const edge = stations.map(() => 0)
  const x = (i) => sign * pos[3 * (start + i)]
  function scan(i, j) {
    const a = heights[i],
      b = heights[j]
    if (a === b) return
    for (let l = 0; l < stations.length; l++) {
      const t = (stations[l] - a) / (b - a)
      if (t >= 0 && t <= 1) edge[l] = Math.max(edge[l], knMix(x(i), x(j), t))
    }
  }
  for (let i = 0; i < heights.length; i++) {
    heights[i] = (F.screen(pos[3 * (start + i) + 1]) - top) / (low - top)
    if (i % width) scan(i, i - 1)
    if (i >= width) scan(i, i - width)
  }
  // About 0.3% magnification difference between cornea and outer
  // ear at the reference lens. Keep the drawn contour under hair.
  const residual = edge.map((v, i) => (target[i] === null || !v ? 0 : knClamp(0.1003 * target[i] - v, -0.876, 1.394)))
  const breadth = studioSection(stations, edge)
  const lift = studioSection(
    stations,
    residual.map((v, i) => 0.805 * v + 0.0975 * ((residual[i - 1] ?? v) + (residual[i + 1] ?? v))),
  )
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i],
      turn = Math.floor(i / width)
    const free = knStep(2.32, 0.15, breadth(h) - x(i)) * knStep(rings + 4, rings, turn)
    pos[3 * (start + i)] += sign * lift(h) * free
  }
}

// The neck originates at the mastoid, not at the centre of the mandible.
// Run the paired muscles from behind the ears to the medial clavicles.
// Only the standalone bust includes the flare down to the sternum.
function studioNeck(p, A, F) {
  const { cos, sin, abs, min, max, exp } = Math,
    L = knMix,
    S = knStep
  const g = (d, w) => exp(-((d / w) ** 2))
  const D = F.life
  const bust = p.bust
  const from = bust ? 118.1 : 144
  const thick = D.throat[3]
  const fit = studioNeckSections(D)
  const { back, spread } = fit
  const width = knClamp(fit.half, 4.65, 8.53)
  const chin = F.level[0]
  const pad = fit.depth(D.contour[16])
  const lean = D.tissue[2] * (1 - thick)
  const wind = knClamp(fit.wind, 2.54, pad - 1.512)
  const normal = F.level[3] - chin
  // Read the sagittal silhouette below the mental pad. The portion
  // above that line returns inside the moving mandible.
  const [padLow, a0, a1, a2, a3, a4, a5, a6] = D.underjaw
  const root = min(pad - 0.364, max(a0 + 0.245, min(padLow - 0.541, a0 + 0.483)))
  const joinDepth = min(pad - 0.476, root + 0.523)
  const sideFront = studioSection(
    [-9, -5.39, -2.56, 0.27, 2.68, 5.6, 9.7],
    [3.4, a5 + 0.111, a3 + 0.143, min(a3 + 1.381, a2 + 0.631), min(6.84, a2 + 1.706), 5.414, 4.06],
  )
  const front = studioSection(
    [-16, -10, -6.67, -5.39, -3.41, -2.56, -1.43, -0.69, -0.25, 0.146, 0.91, 2.68, 5.6, 9.7, 12],
    [
      5.58,
      L(3.614, a6, 0.371),
      a6,
      a5,
      a4,
      a3,
      a2,
      a1,
      a0,
      root,
      joinDepth,
      0.604 * joinDepth + 0.396 * 5.97,
      5.394,
      4.06,
      3.486,
    ],
  )
  const shape = studioSection(
    [-17, -13, -9, -5, -2, 0.3, 2.4, 5.4, 7.7, 12.5],
    [2.25, 1.65, 1.149, 1.007, 0.992, 0.986, 0.953, 0.86, 0.786, 0.56],
  )
  p.on((x, y) => (y < 152 ? [2, 3, S(146, 151, y)] : [3, 4, S(151, 156, y)])).use(
    'skin',
    A.skin.map((v, i) => v * Math.exp(0.01 * D.glaze[15][i])),
  )
  const first = p.P.length / 3,
    n = p.bust ? 72 : 54
  // Let a bust continue to the top of the chest and into the deltoid.
  // The shorter neck can sit inside an existing collar.
  const detail = bust ? 94 : 31
  const profile =
    bust &&
    studioSection([0, 0.142, 0.32, 0.603, 0.776, 1], [from, chin - 13, chin - 5, chin + 0.96, chin + 5, 163.137])
  const surface = (a, y, q = {}) => {
    const theta = abs(a)
    const tip = cos(a),
      side = sin(a)
    const h = y - chin
    const chest = S(-6.54, -14.51, h)
    const run = knClamp((y - 141.34) / 16.17)
    const cord = 0.153 + 1.571 * run + 0.031 * sin(2.473 * a) + 0.084 * lean
    const muscle = g(theta - cord, 0.172 + 0.127 * run) * g(h + 1.73, 8.7)
    const relief =
      (0.213 + 0.313 * lean - 0.167 * thick) * muscle -
      (0.117 + 0.216 * lean) * g(theta - cord - 0.387, 0.259) -
      (0.064 + 0.083 * lean) * g(theta - 0.346 - 0.067 * lean, 0.169)
    const larynx = (A.woman ? 0.021 : 0.037 + 0.146 * lean) * (1 - 0.861 * thick) * g(theta, 0.23) * g(h + 2.916, 1.236)
    const band =
      h -
      (0.746 + 0.334 * thick) * theta * theta -
      0.084 * sin(3 * a + 0.291) +
      0.143 * sin(3.73 * A.age + 5.076 * a - 0.734 * D.tissue[2]) +
      0.37 * (A.age - 0.489) +
      0.672 * (thick - 0.381)
    const pocket = g(theta, 1.021) * g(h + 0.826, 1.482)
    const tuck = thick * g(theta, 0.771) * g(band + 2.603, 0.284)
    const loose = knStep(0.489, 0.968, A.age)
    const crease =
      (0.011 + 0.041 * thick + 0.013 * loose) * g(band + 2.48, 0.211) +
      (0.008 + 0.022 * thick + 0.009 * loose) * g(band + 4.041, 0.186)
    const vertical =
      loose *
      (0.68 + 0.32 * lean) *
      g(h + 2.59, 3.72) *
      g(theta, 0.594) *
      (0.081 * cos(theta * 22.4 + 0.594 * sin(a * 6.97) + 0.17 * h) + 0.036 * cos(a * 42.619 - 0.194 * h))
    const slack =
      vertical +
      pocket * thick * 0.121 -
      0.058 * tuck -
      crease * g(theta, 0.818) +
      thick * 0.147 * g(theta - 0.482, 0.58) * g(band + 1.669, 0.678)
    const collar = bust ? 0 : S(152.83, 145.73, y)
    const slope = bust ? spread(h, theta) : 0
    const chestWall = bust ? S(-6.51, -19, h) : 0
    const shiftH = (0.696 + 0.418 * thick) * min(1.583, theta * theta) * g(h, 4.23)
    const slopeZ = L(front(h - shiftH), sideFront(h), S(0.167, 1.071, theta))
    // Roll under the jaw gradually. The hyoid and larynx no longer cast
    // a horizontal shadow across a slim neck as the key light turns.
    const soft = bust ? S(-7.61, -4.681, h) * S(0.08, -1.42, h) : 0
    const throat = L(
      slopeZ,
      0.5 * (front(h - shiftH - 0.603) + front(h - shiftH + 0.603)),
      soft * 0.617 * S(0.941, 0.024, theta),
    )
    const reach = L(L(throat, 3.97, collar), 10.66 + 0.64 * thick, chestWall)
    const spine = L(L(back(h), -7.117, collar), -12.93, chestWall)
    const middle = L(-1.312, (spine + wind) * 0.5, 0.831) - 0.215 * S(-2.471, 0.811, h)
    const r = L(middle - spine, reach - middle, S(-0.415, 0.628, tip))
    const mound = relief + larynx + slack - 0.574 * g(theta, 0.212) * chest
    const collarbone = 0.394 * g(h + 9.024 - 0.63 * theta, 0.66) * g(theta - 0.68, 0.533)
    const breadth =
      L(width * shape(bust ? max(-5, h) : h), 6.76, collar) + 0.461 * thick * g(h + 0.447, 1.967) * S(-0.24, 0.38, tip)
    q.x =
      side *
      (0.587 * mound +
        L(breadth, (A.woman ? 19.18 : 21.45) + 1.162 * thick, slope) +
        0.226 * S(2, -4.23, h) * g(theta - 1.48, 0.641))
    q.z = middle + tip * (r + mound) - (0.743 - 0.419 * thick) * S(-3.7, 0.727, h) * g(theta - 0.89, 0.41)
    if (bust)
      q.z +=
        collarbone -
        0.471 * g(theta, 0.177) * g(h + 8.827, 1.063) +
        1.14 * slope * tip * side * side -
        0.81 * slope * S(1.52, 2.68, theta) * side * side +
        (0.471 + 0.519 * lean) * g(h + 3.247, 3.675) * g(theta - 1.984, 0.469)
    // Tangency under the mastoid. The join sinks inside the head where
    // the neck pivots. This avoids the square step below a shaved scalp.
    const join = S(1.47, 2.81, theta) * S(0.282, 0.449, h / normal) * S(0.826, 0.601, h / normal)
    if (join > 0) {
      const Y = F.raw(D.frame[4] - (h - 0.13) / F.s)
      const R = F.row(Y)
      const boundary = R.cz - R.back * Math.sqrt(max(0.001, 1 - (q.x / R.w) ** 2))
      const gap = boundary - q.z
      const radius = 0.8
      q.z += join * (min(0, gap) - 0.25 * radius * max(0, 1 - abs(gap) / radius) ** 2)
    }
    q.y = y
    q.u = 158 + a * 6
    q.v = y - 136
    const shade =
      0.955 +
      (0.083 + 0.117 * lean) * muscle -
      0.146 * tuck -
      0.588 * crease -
      0.035 * chest * g(theta, 0.214) +
      0.243 * vertical
    const facing = bust && !p.study ? 0.227 * g(h - fit.hem(theta) + 0.076, 0.521) : 0
    q.shade = shade * (1 - S(-3.98, 0.517, h) * (0.054 + 0.149 * g(theta, 1.377))) * (1 - 0.059 * pocket) * (1 - facing)
    return q
  }
  p.grid(n, detail, (s, t, q) =>
    surface((s - 0.5) * knTau, bust ? profile(t) : L(from, 163.137, t + 0.071 * sin(t * knTau)), q),
  )
  F.rimIndices = [first, p.P.length / 3]
  const center = p.vert(0, from, -1.83, 0, 0, 0.569)
  for (let j = 1; j <= n; j++) p.I.push(center, first + j, first + j - 1)
  if (bust && !p.study) studioShirt(p, F, surface, from, fit.hem)
}

// The inner ends grow upward. Across the arch they turn and overlap the
// lower hairs. Strays are finer and greyer than those in the main bundle.
function studioBrowTufts(p, A, side, brow) {
  const rand = knRand(A.seed + side * 571)
  const D = A.form.life
  const depth = D.brows[+(side === 1)][6] * A.form.s
  const density = D.orbit[4]
  const count = Math.round(91 + knClamp((depth - 0.282) * 1.37) * 241 * density)
  const salt = knStep(0.551, 0.999, A.age)
  for (let j = 0; j < count; j++) {
    const s = rand() * 1.002 - 0.045
    const dir = knStep(0.029, 0.473, s)
    const long = (0.043 + rand() * 0.113) * (0.589 + 0.484 * dir)
    const above = dir * 0.45 > rand()
    const start = (above ? 0.795 : -0.05) + 0.799 * rand() - 0.263
    const rise = (above ? -0.352 : 0.549 - 0.276 * dir) * (0.517 + 0.706 * rand())
    const lift = 0.024 + 0.021 * rand()
    // Follow the brow as a smooth arc. The small irregularities on
    // its surface would otherwise make individual hairs kink sharply.
    const a = brow(s, start),
      b = brow(Math.min(1.017, s + long), start + rise)
    const m = brow(Math.min(1.017, s + long * 0.5), start + 0.5 * rise)
    const strand = studioPath(3, (t) => {
      const w = t * (1 - t)
      return [
        knMix(a[0], b[0], t) + 0.054 * side * w * (above ? -1 : 1),
        knMix(a[1], b[1], t) + (0.194 + 0.18 * dir) * w,
        knMix(a[2], b[2], t) + 0.009 + lift * t + w * (0.109 + 4 * m[2] - 2 * a[2] - 2 * b[2]),
      ]
    })
    const w =
      knClamp(depth, 0.614, 1) *
      (0.009 + 0.0147 * rand()) *
      (0.536 + 0.421 * density) *
      (0.206 + 0.692 * knStep(-0.072, 0.163, s) * knStep(1.016, 0.619, s))
    const hue = 0.601 + rand() * 0.824
    const pale = rand() < 0.476 * salt ? 0.052 + 0.092 * rand() : 0.0032
    p.use(
      'hair',
      A.hair.map((v, i) => hue * v + pale * [1, 0.93, 0.86][i]),
    )
    studioFibre(p, strand, w, 0.35 * side, 0.24, 0.95, 0.581)
  }
}

// The lashes turn forward as they leave the upper tarsus. Distribute
// individual hairs in fans. Keep the inner duct and the tear film clear.
function studioCilia(p, A, k, eyelid, dome) {
  const rand = knRand(A.seed + 551 * k)
  const { sin, cos } = Math
  const D = A.form.life
  const density = D.orbit[4]
  const [, , , reach, lift] = D.ocular
  const salt = D.tissue[0]
  const lean = (rand() - 0.5) * 0.612
  const phase = rand() * 19.48
  for (const top of [true, false]) {
    const count = top ? 55 : 27
    for (let i = 0; i < count; i++) {
      const u = knMix(-0.594, 0.978, (i + rand()) / count)
      const E = eyelid(k, u)
      const y = top ? E.top : E.bot
      const z = dome(E.x, y)
      // Short groups of hairs converge and then open into a fan,
      // sweeping laterally towards the temple. Work from the underside
      // of the rim so that each root remains within the folded lid.
      const fan = sin(43.914 * u + phase + 0.854 * cos(18.71 * u))
      const rake =
        0.419 + 0.61 * u + 0.218 * sin(12.77 * u + phase) + lean * (1 - u) + 0.164 * fan + (rand() - 0.5) * 0.371
      const arc = 0.41 + 0.526 * rand()
      const coverage = knStep(-0.688, 0.024, u) * knStep(1.021, 0.637, u)
      const length =
        (0.43 + 0.524 * coverage) *
        (0.574 + 0.479 * rand() + 0.106 * fan) *
        (top ? reach * 0.097 : 0.133 + 0.027 * reach)
      const height = top
        ? lift / reach + 0.459 * (rand() - 0.5) + 0.143 * sin(u * 7.13 + phase)
        : -0.793 + 0.303 * cos(u * 13.721 + phase)
      const sweep = 1 - 0.314 * u * rake
      const edge = 0.569 + 0.431 * coverage
      const line = studioPath(4, (t) => {
        const push = t * t
        const curl = top ? t * (height * t - arc * (1 - t)) : height * t
        return [
          E.x + k * length * t * rake,
          y + (top ? 0.042 : -0.113 - 0.031 * fan) + length * curl,
          z +
            (top ? 0.113 : 0.041) * edge +
            length * t * (sweep + 0.211 * (1 - t)) +
            (top ? 0.118 * knStep(0, 0.237, push) : 0) * edge,
        ]
      })
      const frost = salt * salt * rand()
      const pigment = (top ? 0.013 : 0.032) + 0.029 * frost + 0.013 * rand()
      p.use(
        'hair',
        A.hair.map((c) => pigment + c * ((top ? 0.256 : 0.556) + 0.119 * frost)),
      )
      studioFibre(
        p,
        line,
        (top ? 0.0091 : 0.0061) * (0.563 + 0.845 * rand()) * (0.707 + 0.321 * density) * (0.99 + 0.213 * fan),
        0.35 * k,
        0.87,
        0.339,
        0.578,
      )
    }
  }
}

// The head and neck pivot on separate bones. Keep the two meshes for
// articulation and share the light across their contact band in bind
// space. Use partner samples only, never ear cartilage, clothing or hair.
function studioMeldThroat(p, start, F) {
  studioContact(p, start, F)
  const [lo, hi] = F.rimIndices
  const chin = F.level[0],
    full = F.life.throat[3]
  const host = p.normals
  p.normals = function () {
    const source = host.call(this)
    const { P, U, C } = this
    studioSkinNormals(P, U, source, F.rows)
    const cell = 1.731
    const key = (x, y, z) => Math.floor(x / cell) + Math.floor(y / cell) * 64 + Math.floor(z / cell) * 4096
    const cells = new Map()
    const pushes = new Map()
    function deposit(i, j, weight, d) {
      let a = pushes.get(i)
      if (!a) pushes.set(i, (a = [0, 0, 0, 0, 9]))
      a[3] += weight
      a[4] = Math.min(a[4], d)
      for (let c = 0; c < 3; c++) a[c] += weight * source[3 * j + c]
    }
    for (let i = start; i < U.length / 2 && U[2 * i] < -260; i++) {
      const y = P[3 * i + 1]
      if (y > chin + 8.527) continue
      const j = key(P[3 * i], y, P[3 * i + 2])
      if (!cells.has(j)) cells.set(j, [])
      cells.get(j).push(i)
    }
    for (let j = lo; j < hi; j++) {
      const x = P[3 * j],
        y = P[3 * j + 1],
        z = P[3 * j + 2]
      if (y < chin - 1.786 || y > chin + 8.648) continue
      const k = key(x, y, z)
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let c = -1; c <= 1; c++) {
            const nearby = cells.get(k + a + b * 64 + c * 4096)
            if (!nearby) continue
            for (const i of nearby) {
              const d = (P[3 * i] - x) ** 2 + (P[3 * i + 1] - y) ** 2 + (P[3 * i + 2] - z) ** 2
              if (d > cell * cell) continue
              const dot =
                source[3 * i] * source[3 * j] +
                source[3 * i + 1] * source[3 * j + 1] +
                source[3 * i + 2] * source[3 * j + 2]
              if (dot < -0.489) continue
              const weight = Math.exp(-d / 0.432) * knStep(-0.427, 0.136, dot)
              if (weight < 0.001) continue
              deposit(i, j, weight, d)
              deposit(j, i, weight, d)
            }
          }
    }
    const base = knCol(F.life.paint[0])
    for (const [i, [nx, ny, nz, total, d2]] of pushes) {
      const t = i * 3
      const band = knMix(1.426, 0.641 + 0.609 * full, knStep(-4.862, 4.69, P[t + 2]))
      const d = Math.sqrt(d2)
      const q = 0.537 * knStep(band, 0.212, d)
      // Across these two skin charts the fourth channel is free. Ramp
      // both pigments to the same undertone before the seam is visible.
      const blend =
        knStep(1.849, 0.453, d) * knStep(8.352, 6.439, P[t + 2]) * knStep(chin + 8.48, chin + 5.919, P[t + 1])
      const shade = 0.788 + 0.101 * knStep(chin - 0.161, chin + 4.106, P[t + 1])
      for (let c = 0; c < 3; c++) C[i * 4 + c] = knMix(C[i * 4 + c], base[c] * shade, blend)
      C[i * 4 + 3] = blend
      const x = knMix(source[t], nx / total, q)
      const y = knMix(source[t + 1], ny / total, q)
      const z = knMix(source[t + 2], nz / total, q)
      const size = Math.hypot(x, y, z) || 1
      source[t] = x / size
      source[t + 1] = y / size
      source[t + 2] = z / size
    }
    if (F.life.shave && !p.study) studioPepper(this, start, F)
    if (F.life.crop && !p.study) studioWhiskerShade(this, start, F)
    return source
  }
}

// A turned binding follows the opening on the detached portrait. The
// uniformed figures retain the collars of their own equipment.
function studioShirt(p, F, surface, from, hem) {
  const { cos, sin, exp, abs, PI } = Math
  const D = F.life,
    [, cloth, edge, cut] = D.collar
  const open = ['wrap', 'gather', 'split', 'stand', 'service'].includes(cut)
  const crossed = cut === 'wrap',
    tunic = cut === 'gather',
    army = cut === 'service'
  const S = knStep,
    L = knMix,
    g = (d, w) => exp(-((d / w) ** 2))
  const stand = cut === 'stand',
    plain = cut === 'raw'
  const margin = crossed ? 1.383 : army ? 0.93 : tunic ? 0.861 : stand ? 1.164 : 0.657
  const ruffle = tunic ? 0.134 : plain ? 0.068 : 0.027
  // Heights along the profile control the opening over the trapezius.
  // Follow the separate centre-front height at the placket.
  const rim = (a) => {
    const b = abs(a)
    const y = F.level[0] + hem(b)
    const slit = open && !crossed ? (army ? 1.218 : 1.567) * S(0.235, 0.052, b) : 0
    return (
      y -
      slit +
      0.128 * sin(3 * a + 0.514) +
      0.096 * sin(7 * a) +
      ruffle * (0.862 * sin(23 * a + 0.392) + 0.328 * cos(55 * a))
    )
  }
  const clothAt = (a, d, r, q = {}) => {
    const y = rim(a) - d
    const ripple = sin(14 * a + 0.276 * d + 1.684 * sin(4 * a + 0.107 * d)) + 0.516 * sin(23 * a - 0.162 * d)
    const fall = S(0.411, 2.07, d)
    const flute = sin(32 * a - 0.137 * d + sin(5 * a - 0.633 * d)) + 0.341 * sin(52 * a - 0.378 * d)
    const gather = ruffle * (0.734 + (0.484 + 0.723 * fall) * flute) * g(d - 2.36, 5.12)
    const roll = S(6.617, 0.47, d)
    const valley = (open ? 0.201 : 0.076) * g(abs(a) - 0.127 - 0.006 * d, 0.099)
    const collar = army ? 0.419 : crossed ? 0.337 : plain ? 0.164 : 0.206
    const depth = 0.286 + collar * roll + 0.346 * fall + (0.171 - 0.132 * roll) * ripple + gather - valley
    surface(a, y - 0.094, q)
    q.x += sin(a) * (depth + r)
    q.z += cos(a) * (depth + r) + 0.171 * roll * S(0.16, 1, cos(a))
    q.y = y + 0.063 * roll
    q.u = 8.96 * a
    q.v = y
    q.shade =
      0.936 + 0.068 * ripple - 0.041 * roll - 0.496 * valley - 0.228 * g(d - margin, 0.231) + 0.723 * ruffle * flute
    return q
  }
  // Densify the centre of the grid to give the vent two turned edges.
  const angle = (s) => (s - 0.5) * knTau + 0.64 * sin(knTau * s)
  p.on(4).use(crossed ? 'wool' : 'linen', cloth)
  const around = tunic ? 194 : 142
  p.grid(around, 38, (s, t, q) => {
    const a = angle(s)
    const d = (rim(a) - from + 0.5) * (1 - t) ** 1.61
    clothAt(a, d, 0, q)
  })
  p.use('linen', edge)
  p.grid(around, 6, (s, t, q) => {
    const a = angle(s)
    const d = (1 - t) * margin - 0.044
    clothAt(a, d, 0.117 + 0.079 * sin(PI * t), q)
    q.shade += 0.104 + 0.138 * sin(PI * t)
    q.u = a * 7.92
    q.v = d
  })
  // A turned facing fills the sliver of daylight behind the collar.
  p.grid(around, 4, (s, t, q) => {
    const a = angle(s)
    clothAt(a, -0.033 - 0.059 * sin(t * PI), 0.121 - t * (army || crossed ? 1.047 : 0.803), q)
    q.shade *= 1 - 0.437 * t
  })
  for (const d of [0, margin - 0.117]) {
    p.use(
      'linen',
      knCol(edge).map((v) => v * (d ? 0.69 : 0.891)),
    )
    p.tube(
      studioPath(around, (s) => {
        const q = clothAt(angle(s), d, 0.16)
        return [q.x, q.y, q.z]
      }),
      d ? 0.051 : tunic ? 0.086 : 0.116,
      { seg: 6, cap: '' },
    )
  }
  if (open && !crossed) {
    for (const k of [-1, 1]) {
      p.use('linen', edge)
      p.grid(
        6,
        19,
        (s, t, q) => {
          const a = k * (0.087 + s * 0.095 + 0.053 * t)
          const d = (9.048 + 0.512 * sin(PI * t)) * (1 - t)
          clothAt(a, d, 0.078 + 0.132 * sin(s * PI) + 0.084 * t, q)
          q.shade += 0.147
        },
        { flip: k < 0 },
      )
    }
  }
}

export { studioAuricle, studioNeck, studioBrowTufts, studioCilia, studioMeldThroat }
