import { knCol, knClamp, knMix, knStep } from './math.mjs'
import { studioMidface } from './midface.mjs'
import { studioMouth } from './mouth.mjs'
import { studioSection, studioSkullSections } from '../fit/section.mjs'

// Each reference is a pair of views of one person. Register each view at
// the orbital line, tip, subnasale, mouth and chin. Vertical coordinates
// here are material stations on a common rig, not the final vertex heights.
function studioFromLife(A, F, D) {
  const [, , hairline, , , s] = D.frame
  const [age, cheek, , hood, cleft, lift, box] = D.tissue
  const [pigment, hair, iris, stubble, sun] = D.paint
  const [mouthL, , , , mouthR] = D.mouth
  const [earHi, earLo, tragus, earWidth, flare] = D.ear
  const { raw, screen, row, toX, toZ, width, C, bed, profile, rise, cornealZ, sz, start } = studioSkullSections(D)
  const eyes = D.eyes.map(([x0, y0, xp, yp, x1, y1, high, low], i) => {
    const k = i ? 1 : -1
    // Seven stations inside each aperture, separate for the left and
    // right lids. Read heights relative to the centre of that iris.
    const edge = (offset) => {
      const q = [y0, ...D.lids[i].slice(offset, offset + 7).map((y) => yp + y), y1]
      const smooth = q.map((x, j) => (j === 0 || j === 8 ? x : 0.183 * (q[j - 1] + q[j + 1]) + 0.634 * x))
      return studioSection([0, 1, 2, 3, 4, 5, 6, 7, 8], smooth)
    }
    const roof = edge(0),
      floor = edge(7)
    // Register the two arcs at this pupil. The seven equally spaced
    // offsets describe the edges of the moisture line. The photograph's
    // full opening includes the rolled margin next to it.
    const centre = knClamp((xp - x0) / (x1 - x0), 0.23, 0.77)
    return {
      roof,
      floor,
      centre,
      openAbove: knClamp(raw(high) - raw(roof(centre * 8)) - 0.055 - 0.018 * hood, -0.171, 0.242),
      openBelow: knClamp(raw(floor(centre * 8)) - raw(low) - 0.057 - 0.022 * (1 - D.orbit[3]), -0.143, 0.224),
      inner: toX(x0) * k,
      outer: toX(x1) * k,
      pupil: toX(xp),
      level: raw(yp),
      nasal: raw(y0),
      lateral: raw(y1),
      top: raw(high),
      bottom: raw(low),
      xp,
      yp,
      open: (low - high) * s,
    }
  })
  A.eye = (eyes[0].outer + eyes[1].outer + eyes[0].inner + eyes[1].inner) * 0.25
  const span = (eyes[0].outer + eyes[1].outer - eyes[0].inner - eyes[1].inner) * 0.25
  const faceEarHeight = 0.5 * (raw(earHi) - raw(earLo))
  const ear = {
    height: faceEarHeight,
    breadth: sz * earWidth * 0.482,
    offset: (raw(earHi) + raw(earLo)) * 0.5 - 163.13,
    flare: flare - 0.91,
    slant: 0.148,
    z: toZ(tragus) - sz * earWidth * 0.33,
  }
  Object.assign(A, {
    age,
    ageSpot: sun,
    iris,
    dimple: cleft,
    cheek,
    brow: 0.33,
    lip: (mouthR - mouthL) * s * 0.5,
    rough: stubble,
    skin: knCol(pigment),
    hair: knCol(hair),
    trace: 0,
    nick: 0,
    cut: D.cut,
    beard: D.beard,
    look: 0,
    skew: 0,
    whisker: D.whisker ?? A.whisker,
    tint: 0.93,
    split: D.split ?? 0.431,
    expression: 0.53,
  })
  const scale = knClamp((width(0.46) - 6.812) * 0.527, -0.63, 0.79)
  const depth = 8.015 - cornealZ
  Object.assign(F, {
    level: start,
    row,
    rise,
    scale,
    span,
    ear,
    hood,
    lift,
    box,
    depth,
    life: D,
    screen,
    raw,
    toX,
    eyes,
    sz,
    s,
    cornealZ,
    hairline: raw(hairline),
    chinDepth: C[16],
  })
  F.living = (effort) => studioLivingForm(A, F, C, effort, profile, bed)
  return F
}

