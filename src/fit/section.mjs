// Monotone cubic section through hand-set landmarks. A flat jaw plane or
// a high cheek must not overshoot between the measured stations.
export function studioSection(x, y) {
  const slopes = x.slice(1).map((u, i) => (y[i + 1] - y[i]) / (u - x[i]))
  const m = x.map((_, i) => {
    if (!i) return slopes[0]
    if (i === slopes.length) return slopes.at(-1)
    const a = slopes[i - 1],
      b = slopes[i]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return (u) => {
    if (u <= x[0]) return y[0]
    if (u >= x.at(-1)) return y.at(-1)
    let i = 0
    while (x[i + 1] < u) i++
    const h = x[i + 1] - x[i],
      t = (u - x[i]) / h,
      s = 1 - t
    return y[i] * s * s * (1 + 2 * t) + y[i + 1] * t * t * (1 + 2 * s) + h * s * t * (s * m[i] - t * m[i + 1])
  }
}

export function studioGates(D) {
  const [, vertex, , eyeY, chin] = D.frame
  const [, , , , baseY] = D.nose
  const tipY = D.nose[1],
    seamY = D.mouth[3],
    upperY = D.mouth[6],
    lowerY = D.mouth[7]
  const stations = [152.32, 154.23, 156.37, 157.78, 158.88, 160.52, 161.39, 164.35, 166.28, 171.13, 179.216]
  const browY = (D.brows[0][3] + D.brows[1][3] + D.brows[0][1] + D.brows[1][1]) / 4
  const levels = [
    chin,
    chin + 0.432 * (lowerY - chin),
    lowerY + Math.min(10, (chin - lowerY) * 0.26),
    seamY,
    upperY - 3,
    baseY,
    tipY,
    eyeY,
    browY,
    vertex + (eyeY - vertex) * 0.514,
    vertex,
  ]
  return { stations, levels }
}

// Shared between the artist's calipers and the runtime mesh. Define the
// surface coordinates once so both temples follow their skull in a turn.
export function studioSkullSections(D) {
  const { sqrt, min, max } = Math
  const L = (a, b, t) => a + t * (b - a)
  const S = (a, b, x) => {
    const u = min(1, max(0, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const [cx, vertex, , eyeY, chin, s] = D.frame
  const [cornea, sideEye, , , , sideChin] = D.side
  const toX = (u) => (u - cx) * s
  const eyeHeight = D.eyeHeight ?? 164.56
  // Preserve the full facial thirds within the pitch and clearance of the rig.
  const toWorld = (v) => eyeHeight + (eyeY - v) * s
  const { stations, levels } = studioGates(D)
  const screen = studioSection(stations, levels)
  const raw = studioSection(levels.slice().reverse(), stations.slice().reverse())
  const rise = (y) =>
    y < 152.32 ? y - 152.32 + toWorld(chin) : y > 179.216 ? y - 179.216 + toWorld(vertex) : toWorld(screen(y))
  const start = [152.32, 157.78, 160.52, 164.35, 179.216].map(rise)
  const faceHeight = chin - eyeY,
    skullHeight = eyeY - vertex
  const widen = [0.02, 0.06, 0.14, 0.25, 0.4, 0.56, 0.74, 0.9, 1, 1.17, 1.34, 1.55, 1.73, 1.875, 1.95]
  const width = studioSection(
    [0, ...widen, 2],
    [D.outline[0] * 0.52, ...D.outline, 0].map((v) => v * s),
  )
  const cornealZ = D.eyeZ ?? 7.42,
    sz = ((chin - eyeY) * s) / (sideChin - sideEye)
  const toZ = (u) => cornealZ + (u - cornea) * sz
  const C = D.contour.map(toZ)
  // Sagittal section has a distinct chin pad, labiomental break, muzzle,
  // nasion and forehead. The nose and vermilion occupy their own surfaces.
  const [occLo, occ, parietal, rearTop, crownZ] = D.vault.map(toZ)
  const bridgeFloor = L(C[5], C[10], 0.496) - 1.053
  const profile = studioSection(
    [
      152.32, 152.82, 154.23, 156.37, 157.78, 158.88, 159.93, 160.52, 161.39, 163.21, 164.35, 165.23, 166.28, 168.97,
      171.13, 174.6, 177.26, 179.216,
    ],
    [
      L(C[17] - 1.55, D.underjaw[0] - 1.21, 0.713),
      L(D.underjaw[0], C[16], 0.196),
      C[16],
      C[15],
      C[13] - 0.106,
      C[11],
      C[10] - 0.179,
      C[10] - 0.442,
      bridgeFloor,
      bridgeFloor + 0.109,
      C[5] - 0.799,
      C[5] - 0.473,
      C[4] - 0.35,
      C[3],
      C[2],
      C[1],
      C[0],
      crownZ,
    ],
  )
  const bed = studioSection(
    [152.32, 154.7, 157.69, 161.176, 164.35, 166.76, 169, 171.13, 174.6, 177.26, 179.216],
    [6.359, 7.976, 8.319, 8.537, 8.372, 8.867, C[3] - 0.158, C[2], C[1], C[0], crownZ],
  )
  // The ramus expands behind the chin pad. A broad mandible has a
  // lower, more posterior angle than a narrow face with a high jaw.
  const ramus = S(2.917, 1.38, D.tissue[5]) * 0.33 + S(2.09, 2.58, D.tissue[6]) * 0.67
  const center = studioSection(
    [152.32, 154.23, 155.92, 157.78, 160.52, 164.35, 169, 174, 179.216],
    [
      4.541,
      1.43 - 0.683 * ramus,
      -0.326 - 0.877 * ramus,
      -0.109 - 0.512 * ramus,
      0.074,
      -0.374,
      -0.709,
      -1.038,
      crownZ,
    ],
  )
  const rear = studioSection(
    [152.32, 154.23, 157.78, 160.52, 164.35, 169, 173.7, 176.4, 179.216],
    [2.86, -2.314 - 1.427 * ramus, -6.515, -8.451, -9.766, -10.37, -9.787, -7.97, crownZ],
  )
  // Interpolating squared radii gives a round skull and a continuous
  // tangent at the apex. Side and rear sections meet on its own axis.
  const topFront = studioSection(
    [1.26, 1.486, 1.71, 1.89, 2],
    [C[3], C[2], C[1], C[0], crownZ].map((z) => (z - crownZ) ** 2),
  )
  const vault = studioSection(
    [0.285, 0.434, 0.558, 0.789, 1, 1.5, 1.875, 2],
    [occLo + 2.59, occLo + 1.02, occLo, L(occLo, occ, 0.79), occ, parietal, rearTop, crownZ].map(
      (z) => (z - crownZ) ** 2,
    ),
  )
  // Keep the cranium on a smooth latitude. The short distance from
  // nose tip to septum or the depth of the upper lip must never pinch
  // an entire ring of the temple, cheekbone and back of the head.
  const station = (y) => {
    const v = screen(y)
    return v >= eyeY ? (chin - v) / faceHeight : 1 + (eyeY - v) / skullHeight
  }
  const latitude = (u) => 164.35 + (u - 1) * L(12.03, 14.866, S(0.846, 1.328, u))
  const contour = (u) => {
    const h = 0.034 + 0.016 * S(0.64, 1.29, u)
    const blend = S(0.008, 0.153, u) * S(1.94, 1.847, u)
    return L(width(u), 0.25 * width(u - h) + 0.5 * width(u) + 0.25 * width(u + h), blend)
  }
  const row = (y) => {
    const u = station(y),
      v = latitude(u)
    const cz = center(v)
    const w = u > 1.95 ? width(1.95) * sqrt(max(0, (2 - u) / 0.05)) : contour(u)
    const fore = L(bed(v), crownZ + sqrt(max(0, topFront(u))), S(1.26, 1.57, u)) - cz
    const back = cz - L(rear(v), crownZ - sqrt(max(0, vault(u))), S(0.285, 0.542, u))
    return { w: max(0.03, w), front: max(0.03, fore), back: max(0.03, back), cz }
  }

  return {
    raw,
    screen,
    row,
    toX,
    toZ,
    width,
    C,
    bed: (y) => bed(latitude(station(y))),
    profile,
    rise,
    cornealZ,
    sz,
    start,
  }
}

// Fit the back of the neck, the shoulder slope and the height of the
// binding in the same space as the chin. Geometry and surface relief
// use the same angular chart. Only the y axis is relative to the jaw.
export function studioNeckSections(D) {
  const [, , , eye, chin, s] = D.frame
  const [cornea, axis, , , , end] = D.side
  const z = D.eyeZ ?? 7.42
  const sz = ((chin - eye) * s) / (end - axis)
  const [half, contour, throat] = D.throat
  const depth = (x) => z + (x - cornea) * sz
  const rear = contour.map(depth).reverse()
  const oc = depth(D.vault[0])
  const back = studioSection(
    [-16, -11, -6, -4.5, -3, -1.5, 0, 1.2, 2.5, 4.1, 5.6, 7.44, 10.31],
    [Math.min(-12.41, rear[0] - 0.97), Math.min(-11.603, rear[0] - 0.53), ...rear, oc + 0.22, oc + 2.719],
  )
  const edge = studioSection(
    [0, 0.183, 0.502, 0.773, 0.936, 1],
    [...D.neckband.map((v) => (end - v) * sz), (chin - D.collar[0]) * s],
  )
  const [top, span] = D.trapezius
  const flare = (h) => {
    const u = Math.min(1, Math.max(0, (top - h) / span))
    return u * u * (3 - 2 * u)
  }
  const [wide, ...heights] = D.opening
  const front = studioSection(
    [0, 0.29, 0.55, 0.78, 0.94, 1].map((t) => wide * s * t),
    [D.collar[0], ...heights].map((y) => (chin - y) * s),
  )
  // As the shoulder flares, a single angle crosses a wider part of
  // the neckline. Intersect the front reading with that moving radius.
  // Evaluate it once per meridian to avoid re-solving at every stitch.
  const around = Array.from({ length: 105 }, (_, i) => (Math.PI * i) / 104)
  const spread = (h, theta) => flare(h) * (1 - 0.616 * Math.exp(-((theta / 0.913) ** 2)))
  const trim = around.map((theta) => {
    const side = edge(0.5 + 0.5 * Math.cos(theta))
    let low = -22,
      high = 6
    const f = Math.sin(theta)
    for (let i = 0; i < 15; i++) {
      const h = (low + high) * 0.5
      const radius = half * s + ((D.bun ? 19.18 : 21.45) - half * s) * spread(h, theta) + 0.569
      if (front(radius * f) > h) low = h
      else high = h
    }
    const weight = Math.max(0, Math.min(1, (theta - 0.639) / 1.269))
    return low + (side - low) * weight * weight * (3 - 2 * weight)
  })
  // A piece of cloth under tension cannot reproduce a kink between
  // the two independently read angles. Relax it along the binding.
  // Bring adjacent stations to a common height when the two views
  // disagree on the slope. Keep a slight rise toward the back.
  const blocks = []
  for (let i = 0; i < trim.length; i++) {
    blocks.push({ sum: trim[i] - 0.007 * i, n: 1 })
    while (blocks.length > 1) {
      const a = blocks.at(-2),
        b = blocks.at(-1)
      if (a.sum / a.n <= b.sum / b.n) break
      a.n += b.n
      a.sum += b.sum
      blocks.pop()
    }
  }
  let relaxed = blocks.flatMap(({ sum, n }) => Array(n).fill(sum / n)).map((y, i) => y + 0.007 * i)
  for (let i = 0; i < 17; i++)
    relaxed = relaxed.map((h, j, q) => (j > 0 && j + 1 < q.length ? 0.497 * h + 0.2515 * (q[j - 1] + q[j + 1]) : h))
  const hem = studioSection(around, relaxed)
  return { back, hem, spread, front, edge, depth, half: half * s, wind: depth(throat) }
}