// The bridge and maxilla have different sagittal profiles. Roll the skin
// beneath the nasal dome into the philtrum and back out over the upper lip.
function studioLivingForm(A, F, C, effort, profile, bed) {
  const { sin, cos, abs, min, max, sqrt, pow, exp, PI } = Math,
    S = knStep,
    L = knMix
  const g = (x, w) => exp(-((x / w) ** 2))
  const { life: D, row, raw, rise, toX, eyes, s, cornealZ } = F
  const [age, cheek, hollow, hood, cleft, lift, box, bend] = D.tissue
  const [noseX, tipY, wingL, wingR, baseY, holeSpan, noseBall] = D.nose
  const [, leftY, , , , rightY, , , peak] = D.mouth
  const nasalProfile = studioSection(
    [159.94, 160.36, 160.562, 160.919, 161.146, 161.39, 161.769, 162.47, 163.39, 164.35, 165.42, 166.44, 167.18],
    [
      profile(159.94),
      C[10] - 0.067,
      C[10] + 0.209,
      C[9] - 0.039,
      L(C[9], C[8], 0.81) - 0.067,
      C[8] - 0.067,
      L(C[8], C[7], 0.16) - 0.092,
      C[7] - 0.149,
      C[6] - 0.172,
      C[5] - 0.061,
      L(C[5], C[4], 0.78),
      C[4] - 0.116,
      profile(167.18),
    ],
  )
  const [bridge, nostrilHeight, opening, flare, droop] = D.nasal
  const [innerCurve, outerCurve, fold, pad, density] = D.orbit
  const ala = s * (wingR - wingL) * 0.5
  const halfHole = holeSpan * s * 0.5
  const wing = ala * (0.741 + 0.062 * flare),
    taper = knClamp(noseBall * s, 0.642, 1.571)
  const seat = raw(baseY - nostrilHeight) + 0.004 - 0.048 * droop
  const hole = opening * 0.055
  const scaleY = (rise(seat + 0.142) - rise(seat - 0.142)) / 0.284
  const center = (y) => toX(noseX) * g(y - 161.22, 2.126) + bend * g(y - 163.046, 1.171)
  const [tipSpan, tipLip, peakSpan, peakLip, heelSpan, heelLip, rootSpan, wingLip] = D.alar
  const peakT = knClamp((2 * (peakSpan - tipSpan)) / (heelSpan - tipSpan) - 1, -0.571, 0.534)
  const archY = studioSection([-1, peakT, 1], [tipLip, peakLip, heelLip])
  const rostral = rise(161.39)
  const registration = (tipY - D.frame[3]) * s - (D.side[2] - D.side[1]) * F.sz
  // Measure the span and tilt of each naris independently. The
  // nearest side of the septum sets the first point. Keep the outer
  // point under the wing even in the most compressed expression.
  const nares = D.nares.map(([xi, yi, xp, yp, xo, yo, floor]) => {
    const half = 0.5 * (xo - xi) * s,
      axis = knClamp((2 * (xp - xi)) / (xo - xi) - 1, -0.59, 0.67)
    const mid = (xi + xo) * 0.5 * s
    const breadth = 0.907 * half + 0.093 * hole
    const height = max(0.098, 0.5 * (yp - floor) * s)
    const arch = studioSection([-1, axis, 1], [yi * s, yp * s, yo * s])
    const bed = studioSection([-1, axis, 1], [yi * s, floor * s, yo * s])
    return { arch, bed, breadth, mid, height, centre: 0.5 * (yp + floor) * s, slope: (yo - yi) * s * 0.481 }
  })
  const datum = rise(160.52)
  const setbacks = D.dorsum
  const dorsum = studioSection(
    setbacks.map((_, j) => 0.2 * j - 1.8),
    setbacks.map((v, j) => {
      const prev = setbacks[j - 1] ?? v,
        next = setbacks[j + 1] ?? v
      return C[8] - 0.1 * (0.096 * (prev + next) + 0.808 * v)
    }),
  )
  // The modeller asks for depth, then pigment and the two offsets
  // of the same vertex. Keep the latter together and reuse that sample.
  const recent = { x: NaN, y: NaN, spread: 0, shade: 0, drop: 0 }
  const flat = { spread: 0, shade: 0, drop: 0 }
  function rimAt(x, y) {
    if (y < 159.52 || y > 167.18 || abs(x) > 4.39) return flat
    if (x !== recent.x || y !== recent.y) nasal(x, y)
    return recent
  }
  function nasal(x, y, planes) {
    if (y < 159.52 || y > 167.18 || abs(x) > 4.39) return 0
    const a = abs(x - center(y))
    const out = ala + 0.052 * effort
    const N = nares[+(x > toX(noseX))]
    const t = (abs(x - toX(noseX)) - N.mid - 0.031 * effort) / N.breadth
    const Y = rise(y)
    const arch = N.arch(t),
      bed = N.bed(t)
    // A long overhanging tip can hide the inner end of the nostril
    // from the frontal camera. The side view supplies that turn.
    const hook = S(1.467, 2.43, peakSpan)
    const middle = L(N.centre + N.slope * knClamp(t, -1, 1), 0.5 * (arch + bed), 0.714)
    const archT = t - 0.142 * g(t + 0.614, 0.509) * hook
    const roof = rostral - datum + registration - archY(archT)
    const sideSeat = roof - N.height * (0.115 + 0.803 * g(t - peakT, 0.832))
    const weightY = (0.336 + 0.269 * hook + 0.327 * g(t + 0.826, 0.409)) * S(1.83, 0.93, abs(t))
    const seatY = middle + weightY * knClamp(sideSeat - middle, -0.429, 0.326) + 0.031 * g(t - 0.144, 0.874)
    const h = Y - datum - seatY
    const nostril = 0.128 * (arch - bed) + 0.893 * N.height
    const u = h / nostril
    // The narrower end tends towards the septum. A continuous
    // elliptical shoulder makes the turn into the vestibule.
    const section = t * t + u * u * (1 - 0.23 * knClamp(t, -1, 1))
    const slot = 0.754 * S(1.59, 0.419, section) + 0.246 * exp(-section * 0.953)
    const collar = g(t, 1.138) * g(u - 1.247, 0.79)
    const sill = g(t, 1.172) * g(u + 1.213, 1.21)
    const height = rostral - Y
    const sideAxis = wingLip - 0.814 - 0.929 * registration
    const across = height - sideAxis
    const side = a - out * (1.014 - 0.142 * min(1.913, across * across))
    const sweep = side + 0.082 * across
    const crease = g(sweep, 0.187) * g(across, 0.945)
    const rimEnd = g(side + 0.372, 0.44) * g(across - 0.912, 0.249)
    // The lateral cartilage forms a rounded wing with an arcing
    // groove overhead and a softer roll down to the sill.
    const lobeSide = a - out * 0.729
    const lobeUp = across - 0.213 * lobeSide
    const dist = Math.hypot(lobeSide / (out * 0.351), lobeUp / 0.811)
    const cap = g(dist, 0.787)
    const channel = g(dist - 1.047, 0.24) * S(-0.864, -0.356, lobeSide)
    const pad = g(side + 0.394, 0.516) * g(across, 0.786)
    const wingFace = (a - N.mid - N.breadth) / max(0.354, out - N.mid - N.breadth)
    const roll = S(-1.926, -0.712, t) * S(1.246, 0.347, wingFace)
    recent.x = x
    recent.y = y
    recent.shade =
      0.653 * slot +
      0.146 * crease +
      0.093 * channel -
      0.037 * cap +
      0.083 * g(a, ala) * g(y - 160.569, 0.465) -
      0.03 * collar +
      0.079 * sill +
      0.146 * rimEnd
    recent.spread =
      Math.sign(x - center(y)) *
      ((0.042 * pad - 0.012 * crease - 0.029 * rimEnd) * S(0.5, 0.91, a / out) +
        (0.153 * cap - 0.008 * channel) * S(0.212, 0.631, a / out))
    const liftToRim = knClamp(roof - arch, -0.244, 0.286)
    const lift = (0.016 * slot - 0.011 * collar + 0.086 * liftToRim * roll * g(h, 0.891)) / scaleY
    const bottom = knClamp((rostral - datum - wingLip + registration - 0.143) * 0.269, -0.116, 0.092)
    const drop =
      lift -
      (0.038 + 0.07 * droop) * g(a, taper * 0.718) * g(y - 160.76, 0.526) +
      bottom * g(a - wing, 0.488) * g(y - 160.841, 0.59)
    recent.drop = drop
    if (planes === undefined) return 0
    const fold = 0.746 * crease + 0.217 * rimEnd
    const radius =
      L(max(taper * 1.363, ala * (0.724 + 0.044 * flare)), bridge, S(161.509, 164.246, y)) *
      L(0.694, 1, S(160.281, 161.025, y))
    const ball = g(y - 161.382 + 0.149 * droop, 0.439 + 0.062 * flare)
    const ridge = (nasalProfile(y) - profile(y)) * exp(-pow(a / radius, 1.987 + (0.122 + 0.61 * flare) * ball))
    const wingWall =
      (0.693 + 0.128 * effort + 0.094 * cheek + 0.117 * flare) *
      g(a - wing, (0.211 + 0.054 * flare) * out) *
      g(y - 161.105, 0.681)
    const lobe = (0.091 + 0.102 * flare) * ball * g(a - 0.436 * taper, 0.462)
    const septum = (0.198 + 0.206 * droop) * g(a, 0.31 + 0.121 * flare) * g(y - 160.67, 0.551)
    const mass =
      ridge +
      lobe +
      wingWall +
      septum -
      0.21 * fold -
      (0.061 + 0.047 * flare) * slot +
      0.024 * collar -
      0.013 * sill +
      0.187 * g(a - halfHole - 0.061, 0.677) * g(y - seat - 0.327, 0.368) +
      0.129 * g(a - 0.96 * bridge, 0.721) * g(y - 162.24, 1.614) +
      0.267 * g(a - 0.804 * out, 0.47) * g(y - 160.781, 0.481)
    if (a > out + 1.843) return mass
    const R = row(y)
    const host = R.cz + R.front * pow(max(0, 1 - pow(abs(x) / R.w, box)), 1 / box) + planes
    // Follow the opening in depth as well as in elevation. The lateral
    // edge sits further back than the medial one, under the turning ala.
    const path = tipSpan + (heelSpan - tipSpan) * (0.5 + 0.519 * knClamp(t, -1.22, 1.037))
    const depth = L(path, rootSpan - 0.276, S(0.08, 1.174, wingFace))
    const guide = C[8] - depth + 0.256 * Math.tanh(h / 0.486) - 0.062 * slot + 0.116 * collar
    const weight = S(-2.011, -0.786, t) * S(out * 1.53, out * 0.967, a) * g(h, 0.701 + 0.039 * flare)
    const mapped = host + mass + weight * 1.743 * Math.tanh((guide - host - mass) / 2.118)
    const overlap = S(-0.12, 1.04, wingFace) * S(out * 1.753, out * 0.947, a) * g(h, 0.688)
    const recess = C[8] - heelSpan - 0.366 + 0.268 * h
    const heightCurve = across + 0.118 * side
    const back = knClamp(C[8] - rootSpan - mapped, -1.08, 0.309)
    const trench = S(-0.519, 0.071, side) * S(1.394, 0.115, side) * g(heightCurve, 1.027)
    const shoulder = S(-1.07, -0.479, side) * S(0.068, -0.216, side)
    const zWing = C[8] - rootSpan + 0.337 + 0.837 * g(side + 0.628, 0.479) - 0.542 * across ** 2
    const cavity = L(mapped, max(mapped - 0.82, min(mapped + 0.68, zWing)), 0.698 * shoulder * g(across, 0.97))
    const cleft = 0.071 + 0.068 * D.folds[5] + 0.039 * hollow
    const cheekCove = cleft * S(-0.397, 0.48, side) * S(1.964, 0.151, side) * g(heightCurve, 1.121)
    const previous =
      cavity -
      0.204 * overlap * max(0, cavity - recess) +
      0.117 * pad +
      0.209 * cap -
      0.075 * channel +
      (0.471 + 0.139 * hook + 0.073 * flare) * back * trench -
      0.137 * rimEnd -
      cheekCove
    // Round the tip through the sagittal section. The lateral
    // controls continue under the nose and terminate in the lip.
    const down = rostral - rise(y + drop)
    const stop = rostral - datum
    const angle = S(0.414, stop, down)
    const breadth = L(taper * 1.117, 0.634, angle)
    const crest = dorsum(down) - (0.226 + 0.334 * angle) * pow(a / breadth, 2)
    const blend = S(-1.82, -1.336, down) * S(stop + 1.023, stop - 0.101, down)
    const influence = S(1.16, 0.136, a / breadth) * blend
    // Turn the floor of the vestibule away from the light. Preserve
    // the columella and let both sides of the opening meet the ala.
    const recessDepth = knClamp(0.046 + 0.249 * hole + 0.061 * flare, 0.124, 0.289)
    const inner = slot * (0.63 + 0.37 * S(-0.4, 0.79, u))
    // Turn the alar tissue around the opening, keeping a raised
    // cushion on top and a thin edge merging into the columella.
    const archPad = g(t, 1.58) * g(h - 0.436, 0.513)
    const turn = g(t - 0.279, 1.12) * g(h + 0.35, 0.42)
    const guideZ = C[8] - depth + 0.091 * g(t + 0.788, 0.287) - 0.196 * S(-0.274, 0.699, t)
    const draw = S(-1.37, -0.673, t) * S(1.429, 0.875, t) * g(h, 0.379)
    const z = L(previous, crest, influence)
    const correction = (0.543 + 0.063 * hook) * draw * knClamp(guideZ - z, -0.585, 0.536)
    return (
      z - host - recessDepth * inner + 0.094 * collar + (0.114 * archPad - 0.061 * turn + correction) * (1 - influence)
    )
  }
  const cheekY = 162.066 + 0.465 * cheek - 0.287 * age
  const facialHeight = rise(164.35) - rise(152.32)
  const orbitHeight = rise(164.35)
  const jawPower = S(2.026, 2.617, box)
  const cheekPeak = 0.5 * (eyes[0].outer + eyes[1].outer) + 0.149 + 0.29 * cheek
  const diagonal = 0.517 + 0.292 * cheek - 0.184 * age
  const midface = studioMidface(F, effort)
  const jowl = knClamp(age * 1.11 - 0.287)
  function surface(x, y) {
    if (y > 174.3) return 0
    const a = abs(x),
      k = x < 0 ? -1 : 1,
      E = eyes[+(x > 0)]
    const b = (u, v, w, h) => g(a - u, w) * g(y - v, h)
    const orbit = a - abs(E.pupil)
    const chin = g(y - 154.353, 1.561)
    const level = 164.35 + ((rise(y) - orbitHeight) * 12.03) / facialHeight
    const plane = (u, v, w, h) => g(a - u, w) * g(level - v, h)
    const cusp = peak * s
    const lining = 157.78 + 0.208 * k * (leftY - rightY) * s
    const spread = 2.528 + 2.616 * S(163.78, 169.38, y) + 0.534 * S(157.47, 153.54, y) - 0.274 * g(y - 160.636, 0.866)
    let z =
      (profile(y) - bed(y)) * g(a, spread) -
      0.253 * cleft * g(x, 0.339) * g(y - 154.311, 0.623) +
      0.143 * b(0.957, 154.16, 0.864, 1.196) * cleft -
      0.121 * g(a - 3.33, 1.629) * chin
    z -= 0.126 * b(2.71, 155.431, 0.772, 0.889)
    z += 0.084 * b(0.28, 152.947, 2.39, 0.572)
    // A rounded cylinder under the lips, turning into the corner of the mouth.
    z -= 0.127 * b(3.49, 157.872, 1.682, 2.026)
    z += 0.146 * b(1.56, 159.482, 1.046, 0.793)
    z += 0.072 * b(cusp * (0.821 - 0.073 * (y - 159.2)), 159.395, 0.269, 0.882) - 0.061 * b(0, 159.32, 0.367, 0.824)
    z -= 0.087 * b(A.lip, lining, 0.421, 0.451)
    z += 0.111 * b(A.lip + 0.467, lining - 0.357, 0.638, 1.037)
    z += midface.furrow(x, y)
    z +=
      jowl *
      (0.273 * b(4.71, 156.58, 1.46, 1.49) - 0.128 * b(A.lip + 0.238 + 0.167 * (157.3 - y), 156.615, 0.286, 1.149))
    // The zygoma climbs outwards from the maxilla, then turns back
    // towards the ear. A diagonal hollow separates it from the masseter.
    // These planes occupy the skull's frame, independent of philtrum length.
    const lateral = a - cheekPeak
    const arch = cheekY + diagonal * Math.tanh(0.74 * lateral)
    const buccal = 159.44 + 0.549 * lateral + 0.317 * cheek
    const power = 0.752 + 0.301 * jawPower + 0.541 * effort
    z += (0.084 + 0.478 * cheek) * plane(cheekPeak, arch, 2.124, 2.079 - 0.377 * hollow)
    z += (0.381 - 0.294 * hollow) * plane(3.646, 161.171 + 0.504 * (a - 3.71), 2.03, 2.19)
    z += (0.091 + 0.148 * cheek) * plane(6.44, arch - 0.134, 1.11, 0.816)
    z -= (0.041 + 0.603 * hollow) * plane(5.216, buccal, 1.779, 1.843)
    z += (0.268 - 0.193 * hollow) * plane(4.416, 158.434 + 0.367 * lateral, 1.843, 2.26)
    z += 0.473 * power * plane(6.23 + 0.19 * (level - 158.5), 157.971, 1.154, 2.238)
    z -= (0.087 + 0.315 * hollow) * plane(6.456, 166.166 + 0.365 * lateral, 1.322, 2.263)
    z -= 0.073 * hollow * b(2.593, 162.141 - 0.47 * (a - 3.22), 0.986, 0.241)
    z -= (0.789 + 0.128 * (1 - hood)) * b(abs(E.pupil), 164.701, 2.271, 1.207) + 0.193 * b(1.78, 164.533, 0.819, 0.853)
    const shelf = 165.963 + 0.142 * orbit - 0.127 * orbit * orbit - 0.381 * effort * g(a - 1.64, 2.82)
    z += (0.343 + 0.304 * hood + 0.176 * age) * b(3.23, shelf, 2.481, 1.017)
    z += (0.059 + 0.131 * hood) * b(E.outer - 0.164, 164.97, 1.07, 0.88)
    z += 0.21 * b(0.61, 166.01, 1.103, 1.173)
    z -= (0.018 + 0.088 * age + 0.127 * effort) * b(0.489 + 0.148 * (y - 166.7), 166.93, 0.188, 1.246)
    return S(174.3, 171.37, y) * z + nasal(x, y, z)
  }
  function eyelid(side, t) {
    const E = eyes[+(side > 0)],
      u = (t + 1) * 0.5
    const x = side * L(E.inner, E.outer, u)
    const shape = max(0, 1 - t * t)
    const arch = L(innerCurve, outerCurve, S(-1, 1, t))
    const b = pow(shape, 0.441 + 0.176 * hood + 0.159 * arch)
    const blink = 0.279 * effort * b
    const lateral = S(0.563, 0.941, u)
    const papilla = g(u - 0.082, 0.079) * S(0, 0.091, u)
    const sweep = S(0.459, 0.941, u) * S(1, 0.511, u)
    const riseAtPupil = g(u - E.centre, 0.434) * S(0, 0.137, u) * S(1, 0.791, u)
    // The tarsal plate sweeps from the pupil round the globe. A
    // little extra height is hidden by its leading edge head on.
    const lateralArch = S(0.045, 0.753, (u - E.centre) / (1 - E.centre)) * S(1.018, 0.778, u)
    // Roll the last third back into the corner. In frontal projection
    // the plate hides part of the white at the outer end but the
    // lower lid curves down before it meets the upper one.
    const shoulder = S(max(0.609, E.centre + 0.041), 0.838, u) * S(1, 0.941, u)
    const taper = S(0.712, 0.931, u) * S(1, 0.862, u)
    const sweepHeight =
      (0.067 + 0.041 * fold + 0.019 * outerCurve) * lateralArch * b ** 0.456 - (0.039 + 0.029 * hood) * shoulder
    const top =
      sweepHeight * (1 - 0.751 * effort) +
      raw(E.roof(8 * u)) -
      0.691 * blink +
      (0.068 + 0.018 * hood - 0.101 * lateral) * b +
      0.036 * papilla +
      E.openAbove * riseAtPupil
    const bottom =
      raw(E.floor(8 * u)) +
      0.309 * blink -
      (0.027 + 0.022 * (1 - pad) - 0.151 * lateral) * b -
      0.071 * papilla +
      0.021 * sweep -
      (0.043 * shoulder + 0.033 * taper) * (1 - 0.49 * effort) +
      0.019 * g(u - 0.188, 0.049) * S(0, 0.054, u) -
      0.033 * riseAtPupil -
      E.openBelow * riseAtPupil
    return { x, y: E.level, b, top: max(top, bottom + 0.078 * b), bot: bottom }
  }
  // Read the side photograph from the corneal apex to the outer
  // canthus. The orbital rim is several mm behind the pupil even when
  // the bridge sits well forward. A single skull ellipse cannot give
  // both curvatures. Use a tighter arc at the iris than on the sclera.
  const arches = D.brows.map(([i, h, m, top, o, end, thick]) => {
    const cusp = (m - i) / (o - i)
    return { x0: toX(i), x1: toX(o), thick, y: studioSection([0, cusp, 1], [h, top, end]) }
  })
  const [lateral] = D.ocular
  const browLine = studioSection([0, 0.25, 0.5, 0.75, 1], D.ridge)
  const optics = eyes.map((E, j) => {
    const pupil = abs(E.pupil + s * D.gaze[j * 2])
    const centre = rise(E.level) - s * D.gaze[j * 2 + 1]
    const centreZ = cornealZ
    const radius = knClamp(0.5 * s * D.iris, 0.491, 0.731)
    function curve(reach, drop) {
      const rim = min(radius, reach * 0.756)
      // Extend the arc monotonically on each side, allowing the
      // lacrimal lake to flatten out on its way to the bridge.
      const fall = min(drop * 0.656, (drop > 0.93 ? 0.881 : 0.709) * rim * rim)
      const width = reach - rim
      const slope = (drop - fall) / width
      const inner = min(slope * 2.054, (1.881 * fall) / rim)
      const outer = slope * (drop > 0.97 ? 0.841 : 0.431)
      return (d) => {
        if (d < rim) {
          const t = d / rim
          return t * t * (fall * (3 - 2 * t) - (1 - t) * rim * inner)
        }
        const t = min(1, (d - rim) / width)
        return fall + (drop - fall) * t * t * (3 - 2 * t) + t * (1 - t) * width * ((1 - t) * inner - t * outer)
      }
    }
    const temporal = curve(E.outer - pupil, -0.1 * lateral)
    const nasal = curve(pupil - E.inner, 0.272 + 0.084 * fold + 0.065 * (pupil - E.inner))
    const B = arches[j]
    // Lift the frontal bone along the actual sweep of the brow above
    // this eye. Blend the medial end into the glabella. Roll the tail
    // into the temple before the skull turns away from the light.
    function forehead(x, y, R, base) {
      const u = (x - B.x0) / (B.x1 - B.x0)
      if (u < -0.341 || u > 1.208) return base
      const t = knClamp(u)
      const a = abs(x)
      const height = rise(y) - centre
      const level = rise(raw(B.y(t))) - centre - effort * (0.617 - 0.742 * t)
      const d = height - level
      const width = knClamp(0.569 + B.thick * s * 0.414 + 0.18 * hood, 0.751, 1.431)
      const length = abs(B.x1 - B.x0)
      const nasalEnd = S(0, abs(B.x0), a)
      const taper = nasalEnd * S(1.18, 0.928, u) * S(1, 0.852, a / R.w)
      const muscle = 0.926 + 0.092 * g(t - 0.217, 0.216)
      const bound = S(0.229, 0.852, height) * S(5.31, 3.52, height)
      const blend = knClamp(g(d, width) * taper * muscle * bound)
      if (blend < 0.00001) return base
      const distance = browLine(t) * 0.1
      const extension = (t - u) * length * (u < 0 ? 0.18 : 1.624)
      const volume = 0.086 * g(d + 0.021, 0.492 + 0.209 * hood) - 0.101
      const under = 0.258 * S(0.116, -0.821, d) + 0.119 * g(d + 0.871, 0.286)
      const bone = centreZ + distance + extension + volume - 0.101 * d * d - under
      return L(base, bone, blend)
    }
    function socket(x, y, z, R, at) {
      const a = abs(x)
      const dx = knClamp(a, E.inner, E.outer) - pupil
      const side = dx > 0
      const margin = side ? E.outer - pupil : pupil - E.inner
      const t = abs(dx) / margin
      const lift = rise(side ? E.lateral : E.nasal) - centre
      const h = rise(y) - centre - lift * S(0.14, 1, t)
      const crest = abs(h)
      // Only the immediate neighbourhood shares the globe's radius.
      // A smaller blend distance at the two ends prevents a horizontal
      // trough from reaching the temple or cutting across the cheek.
      const high = h > 0
      const q = a - pupil
      const tail = S(E.outer - 0.617, E.outer + 1.894, a)
      const medial = S(E.inner + 0.489, 0.15, a)
      const spread = 1 - 0.277 * tail - 0.156 * medial
      const lowerSlope = S(0.192, 1.51, q)
      const lowerRim = 2.864 + 0.786 * lowerSlope - 0.442 * medial - 0.297 * tail
      const blend = high
        ? S(2.496 * spread, 0.656 * spread, crest)
        : S(lowerRim, 0.184 * spread, crest) * S(160.52, 161.03, y)
      const padShape = high ? 0 : midface.pouch(x, y)
      if (!blend) return high ? forehead(x, y, R, z) : z + padShape
      const end = side ? temporal(margin) : nasal(margin)
      const shell = centreZ - end * t * t
      const upper = 0.039 + 0.221 * hood + 0.19 * age + 0.058 * fold
      const lower = -0.184 + 0.123 * cheek - 0.087 * hollow + 0.066 * pad
      const widen = side ? 0.716 + 0.124 * max(0, t - 0.367) : 0.386
      const angle = side ? 0.097 * dx : -0.071 * dx
      const base = centreZ + (high ? upper : lower) - end * widen * t * t - angle
      const riseAbove = S(0.589, 1.989, crest)
      const bone = base + (high ? 0.327 + 0.214 * hood : 0.212 + 0.149 * cheek) * riseAbove
      const halo = L(shell, bone, S(0.019, high ? 1.217 : 1.117, crest))
      const furrow = 0.046 * fold * g(h - 0.93, 0.086)
      const shape = halo - furrow
      let goal = shape
      if (a < E.inner) {
        const axis = at(0, y, R)
        const u = a / E.inner
        // Narrow and broad nasal roots need different rates of fall
        // even at the same intercanthal distance. The ridge broadens
        // again as it comes down towards the upper lateral cartilages.
        const flare = S(0.216, 1.957, -h)
        const taper = knClamp((bridge * 1.528) / E.inner, 0.669, 1.541)
        const lean = (j ? 1 : -1) * bend * g(h + 0.724, 1.031)
        const n = knClamp(1.821 + 1.358 * (taper - 1) + 0.268 * flare + 0.733 * lean, 1.519, 2.991)
        const b = pow(u, n) * (1 + n * (1 - u))
        goal = L(axis, shape, b) - 0.136 * u * u * (1 - u)
      }
      if (a > E.outer) {
        const ratio = (R.w * R.w - a * a) / max(0.01, R.w * R.w - E.outer * E.outer)
        const temple = R.cz + (shape - R.cz) * sqrt(max(0, ratio))
        goal = L(z, temple, S(0, 0.419, ratio) * S(2.759, 0.146, a - E.outer))
      }
      const centrePlane = L(z, goal, blend)
      return high ? forehead(x, y, R, centrePlane) : centrePlane + padShape
    }
    function wet(x, y) {
      const dx = abs(x) - pupil
      const dy = rise(y) - centre
      const pitch = dy > 0 ? 0.563 + 0.183 * g(dx, 0.638) : 0.723 + 0.145 * g(dx, 0.638)
      const fall = dx > 0 ? temporal(dx) : nasal(-dx)
      const through = S(E.inner, E.inner + 0.35, abs(x)) * S(E.outer, E.outer - 0.397, abs(x))
      return centreZ - fall - through * dy * dy * pitch
    }
    return { wet, socket }
  })
  function dome(x, y) {
    return optics[+(x > 0)].wet(x, y)
  }
  // The fold height can fall almost to zero on one side of the lid.
  // Place a ring precisely on that turn even on a deeply hooded eye,
  // with two rows in the visible rim and an uninterrupted corner.
  const [nearFold, midFold, farFold, depthFold, lowFold] = D.eyefold
  const heights = studioSection([-0.71, -0.068, 0.73], [nearFold, midFold, farFold])
  function lidStation(q, t, rho, upper) {
    const edge = upper ? q.top : q.bot
    const end = upper ? 166.49 : 162.81
    const span = abs(rise(end) - rise(edge))
    const crease = upper ? 0.1 * heights(t) : 0.1 * lowFold * (1 - 0.214 * t * t + 0.154 * t)
    const centre = upper ? 0.221 : 0.297
    const spanToCrease = knClamp(crease / span, 0.087, 0.532)
    const phase = L(
      rho,
      rho < centre
        ? (rho * spanToCrease) / centre
        : spanToCrease + ((1 - spanToCrease) * (rho - centre)) / (1 - centre),
      S(1, 0.691, abs(t)),
    )
    return L(edge, end, phase)
  }
  function roll(q, t, rho, upper, y, above) {
    const edge = upper ? q.top : q.bot
    const base = dome(q.x, edge)
    const d = abs(rise(y) - rise(edge))
    const E = eyes[+(q.x > 0)]
    const a = abs(q.x) - abs(E.pupil)
    const peak = cornealZ + 0.1 * D.ocular[upper ? 1 : 2] - 0.509 * a * a
    const thick = knClamp(peak - base, upper ? 0.116 : 0.038, upper ? 0.271 : 0.106)
    const f = 0.1 * heights(t)
    const foldY = upper ? max(0.128, f) : 0.1 * lowFold * (1 - 0.214 * t * t + 0.154 * t)
    const cushion = g(d - foldY - 0.169, 0.244)
    const hooded = 1 - S(0.09, 0.46, f)
    const arch = 0.277 * q.b + 0.723 * S(1.01, 0.614, abs(t))
    const rim = S(0, upper ? 0.081 : 0.063, d)
    const flush = g(d - 0.111, 0.118)
    const cut = S(0, 0.151, d) * g(d - foldY, upper ? 0.047 + 0.024 * age : 0.064)
    const under = upper ? 0.168 + 0.144 * hood : 0.132 + 0.039 * pad
    const plane = L(base + thick * rim, above, S(0.099, upper ? 0.721 : 0.624, d))
    let z = plane
    if (upper) {
      z += (0.042 + 0.036 * hood + 0.051 * hooded) * cushion
      z -= depthFold * (0.081 * cut + 0.057 * g(d - foldY, 0.137))
      z += 0.021 * flush - 0.037 * hooded * g(d - 0.197, 0.321)
      z += 0.081 * q.b * hooded * g(d - 0.317, 0.17)
    } else {
      z += (0.023 + 0.062 * pad) * g(d - 0.153, 0.117) - 0.044 * pad * cut - 0.068 * g(d - 0.296, 0.167)
      z += (0.027 + 0.081 * pad) * g(d - foldY - 0.251, 0.241)
    }
    const tie = S(1, 0.618, rho) * S(0, 0.076, d)
    z = L(plane, z, tie * arch)
    const outer = S(0.492, 0.994, abs(t))
    z = L(z, above, S(0.024, 0.412, d) * outer)
    const socket = S(0.703, 1, rho)
    z = L(rho === 0 ? base : z, above, socket)
    const lidEdge = g(d, upper ? 0.093 : 0.064)
    const shade = upper
      ? (0.354 + 0.015 * hood) * lidEdge +
        (0.054 + 0.519 * depthFold) * cut +
        (0.157 + 0.114 * hooded) * g(d - 0.164, 0.221) +
        0.247 * g(d - 0.296, 0.436)
      : 0.073 * lidEdge + 0.214 * flush + 0.181 * pad * cut + 0.147 * g(d - 0.218, 0.254)
    const dark = min(0.907, shade * (1 - 0.461 * outer) + 0.086 * g(t - 0.879, 0.223) * g(d, 0.218))
    const edgeTone = (upper ? 0.466 : 0.22) * g(d, 0.177) + under * cut
    const humid = (upper ? 0.23 : 1) * g(d - (upper ? 0.038 : 0.063), upper ? 0.03 : 0.061) * arch
    return { z, rim: edgeTone, dark, humid }
  }
  function brow(k, t, v, frontAt) {
    const B = arches[+(k > 0)]
    const u = knClamp(t)
    const a = sin(PI * pow(u, 0.822))
    const width = (0.451 + 0.531 * pow(max(0, a), 0.557)) * (1.032 - 0.374 * u) * (0.799 + 0.221 * density)
    const x = L(B.x0, B.x1, t)
    const y =
      raw(B.y(u) + (0.5 - v) * B.thick * width) + 0.024 * sin(27 * u + v * 4.92) * width - effort * (0.617 - 0.742 * u)
    const z = frontAt(x, y) - 0.021 + width * (0.014 + 0.067 * sin(PI * v))
    return [x, y, z]
  }
  // Resolve the narrow turn from glabella to nasal root in real
  // distances from the eyes. Ease the difference into the bone on
  // either side before carrying the tear duct around the eyeball.
  const sagittal = studioSection(
    D.radix.map((_, j) => 0.2 * j - 3.2),
    D.radix.map((v) => cornealZ + 0.1 * v),
  )
  const ys = Array.from({ length: 66 }, (_, i) => 161.39 + i * 0.132)
  const align = studioSection(
    ys,
    ys.map((y) => {
      const down = orbitHeight - rise(y)
      const weight = S(-3.2, -2.36, down) * S(rostral + 1.14, rostral + 1.776, rise(y))
      if (!weight) return 0
      const R = row(y)
      const previous = R.cz + R.front + surface(0, y)
      return weight * knClamp(sagittal(down) - previous, -0.68, 0.63)
    }),
  )
  function aligned(x, y) {
    const z = surface(x, y)
    if (y < 161.39 || y > 169.97) return z
    const high = S(164.24, 167.97, y)
    const width = L(bridge * 1.314, 2.99, high)
    return z + align(y) * g(x, width)
  }
  const mouth = studioMouth(F, C, effort)
  return {
    surface: aligned,
    latitude: midface.latitude,
    eyelid,
    lidStation,
    roll,
    dome,
    socket: (x, y, z, R, at) => optics[+(x > 0)].socket(x, y, z, R, at),
    brow,
    lip: mouth.lip,
    oral: mouth.form,
    vermilion: mouth.colour,
    flare: (x, y) => rimAt(x, y).spread,
    nostrils: (x, y) => rimAt(x, y).shade,
    overhang: (x, y) => rimAt(x, y).drop,
  }
}

// Let the rings follow each crease across the forehead. Carry a narrow
// trough between two low shoulders. Intervening rows fan out before they
// reach the scalp. Everything stays in the same connected skin mesh.
function studioFurrows(F, effort) {
  const { sin, cos, abs, min, max, ceil } = Math
  const guides = F.life.furrows
    .slice()
    .reverse()
    .map(([amount, ...v], i) => {
      const path = studioSection([-3.6, -1.8, 0, 1.8, 3.6], v)
      const at = (x) => knClamp(F.raw(path(x)), 167.034, 174.813)
      const mid = at(0)
      return {
        depth: amount * 0.1,
        y: mid,
        line: (x, front) => {
          const sway =
            0.051 * sin(x * 2.1 + i * 1.6) + 0.029 * cos(x * 5.3 + i * x * 0.37) + 0.053 * effort * cos(2 * x + i)
          return knMix(mid, at(x) + sway, front * knStep(6.32, 3.89, abs(x)))
        },
      }
    })
  const border = (y) => ({ y, line: () => y, depth: 0 })
  guides.unshift(border(166.49))
  guides.push(border(175.53))
  const rows = []
  for (let i = 0; i < guides.length - 1; i++) {
    const a = guides[i],
      b = guides[i + 1]
    const intervals = max(1, ceil((b.y - a.y - 0.38) / 0.619))
    const between = (u, relief) => ({
      y: knMix(a.y, b.y, min(1, u)),
      track: (x, front) => {
        const first = a.line(x, front)
        const last = b.line(x, front)
        const start = first + min(0.201, (last - first) * 0.355) * Number(a.depth > 0)
        const end = last - min(0.184, (last - first) * 0.347) * Number(b.depth > 0)
        // Keep both banks and the trough in order even where a fold bows.
        const value = u > 1 ? last : knMix(start, end, u)
        const strength = front * knStep(5.267, 3.071, abs(x))
        const broken =
          0.781 + 0.147 * sin(2.3 * x + i * 3.663) + 0.079 * cos(5.4 * x + i) + 0.121 * cos(1.47 * x + 1.441 * i)
        return [value, relief * strength * broken * (1.418 + 0.311 * effort)]
      },
    })
    if (a.depth) rows.push(between(0, 0.319 * a.depth))
    for (let j = 1; j < intervals; j++) rows.push(between(j / intervals, 0))
    if (b.depth) rows.push(between(1, 0.183 * b.depth), between(2, -0.883 * b.depth))
  }
  return rows
}

export { studioFromLife, studioFurrows }
