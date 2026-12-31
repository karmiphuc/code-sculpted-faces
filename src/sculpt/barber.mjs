import { knCol, knClamp, knMix, knStep, knRand, knTau, studioPath } from './math.mjs'
import { studioSection } from '../fit/section.mjs'

// Sweep a tapered strip through the tangent field. The two edge vertices
// straddle the guide so thin hairs keep a continuous normal around a curl.
// A single strip costs a third as many triangles as a triangular tube.
function studioFibre(p, line, wide, nx, ny, nz, root = 0.294, chart = 86) {
  const { sin, PI, hypot } = Math
  const end = line.length - 1
  p.group++
  let left,
    right,
    dx = 0,
    dy = 0,
    dz = 0
  for (let i = 0; i <= end; i++) {
    const u = i / end
    const a = line[i ? i - 1 : 0],
      b = line[i === end ? end : i + 1]
    const tx = b[0] - a[0],
      ty = b[1] - a[1],
      tz = b[2] - a[2]
    let x = ty * nz - tz * ny,
      y = tz * nx - tx * nz,
      z = tx * ny - ty * nx
    const length = hypot(x, y, z) || 1
    const align = (x * dx + y * dy + z * dz < 0 ? -1 : 1) / length
    dx = x * align
    dy = y * align
    dz = z * align
    const width = wide * (0.046 + (root + (1 - root) * sin(PI * u) ** 0.618) * (1 - 0.942 * u * u))
    const [px, py, pz] = line[i],
      tint = 0.802 + 0.254 * sin(u * 2.621)
    const v = p.vert(px - dx * width, py - dy * width, pz - dz * width, chart, u * 8, tint)
    const w = p.vert(px + dx * width, py + dy * width, pz + dz * width, chart + 0.031, u * 8, tint)
    if (i) p.I.push(left, right, w, left, w, v)
    left = v
    right = w
  }
}

function studioCoatTint(color, strength, silver = 0) {
  return color.map((v, i) => v * strength + silver * [0.242, 0.228, 0.201][i])
}

// The eccentric edge of a beard changes height quickly at the cheeks.
// Moving along its UVs to curl a hair can make the tip climb back up
// the face. Follow one meridian down the actual triangle mesh, and
// turn the strand around that line, in centimetres.
function studioFurrow(p, F) {
  const { base, W, H } = p.sheet
  const { P } = p
  const levels = Array.from({ length: W * H }, (_, i) => F.rise(P[(base + i) * 3 + 1]))
  return (s, t) => {
    const u = knClamp(s) * (W - 1),
      v = knClamp(t) * (H - 1)
    const x = Math.min(W - 2, Math.floor(u)),
      y = Math.min(H - 2, Math.floor(v))
    const du = u - x,
      dv = v - y
    const a = y * W + x,
      b = a + (du > dv ? 1 : W),
      c = a + W + 1
    const w = Math.abs(du - dv),
      r = Math.min(du, dv)
    const through = (l, m, h) => l * (1 - w - r) + m * w + h * r
    const vertex = (idx, j) => P[(base + idx) * 3 + j]
    const pt = [0, 1, 2].map((i) => through(vertex(a, i), vertex(b, i), vertex(c, i)))
    // Final head projection stretches the lip and jaw differently.
    // Interpolate in the projected triangle, then solve back to the
    // pen's coordinates, where the fibre will be emitted.
    let lo = Math.min(vertex(a, 1), vertex(b, 1), vertex(c, 1))
    let hi = Math.max(vertex(a, 1), vertex(b, 1), vertex(c, 1))
    if (hi > 152.32) {
      const y = through(levels[a], levels[b], levels[c])
      for (let j = 0; j < 13; j++) {
        const mid = (lo + hi) * 0.5
        if (F.rise(mid) < y) lo = mid
        else hi = mid
      }
      pt[1] = (lo + hi) * 0.5
    }
    return pt
  }
}

// Full beards have measured frontal half widths and side silhouettes.
// Each set of sections follows the sitter, from sideburns to the last mass
// of hair. Two tied ends grow separately from the bound Viking beard.
function studioLongBeard(p, A, frontAt, row) {
  const { abs, sin, cos, exp, max, min, PI } = Math,
    L = knMix,
    S = knStep
  const F = A.form,
    D = F.life,
    shape = D.beardShape
  const hand = shape.style === 'bound',
    grey = shape.style === 'silver',
    coiled = shape.style === 'round'
  const colour = knCol(shape.tone)
  const rand = knRand(A.seed + 237)
  const world = (v) => (v > D.frame[4] ? 152.32 - (v - D.frame[4]) * F.s : F.raw(v))
  const side = (z) => F.cornealZ + (z - D.side[0]) * F.sz
  const chart = shape.rings
  const section = (i) =>
    studioSection(
      chart.map((r) => r[0]),
      chart.map((r) => r[i]),
    )
  const width = section(1),
    near = section(2),
    far = section(3)
  const edge = studioSection([0, 0.141, 0.35, 0.571, 0.857, 1.118, 1.48, 1.807, 2.296, PI], shape.edge)
  const bottom = chart.at(-1)[0]
  const height = coiled ? bottom - 3.13 : bottom
  const clasp = hand ? world(shape.tie) : 0
  const claspZ = side((far(height) + near(height)) * 0.5) + 0.336
  const band = hand ? 0 : grey ? 32 : 64
  const boundary = (a) => {
    const u = abs(a)
    const fine = 0.127 * sin(18 * a) + 0.087 * cos(35 * a) + 0.053 * sin(59 * a + 0.25)
    const delta = D.mouth[7] - (coiled ? 444 : grey ? 401 : 390)
    const span = edge(min(PI, u)) + delta * S(0.581, 0.19, u)
    return (
      span +
      (fine * S(0.09, 0.66, u) -
        0.882 * S(2.242, 1.789, u) * S(0.114, 0.831, u) * (hand ? 0.56 : grey ? 0.484 : 0.843) -
        0.403 * S(0.816, 0.242, u)) /
        F.s
    )
  }
  const bed = (a, t) => {
    const u = abs(a)
    const h = L(boundary(a), height, t)
    const s = sin(a),
      c = cos(a)
    const rim = S(0.023, 0.26, t) * S(1.107, 0.861, t)
    const w =
      width(h) * F.s -
      (grey ? 0.697 : coiled ? 0.814 : 0.854) * rim -
      (coiled ? 0.552 : 0.071) * S(0.353, 0.71, t) * S(0.996, 0.896, t)
    const b = side(far(h)) + 0.66 * rim,
      f = side(near(h)) - 0.298 * rim
    const center = L(b, f, hand ? 0.427 : 0.397)
    const drop = (h - boundary(a)) * F.s
    const phase = (coiled ? 3.45 : 1.29) * drop
    const lift = S(0, 2.317, drop) * S(1.024, 0.867, t)
    const wave =
      0.083 * sin(21 * a + 0.512 * phase) + 0.091 * cos(31 * a - 0.373 * phase) + 0.177 * cos(7 * a + 0.231 * phase)
    const body = lift * wave
    const fork = hand ? S(0.588, 1, t) : 0
    const flow = grey ? 0.27 : coiled ? 0.066 : 0.096
    const arch = hand ? S(0.276, 1, t) * exp(-((s / 0.329) ** 2)) * 2.197 : 0
    const part = grey ? S(0.59, 1, t) * exp(-((s / 0.489) ** 2)) : 0
    const y =
      world(h) +
      0.743 * part +
      S(0.76, 1, t) * flow * (sin(37 * a) + 0.614 * sin(13 * a) + 0.643 * cos(5 * a)) +
      arch +
      fork * (clasp - world(height))
    const level = max(153.18, y)
    const source = row(level)
    const theta = knClamp(0.86 * a, -PI * 0.488, PI * 0.488)
    const x = source.w * sin(theta),
      z = frontAt(x, level, source)
    const mix = max(S(1.48, 2.122, u), S(0.611, L(3.821, 6.547, S(0.187, 0.967, u)), drop), S(154.193, 152.793, y))
    const thickness = coiled ? 0.651 : grey ? 0.369 : 0.379
    const sk = L(-0.198, thickness, S(0.042, 2.147, drop)) + body
    const wx = L(
      s * (w + body) + 0.879 * part * Math.tanh(s * 6.85),
      Math.tanh(s * 8.721) * (3.047 - 0.821 * cos(2 * a)),
      fork,
    )
    const wz = L(center + (c > 0 ? f - center : center - b) * c + c * body, claspZ + 0.812 * sin(2 * u), fork)
    return [L(x + sk * sin(theta), wx, mix), y, L(z + sk * cos(theta), wz, mix)]
  }
  const loose = true
  const segments = loose ? 98 : 78
  const start = p.P.length / 3
  p.on(4).use('hair', studioCoatTint(colour, grey ? 0.789 : hand ? 0.963 : 0.746))
  p.grid(
    segments,
    24,
    (u, t, q) => {
      const a = (u - 0.5) * knTau
      ;[q.x, q.y, q.z] = bed(a, t)
      q.u = 113 + a * 6
      q.v = band + 19 * t
      q.shade = 0.924 + 0.131 * sin(22 * a + sin(t * 9)) + 0.089 * cos(36 * a - 4 * t) - 0.112 * cos(5 * a + t * 3)
    },
    { flip: true },
  )
  const furrow = studioFurrow(p, F)
  for (let i = start; i < p.P.length / 3; i++) {
    const a = (p.U[2 * i] - 113) / 6,
      t = (p.U[2 * i + 1] - band) / 19
    const fall = (height - boundary(a)) * F.s * t
    const grow = S(0.146, L(2.142, 3.721, S(0.531, 1.243, abs(a))), fall)
    const blend = (1 - grow) * S(2.862, 1.719, abs(a))
    p.X[3 * i + 2] = 1 - blend
    const frost = grey ? (0.411 + 0.177 * cos(a * 13 + 0.721 * sin(13 * t))) * S(0.033, 0.389, t) : 0
    const central = (coiled ? 1.18 : 1.374) * S(0.798, 0.161, abs(a)) * S(0.83, 0.421, t)
    for (let k = 0; k < 3; k++) {
      const j = 4 * i + k
      p.C[j] = L(
        p.C[j] * (1 + (coiled ? 0.975 : 0.526) * central) + frost * [0.187, 0.179, 0.167][k] * (1 + 0.331 * central),
        A.skin[k] * [0.428, 0.274, 0.194][k],
        blend * 0.759,
      )
    }
  }
  // Protect the two halves of the part from each other. The bottom
  // closes inwards towards each binding, leaving daylight between them.
  const seam = p.group
  for (const k of [-1, 1]) {
    const base = p.P.length / 3
    p.grid(
      segments / 2,
      3,
      (u, v, q) => {
        const a = k * PI * u
        const end = bed(a, 1)
        q.x = L(end[0], hand ? k * 3.047 : 0, v)
        q.y = L(end[1], (hand ? clasp : world(bottom)) - 0.112, coiled ? v * (2 - v) : v)
        q.z = L(end[2], claspZ - 0.336, v)
        q.shade = 1.097
        q.u = 113 + a * 6
        q.v = band + 19 + v
      },
      { flip: k === 1 },
    )
    for (let i = base; i < p.G.length; i++) p.G[i] = seam
  }
  // The first few mm of cheek between hairs take their colour from
  // skin. Project the line of roots onto that skin in skull coordinates.
  for (const ring of F.rows)
    for (const i of ring) {
      const x = p.P[3 * i],
        y = p.P[3 * i + 1],
        z = p.P[3 * i + 2]
      if (y < 153.28 || y > 165.34 || z < -0.971) continue
      const R = row(y)
      const a = Math.asin(knClamp(x / R.w, -1, 1)) / 0.86
      const h = (D.frame[3] + (F.level[3] - F.rise(y)) / F.s - boundary(a)) * F.s
      const along = S(0.16, 0.739, abs(a))
      const m = S(-0.34 - 0.261 * along, 1.693 + 0.499 * along, h) * S(-0.911, 0.847, z)
      // The uncovered skin either side of a chin tuft is warm from
      // the lower lip and shaded by the whiskers at the corners.
      const exposed = exp(-((x / 3.171) ** 4) - ((y - 156.288) / 0.858) ** 2) * S(3.212, 5.764, z)
      const fog = exp(-(((h - 0.52) / 1.571) ** 2)) * 0.217 * along
      const q = 0.782 * m + fog
      if (q + exposed < 0.001) continue
      for (let j = 0; j < 3; j++) {
        const u = 4 * i + j
        const warm = (coiled ? [0.283, -0.176, -0.422] : grey ? [-0.089, 0.023, -0.028] : [0.146, -0.08, -0.16])[j]
        p.C[u] = L(p.C[u], min(p.C[u] * 0.419, colour[j] * 0.716 + p.C[u] * 0.097), q) * (1 + warm * exposed)
      }
    }
  const count = loose ? (D.source ? 1224 : 1849) : hand ? 798 : coiled ? 1201 : 1121
  for (let j = 0; j < count; j++) {
    const first = j % 6 === 0 || j % 9 === 1 || j % 15 === 7
    const a = (((j * 0.61803398875) % 1) - 0.5) * (j % 2 ? 4.718 : knTau)
    const u = a / knTau + 0.5,
      s = sin(a),
      c = cos(a)
    const eta = rand() * knTau
    const span = max(1.79, (height - boundary(a)) * F.s)
    const from = first ? (rand() * 0.642) / span : 0.018 + rand() * 0.961
    const reach = first ? 1.522 + 2.88 * rand() : coiled ? 1.439 + rand() * 3.07 : 2.061 + 6.44 * rand()
    const dur = min((hand ? 1 : 1 + rand() * (grey ? 0.064 : 0.096)) - from, reach / span)
    const fly = rand() ** 3.24
    const wide = (0.013 + 0.033 * rand()) * (first ? 0.747 : 1)
    const sway = (0.147 + 0.219 * rand() + 0.255 * fly) * (first ? 0.49 : 1) * (coiled ? 0.77 : 1)
    const depth = (0.193 + (grey ? 0.592 : 0.396) * rand() + 0.543 * fly) * (first ? 0.712 : 1)
    const speed = (coiled ? 10.751 : grey ? 10.237 : 7.91) * (0.899 + 0.161 * cos(eta * 5))
    const drift = (rand() - 0.5) * 0.638
    const path = studioPath(first ? 6 : 10, (t) => {
      const v = from + t * dur
      const pt = furrow(u, v)
      const ang = eta + speed * t
      const show = S(0, 0.296, t)
      const cleft = hand ? 1 - 0.855 * S(0.879, 1, v) : 1
      const chord = sway * (sin(ang) + 0.227 * sin(2.415 * ang)) + drift * t
      const offset = L(-0.052, depth * (0.757 * sin(PI * t) + 0.519 * cos(ang) + 0.631), show)
      pt[0] += cleft * (s * offset + c * show * chord)
      pt[2] += cleft * (c * offset - s * show * chord)
      // Do not converge to the pole at the end. Continue the last
      // few fibres out past the silhouette with different tangents.
      const ends = S(0.835, 1, v) * (hand ? 0 : grey ? 1.164 : 0.253) * show
      pt[0] += ends * s * (0.893 + chord)
      pt[2] += ends * c * (0.684 + 0.752 * chord)
      const below = max(0, v - 1)
      if (coiled && below > 0) {
        // Roll under the jaw at different radii. Leaving the hair
        // on a line of latitude would create a hard edge at the seam.
        const turn = S(0, 0.077, below) * (0.572 + 0.59 * abs(cos(eta)))
        pt[0] -= turn * s * 2.441
        pt[2] -= turn * c * 1.931
      }
      pt[1] -= below * min(16.84, span)
      return pt
    })
    const frost = (grey ? 0.896 : hand ? 0.168 : 0.045) * S(0.026, 0.247, from)
    const bright = rand() < frost ? (grey ? 0.548 : 0.121) + 0.91 * rand() : 0
    const hue = (0.562 + rand() * 2.161) * (hand ? 1.22 : 1)
    p.use('hair', studioCoatTint(colour, hue, bright))
    const twist = a + 1.329 * sin(eta * 4.317)
    studioFibre(p, path, wide, sin(twist), -0.194, cos(twist), 0.362, first ? 80 : 81)
  }
  if (hand) studioFalls(p, A, claspZ, colour)
  // The central tuft emerges below the lip, before the beard has begun
  // to project forward from the jaw. Let it fan into the fuller mass.
  if (coiled) {
    const center = F.toX(D.mouth[2])
    const edge = F.raw(D.mouth[7])
    const roots = studioHairRoot(p, F)
    for (let i = 0; i < (loose ? 166 : 84); i++) {
      const k = rand() - 0.5,
        x0 = center + 1.937 * k * (0.667 + 0.613 * rand())
      const y0 = edge - 0.132 - 0.453 * rand() - 0.327 * abs(k)
      const span = 1.837 + 1.729 * rand(),
        roll = rand() * knTau
      const tone = studioCoatTint(colour, 0.661 + 2.619 * rand(), rand() ** 4 * 0.416)
      p.use('hair', tone)
      const fibre = studioPath(6, (t) => {
        const y = y0 - t * span
        const x = x0 + k * t * 1.881 + 0.129 * sin(7 * t + roll)
        const skin = roots(x, y) ?? frontAt(x, y)
        const curl = 0.127 * cos(8 * t + roll)
        return [x, y, skin + L(-0.054, 0.123 + 0.314 * sin(t * PI) + 1.091 * t * t + curl, S(0, 0.296, t))]
      })
      studioFibre(p, fibre, 0.014 + 0.031 * rand(), 0.61 * sin(roll), -0.21, 1, 0.314, 79)
    }
  }
}

function studioFalls(p, A, to, colour) {
  const { cos, sin, min, max } = Math,
    rand = knRand(A.seed + 881)
  const F = A.form
  const drop = (A.form.life.beardShape.tie - A.form.life.frame[4]) * F.s
  const finish = (A.form.life.beardShape.end - A.form.life.frame[4]) * F.s
  const bind = 152.32 - drop
  for (const k of [-1, 1]) {
    const x = k * 3.047
    const locate = (a, t, d = 0) => {
      const spread = knStep(0.018, 0.537, t)
      const u = a + sin(t * 3.441) * 0.576
      const r = (0.771 + spread * 0.64) * (1 - 0.763 * knStep(0.537, 1, t)) + d
      return [
        x + r * sin(u) + 0.414 * k * sin(3.51 * t),
        knMix(bind + 0.321, 152.32 - finish, t),
        to + r * 0.974 * cos(u) + 1.423 * t * t,
      ]
    }
    p.use('hair', studioCoatTint(colour, 0.779))
    p.grid(
      26,
      12,
      (s, t, q) => {
        ;[q.x, q.y, q.z] = locate(knTau * s, t)
        q.shade = 0.711 + 0.206 * sin(38 * s)
        q.u = 109 + s * 9
        q.v = 96 + 9 * t
      },
      { flip: true },
    )
    for (let j = 0; j < 176; j++) {
      const a = j * 2.39996,
        phase = rand() * knTau
      const size = rand() * 0.43
      const path = studioPath(7, (t) => {
        const pt = locate(
          a + 0.286 * cos(8 * t + phase),
          t,
          -0.104 + knStep(0, 0.326, t) * (size + 0.473 + 0.312 * sin(phase + 9 * t) + 0.246 * t * sin(a)),
        )
        pt[1] += t * t * 1.189 * sin(phase)
        return pt
      })
      p.use('hair', studioCoatTint(colour, 0.95 + 1.83 * rand(), 0.273 * rand()))
      studioFibre(p, path, 0.036, sin(a + phase), 0, cos(a + phase))
    }
    // Short ends break the silhouette all the way around each knot.
    for (let j = 0; j < 30; j++) {
      const a = knTau * rand()
      const from = rand() * 0.59,
        phase = rand() * knTau
      const line = studioPath(6, (t) => {
        const v = from + (1.126 - from) * t
        const pt = locate(
          a + 0.249 * sin(5.84 * t + phase),
          min(1, v),
          -0.119 + 0.713 * t + 0.168 * sin(7.614 * t + phase) * t,
        )
        pt[1] -= max(0, v - 1) * 6.771
        return pt
      })
      p.use('hair', studioCoatTint(colour, 0.882 + 1.214 * rand(), 0.196 * rand()))
      studioFibre(p, line, 0.026, sin(a), 0, cos(a))
    }
    // The leather wrap constrains both sets of hairs at the knot.
    for (let j = 0; j < 3; j++) {
      p.use('leather', j === 1 ? 0x39261b : 0x56392a)
      p.tube(
        studioPath(16, (t) => [
          x + 0.898 * sin(t * knTau),
          bind + 0.348 * j - 0.298 + 0.209 * sin(knTau * t + j),
          to + 0.904 * cos(t * knTau),
        ]),
        0.226,
        { seg: 5, cap: '' },
      )
    }
  }
}

// Intersect a root with the actual skin triangles. Near a nostril the
// continuous nose surface and its triangles can be several mm apart.
// Work in the same coordinates as the rest of the pen before projection.
function studioHairRoot(p, F) {
  const { P } = p
  const bins = new Map()
  for (let y = 1; y < F.rows.length; y++) {
    const lo = F.rows[y - 1],
      hi = F.rows[y]
    for (let x = 1; x < lo.length; x++) {
      const a = 3 * lo[x - 1]
      if (P[a + 1] < 152.42 || P[a + 1] > 160.84 || P[a + 2] < 1.262 || Math.abs(P[a]) > 6.4) continue
      const b = 3 * lo[x],
        c = 3 * hi[x],
        d = 3 * hi[x - 1]
      for (const [j, k] of [
        [b, c],
        [c, d],
      ]) {
        const minX = Math.floor(Math.min(P[a], P[j], P[k]))
        const maxX = Math.floor(Math.max(P[a], P[j], P[k]))
        const minY = Math.floor(Math.min(P[a + 1], P[j + 1], P[k + 1]))
        const maxY = Math.floor(Math.max(P[a + 1], P[j + 1], P[k + 1]))
        for (let u = minX; u <= maxX; u++)
          for (let v = minY; v <= maxY; v++) {
            const key = u + v * 32
            if (!bins.has(key)) bins.set(key, [])
            bins.get(key).push(a, j, k)
          }
      }
    }
  }
  return (x, y) => {
    const cells = bins.get(Math.floor(x) + 32 * Math.floor(y))
    if (!cells) return
    for (let i = 0; i < cells.length; i += 3) {
      const a = cells[i],
        b = cells[i + 1],
        c = cells[i + 2]
      const dx = P[b] - P[a],
        dy = P[b + 1] - P[a + 1]
      const qx = P[c] - P[a],
        qy = P[c + 1] - P[a + 1]
      const det = dx * qy - dy * qx
      const sx = x - P[a],
        sy = y - P[a + 1]
      const u = qx * sy - qy * sx,
        v = dy * sx - dx * sy
      if (det > 0 && u <= 0 && v <= 0 && -u - v <= det)
        return P[a + 2] - (u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2])) / det
    }
  }
}

// The upper moustache grows in pairs. Each half has a line of roots and
// a combed edge. A small gap can open at the bottom of a dense part or
// disappear where sparse strands cross the groove under the nose.
function studioBrush(p, A, frontAt) {
  const F = A.form,
    D = F.life,
    m = D.moustache
  const { sin, cos, PI, abs, min, max, exp } = Math
  const S = knStep,
    L = knMix
  const hue = knCol(m.tint),
    full = m.cover
  const rand = knRand(A.seed + 1737)
  const root = studioHairRoot(p, F)
  const n = m.arc.length - 1
  const strand = [0, 1, 2, 3].map((j) =>
    studioSection(
      m.arc.map((_, i) => i / n),
      m.arc.map((r) => r[j]),
    ),
  )
  const [part, gap, rake, projection, returnAtEnd, curl, wire, salt] = D.comb
  const wax = A.whisker === 'curl'
  const heavy = !!D.beardShape
  const shoe = A.whisker === 'shoe' || A.whisker === 'taper'
  const coiled = D.crop?.curl > 1 || D.beardShape?.style === 'round'
  const centre = F.toX(D.mouth[2])
  const ms = F.s
  const layer = full > 0.48
  const count = Math.round(355 * L(0.283, 1, S(0.17, 0.806, full)))
  // The undercoat replaces a few of the short inside fibres. Preserve
  // the total area budget of the assembled heads with their equipment.
  const total = full > 0.777 ? count + 32 : count
  const bundle = layer ? total - 24 : total
  // A long turn down the sides needs more roots than the short
  // segment across the philtrum. Sample by the arclength of the two
  // outlines, with a little extra weight at the centre of the part.
  const lengths = [0]
  for (let i = 1; i <= n; i++) {
    const line = m.arc[i]
    const a = m.arc[i - 1]
    lengths.push(
      lengths.at(-1) + 0.5 * (Math.hypot(line[0] - a[0], line[1] - a[1]) + Math.hypot(line[2] - a[2], line[3] - a[3])),
    )
  }
  const along = studioSection(
    lengths.map((x, i) => L(i / n, x / lengths[n], 0.69)),
    lengths.map((_, i) => i / n),
  )
  const height = (u) => max(strand[1](u), D.nose[4] + ((heavy ? 0.172 : 0.302) - 0.387 * S(0.187, 0.639, u)) / ms)
  function bed(k, u, v) {
    const top = height(u),
      bottom = max(top + 0.294 / ms, strand[3](u))
    const gapAtRoot = 0.1 * part * exp((-u * u) / 0.028),
      opening = 0.1 * gap * exp((-u * u) / 0.039)
    const a = strand[0](u) * ms + gapAtRoot,
      b = strand[2](u) * ms + opening
    const reach = knClamp(v, -0.16, 1.449)
    const x = centre + k * L(a, b, reach)
    const bias = k * (0.067 * sin(4.103 * u + full * 18.4) + 0.082 * cos(3.217 * u + full * 5.731)) * (0.38 + 0.642 * v)
    const y = min(
      F.raw(D.nose[4] + ((heavy ? 0.061 : 0.193) - 0.418 * S(0.271, 0.639, u)) / ms),
      F.raw(L(top, bottom, reach)) + bias,
    )
    // On a narrow chin an inherited horseshoe can reach the turn
    // of the jaw. Let its tips follow the narrowing with the cheek.
    const w = F.row(y).w
    const reachX = abs(x) / w
    const jaw = reachX > 0.683 ? (0.683 + 0.139 * Math.tanh((reachX - 0.683) / 0.139)) * w : abs(x)
    return [Math.sign(x) * jaw, y]
  }
  // The central mass turns away from the face. At the sides it approaches
  // the skin again or becomes the first lock in the beard. Projecting end
  // hairs on a curled moustache clear the cheek on both sides.
  function volume(u, v) {
    const lift = sin(PI * knClamp(v)) ** 0.928
    const wing = wax ? S(0.297, 0.973, u) : 0
    const fade = heavy ? 1 : 1 - 0.635 * S(0.576, 1.018, u)
    const thickness = (0.064 * projection * (1 - 0.21 * u) + 0.037 * cos(24 * u + v * 3.782)) * lift
    const rim = 0.071 * returnAtEnd * S(0.127, 0.837, v)
    return 0.043 + fade * (thickness + rim) + wing * (0.592 + 0.92 * v) + 0.171 * S(0.271, 0.779, u) * (heavy ? 1 : 0)
  }
  function rootLevel(k, u, v) {
    const [x, y] = bed(k, u, v)
    return root(x, y) ?? frontAt(x, y)
  }
  // Filter the shadow footprint of the actual guides on the composited
  // skin. The colour fades beyond the roots. Do not cast this shadow
  // on a clay head that has had the hair removed.
  const pads = []
  for (const k of [-1, 1])
    for (let j = 0; j <= 23; j++) {
      const u = j / 23
      const [x, y] = bed(k, u, 0.073)
      const [r, h] = bed(k, u, 0.938)
      const w = (0.218 + full * 0.281) * (0.743 + 0.347 * sin(6.41 * u + 1.476))
      const dx = r - x,
        dy = h - y
      pads.push([x, y, dx, dy, 1 / (dx * dx + dy * dy + 0.003), 1 / (w * w), S(1.073, 0.838, u)])
    }
  for (const row of F.rows)
    for (const i of row) {
      const x = p.P[3 * i],
        y = p.P[3 * i + 1],
        z = p.P[3 * i + 2]
      if (abs(x) > 5.891 || z < 1.69 || y < 153.537 || y > 160.547) continue
      let cover = 0
      for (let j = 0; j < pads.length; j++) {
        const [a, b, dx, dy, inv, scale, fade] = pads[j]
        if (abs(a - x) > 1.761) continue
        const t = knClamp(((x - a) * dx + (y - b) * dy) * inv)
        const gap = ((x - a - dx * t) ** 2 + (y - b - dy * t) ** 2) * scale
        const w = gap > 4.776 ? 0 : exp(-gap) * (0.826 + 0.173 * sin(PI * t)) * fade
        cover = max(w, cover)
      }
      const shade = (0.177 + 0.693 * full) * cover * S(160.553, 160.104, y)
      if (shade < 0.001) continue
      for (let j = 0; j < 3; j++) {
        const t = 4 * i + j
        p.C[t] = L(p.C[t], min(p.C[t] * 0.416, hue[j] * 0.814 + 0.056 * p.C[t]), shade)
      }
    }
  for (const k of [-1, 1]) {
    if (layer) {
      p.use(
        'hair',
        hue.map((v, j) => v * 0.693 + A.skin[j] * (1 - full) * 0.104),
      )
      p.grid(
        28,
        6,
        (s, t, q) => {
          const u = 0.014 + 0.915 * s
          const edge = 0.281 + 0.077 * sin(48 * u + 1.4 * k) + 0.048 * cos(23.79 * u)
          const v = L(edge, 0.832 + 0.059 * sin(39.7 * u + k), t)
          const [x, y] = bed(k, u, v)
          q.x = x
          q.y = y
          const inside = 0.391 * (1 - S(0, 0.316, t)) + 0.237 * S(0.739, 1, t) + 0.269 * S(0.781, 1, s)
          q.z = rootLevel(k, u, v) + 0.668 * volume(u, v) - inside - 0.074
          q.u = 191 + u * 6
          q.v = 2.1 * v
          q.shade = 0.834 + 0.091 * sin(38.176 * u + v * 3.819) - 0.089 * v
        },
        { flip: k > 0 },
      )
    }
    for (let i = 0; i < bundle; i++) {
      const phase = rand() * knTau
      const light = rand()
      const broad = rand()
      const fly = rand() < 0.067
      const centreline = along(rand() ** (1.336 - 0.126 * full))
      const start = centreline * (wax ? 0.713 : shoe ? 0.97 : 0.956)
      const swing = (rake * (0.261 + rand() * 1.301) + 0.211 * (rand() - 0.488)) * (1 - 0.393 * start)
      const turn = wax ? 0.287 * centreline ** 2 : 0
      const finish = knClamp(start + swing + turn - 0.075 * (1 - centreline), -0.021, 1.012)
      const t0 = (rand() - 0.208) * (0.521 + 0.417 * (1 - full))
      const drape = (heavy ? 0.169 : shoe ? 0.207 : coiled ? 0.082 : 0.081) * S(0.067, 0.272, start)
      const inner = (heavy ? 0.162 : shoe ? 0.46 : coiled ? 0.111 : 0.031) * S(0.417, 0, start)
      const t1 =
        (0.586 + 0.253 * full + 0.521 * rand() + drape + inner + (fly ? 0.218 : 0)) *
        (1 - (wax ? 0.362 : 0) * start * start)
      const top = bed(k, start, t0)
      const base = root(top[0], top[1]) ?? frontAt(top[0], top[1])
      const tail = bed(k, finish, t1)
      const level = root(tail[0], tail[1]) ?? frontAt(tail[0], tail[1])
      const height = volume(0.5 * (start + finish), 0.539) * (0.493 + 0.635 * rand())
      const tip = volume(finish, 0.979) * (0.514 + 0.756 * rand())
      const depth = (0.341 + 0.69 * rand()) * (fly ? 1.376 : 1)
      const sway = 0.1 * curl * (0.341 + 0.716 * rand())
      const mid = bed(k, (start + finish) * 0.5, L(t0, t1, 0.532))
      const high = root(mid[0], mid[1]) ?? frontAt(mid[0], mid[1])
      const controlZ = L(0.5 * (base + level), high, 0.693) + height * depth
      const path = studioPath(7, (t) => {
        const ease = L(t, t * (2 - t), 0.091 + 0.126 * start)
        const u = L(start, finish, ease)
        const v = L(t0, t1, t)
        const pt = bed(k, u, v)
        const bend = sin(PI * t)
        const drift = k * sway * bend * cos(phase + (coiled ? 12.716 : 5.246) * t)
        pt[0] += drift + 0.186 * k * t * t * sin(phase) + 0.069 * t * cos(phase + 0.731)
        pt[1] +=
          sway * bend * sin(phase + 7.26 * t) +
          (0.182 + 0.104 * full) * t * t * cos(phase + 2) +
          0.23 * bend * (wax ? S(0.463, 0.769, u) : 0)
        const rootZ = root(pt[0], pt[1]) ?? frontAt(pt[0], pt[1])
        const z = L(base - 0.064, level + tip * depth, t)
        const arc = 4 * t * (1 - t) * (controlZ - 0.5 * (base + level + tip * depth))
        const clear = 0.009 + 0.048 * bend + 0.45 * sway * sin(phase + 4 * t)
        const soft = heavy ? 0.151 : shoe ? 0.117 : 0.076
        const hair = max(z + arc, rootZ + clear) + sway * 0.447 * sin(phase + 6 * t)
        pt[2] = L(z + arc, max(rootZ + soft * bend + 0.031, hair), S(0, 0.227, t))
        return pt
      })
      const silver = light < salt ? 0.192 + 0.644 * rand() : 0.016 * rand()
      const strength = 0.491 + 1.46 * rand()
      const width = wire * (0.008 + 0.021 * broad) * (fly ? 0.613 : 1)
      const angle = k * (0.196 + 1.807 * (rand() - 0.5) + 0.62 * start)
      p.use('hair', studioCoatTint(hue, strength, silver))
      studioFibre(p, path, width, sin(angle), -0.138 + 0.347 * cos(phase), cos(angle), 0.139, 83)
    }
  }
}

// Cropped beards and a few days of growth have no long point under the
// mandible. The hairs grow directly from the cheek, jaw and chin pad.
// Sample the *finished* jaw. Beard growth crosses the seam between
// the neck and the moving jaw, so a height on the bare head alone will
// miss the double chin or put a hair behind the skin. Bucket triangles
// in azimuth and height. A ray can meet several overlapping surfaces.
// Keep the outermost intersection and its actual cut normal.
function studioFollicles(p, F) {
  const { P, I } = p
  const { sin, cos, atan2, floor, hypot, min, max, abs } = Math
  const [lo, hi] = F.rimIndices
  const base = F.rows[0][0],
    end = F.rows.at(-1).at(-1) + 3
  const cells = new Map()
  const origin = -1.372
  const valid = (i) => (i >= lo && i < hi) || (i >= base && i < end)
  const angles = new Array(P.length / 3)
  const rig = (i) => p.K[4 * i] + (p.K[4 * i + 1] - p.K[4 * i]) * p.K[4 * i + 2]
  const angle = (i) => angles[i] ?? (angles[i] = atan2(P[3 * i], P[3 * i + 2] - origin))
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i],
      b = I[i + 1],
      c = I[i + 2]
    if (!valid(a) || !valid(b) || !valid(c)) continue
    const y = P[3 * a + 1],
      y1 = P[3 * b + 1],
      y2 = P[3 * c + 1]
    const top = floor(max(y, y1, y2) * 2),
      bottom = floor(min(y, y1, y2) * 2)
    if (top < 284 || bottom > 333) continue
    const u = angle(a),
      v = angle(b),
      w = angle(c)
    const left = floor(min(u, v, w) * 24),
      right = floor(max(u, v, w) * 24)
    if (left > 52 || right < -52 || right - left > 89) continue
    const x = P[3 * a],
      z = P[3 * a + 2] - origin
    const ux = P[3 * b] - x,
      uy = y1 - y,
      uz = P[3 * b + 2] - z - origin
    const vx = P[3 * c] - x,
      vy = y2 - y,
      vz = P[3 * c + 2] - z - origin
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const length = hypot(nx, ny, nz)
    if (length < 1e-8) continue
    const tri = [
      x,
      y,
      z,
      ux,
      uy,
      uz,
      vx,
      vy,
      vz,
      nx / length,
      ny / length,
      nz / length,
      a >= lo && a < hi ? 1 : 0,
      rig(a),
      rig(b),
      rig(c),
    ]
    for (let m = bottom; m <= top; m++)
      for (let l = left; l <= right; l++) {
        const code = m * 128 + l
        if (!cells.has(code)) cells.set(code, [])
        cells.get(code).push(tri)
      }
  }
  return (a, y, collar = false) => {
    const s = sin(a),
      c = cos(a)
    const bucket = cells.get(floor(y * 2) * 128 + floor(a * 24))
    let hit,
      outer = 0
    if (!bucket) return
    for (const t of bucket) {
      if (collar && t[12] !== 1) continue
      const x = t[2] * s - t[0] * c,
        dy = y - t[1]
      const u = t[3] * c - t[5] * s,
        v = t[6] * c - t[8] * s
      const det = u * t[7] - v * t[4]
      if (abs(det) < 1e-9) continue
      const m = (x * t[7] - dy * v) / det,
        n = (dy * u - x * t[4]) / det
      if (m < -1e-7 || n < -1e-7 || m + n > 1.0000001) continue
      const r = s * (t[0] + m * t[3] + n * t[6]) + c * (t[2] + m * t[5] + n * t[8])
      if (r > outer) {
        outer = r
        const sign = t[9] * s + t[11] * c >= 0 ? 1 : -1
        // A follicle on the throat inherits the movement of its triangle.
        const bone = knClamp(t[13] + m * (t[14] - t[13]) + n * (t[15] - t[13]), 2, 4)
        hit = [s * r, y, origin + c * r, sign * t[9], sign * t[10], sign * t[11], t[12], bone]
      }
    }
    return hit
  }
}

// A short hair leaves the skin along the normal, then bends down
// towards the jaw. Along its underside, gravity runs backwards, towards
// the throat. Twist the strip about that guide to catch a little rim light.
function studioDown(p, root, brush, size, wide, phase, turn, loops, steps, chart) {
  const { sin, cos, hypot, PI } = Math
  const [x, y, z, nx, ny, nz] = root
  const j = Math.floor(root[7])
  p.on(j, Math.min(4, j + 1), root[7] - j)
  const d = hypot(nx, nz) || 1
  const tx = nz / d,
    tz = -nx / d
  const dx = (nx * ny) / d,
    dy = -d,
    dz = (nz * ny) / d
  const anchor = Math.min(0.048, 0.014 + size * 0.077)
  const bend = 0.346 + 0.136 * sin(phase * 2.796)
  const path = studioPath(steps, (t) => {
    const wave = phase + loops * t
    const along = t * size * (0.893 + 0.121 * cos(phase))
    const amount = size * sin(PI * t * 0.814)
    const skew = along * turn + amount * brush * sin(wave)
    const lift = -anchor * (1 - t) + amount * (bend + 0.179 * brush * cos(wave)) + 0.169 * along
    return [x + nx * lift + along * dx + tx * skew, y + ny * lift + along * dy, z + nz * lift + along * dz + tz * skew]
  })
  const yaw = sin(phase * 1.789) * 1.17
  studioFibre(p, path, wide, nx * cos(yaw) + tx * sin(yaw), ny * cos(yaw), nz * cos(yaw) + tz * sin(yaw), 0.291, chart)
}

function studioStubble(F) {
  const D = F.life
  const S = knStep
  const { abs, exp } = Math
  const { edge, salt, fall, turn, upper, tuft } = D.shave
  const positions = [0, 0.229, 0.423, 0.677, 0.882, 1.113, 1.372, 1.598, 1.8]
  const y = (v) => F.level[0] + (D.frame[4] - v) * F.s
  const slice = (i) =>
    studioSection(
      positions,
      edge.map((q) => y(q[i])),
    )
  const roof = slice(0),
    floor = slice(1)
  const center = F.toX(D.mouth[2])
  const lip = y(D.mouth[3]),
    nose = y(D.nose[4])
  const growth = (a, h) =>
    S(roof(a) + 0.194, roof(a) - 1.176, h) *
    S(floor(a) - 0.473, floor(a) + 1.153, h) *
    S(1.809, 1.343, a) *
    (D.whisker === 'down' ? S(0.762, 0.227, a) : 1)
  function coverage(x, level, z) {
    const dx = x - center,
      k = abs(dx)
    const a = abs(Math.atan2(x, z + 1.372))
    const body = growth(a, level)
    const chin = tuft[2] * exp(-((dx / tuft[0]) ** 2) - ((y(tuft[1]) - level) / 0.389) ** 2)
    const f = level - lip + 0.162 * k
    const brush = upper * S(0.163, 0.627, f) * S(nose - 0.067, nose - 0.633, level) * S(3.581, 2.31, k)
    return Math.max(body, chin, brush) * S(-2.286, -0.536, z)
  }
  return { floor, roof, growth, center, lip, nose, coverage, y, salt, fall, turn, upper, tuft }
}

function studioBristles(p, A) {
  const F = A.form,
    D = F.life,
    map = studioFollicles(p, F)
  const { abs, cos, sin, min, max } = Math
  const r = knRand(A.seed + 5183),
    S = knStep,
    L = knMix
  const { floor, roof, growth, center, lip, nose, tuft, upper, y, salt, fall, turn } = studioStubble(F)
  const tone = knCol(D.paint[1])
  const count = Math.round(3844 * (D.whisker === 'down' ? 0.292 : 1))
  const underside = D.source ? 0 : (D.shave.extra ?? 0)
  const gloss = knStep(0.277, 0.817, A.age)
  const patch = D.whisker === 'down'
  const fade = D.source ? 0.466 : 0
  const grey = L(salt, gloss * 0.714, fade)
  const width = (D.mouth[4] - D.mouth[0]) * F.s * 0.481
  let n = 0
  for (let j = 0; j < (count + underside) * 6 && n < count + underside; j++) {
    const low = n >= count
    const part = r(),
      shadow = !low && part < 0.153 * upper,
      spot = !low && part > 0.997 - (patch ? 0.047 : 0.018) * tuft[2]
    const a = (r() - 0.5) * (patch ? 1.493 : 3.514)
    const h = abs(a)
    const level = L(floor(h), low ? min(roof(h), F.level[0] + 1.676) : roof(h), r())
    const angle = r() * knTau
    let b = a,
      Y = level
    if (shadow || spot) {
      const span = spot ? tuft[0] * 1.296 : width * 0.973
      const u = 2 * r() - 1,
        x = center + u * span * (spot ? 0.168 + 0.861 * r() : 1)
      b = Math.atan2(x, F.cornealZ + 1.998)
      Y = spot
        ? y(tuft[1]) + (0.463 * sin(angle) + 0.067 * cos(u * 6)) * (0.147 + 0.779 * r())
        : L(lip + 0.519 - 0.163 * abs(x), nose - 0.236 - 0.194 * abs(x), r())
    } else if (r() > growth(h, level) * 1.296 * S(1.673, 0.935, h) * S(0.176, 1.269, roof(h) - floor(h))) continue
    const root = map(b, Y)
    if (!root) continue
    const x = root[0],
      v = root[1],
      z = root[2]
    if (!low && !shadow && !spot && root[6] === 1 && (patch || r() > 0.156)) continue
    if (patch && (z < F.cornealZ - 0.91 || r() < 0.59 * S(0.189, 0.627, abs(a)))) continue
    if (shadow && Math.abs(x) < 0.972 && z > F.cornealZ + 2.63) continue
    const white =
      r() <
      grey * (spot ? 0.213 : shadow ? 0.296 : 1.102) * S(F.level[0] - (low ? 3.441 : 1.969), F.level[0] + 0.284, v)
    const value = 0.482 + 1.478 * r()
    const silver = white ? 1.044 + 2.166 * r() : 0.066 * r()
    const size =
      (0.146 + 0.276 * D.tuft) *
      (0.991 + (underside > 0 ? 0.173 : 0)) *
      (0.641 + 0.674 * r()) *
      (spot ? 0.93 * tuft[2] : shadow ? 0.671 : 0.693 + 0.333 * S(0.98, 0.05, h))
    const wind = shadow ? Math.sign(x - center) * 0.498 : Math.sign(a) * (turn + 0.259 * sin(3 * h))
    const wide = (0.0067 + 0.0136 * r()) * (white ? 1.194 : patch ? 0.969 : 1.188)
    p.use('hair', studioCoatTint(tone, value, silver))
    studioDown(p, root, 0.045, size, wide, angle, wind + 0.693 * (r() - 0.5), fall, 2, white ? 76 : 77)
    n++
  }
}

// Keep the finest guard hairs against a softly stippled field all
// the way from the edge of the cheek to the underside of the jaw.
function studioPepper(p, start, F) {
  const { P, C, X } = p
  const { coverage, salt } = studioStubble(F)
  const D = F.life,
    tint = knCol(D.paint[1]),
    patch = D.whisker === 'down'
  const [lo, hi] = F.rimIndices
  const end = F.rows.at(-1).at(-1) + 1
  for (const [low, high] of [
    [start, end],
    [lo, hi],
  ]) {
    for (let i = low; i < high; i++) {
      const y = P[3 * i + 1]
      if (y > F.level[3] || y < F.level[0] - 6) continue
      const x = P[3 * i],
        z = P[3 * i + 2]
      const mask = knClamp(coverage(x, y, z))
      if (mask < 0.001) continue
      const grain = 0.791 + 0.134 * Math.sin(13.89 * x + 3.719 * y) * Math.cos(18.931 * y + 15.69 * z)
      const lowLight = mask * grain * D.tuft
      const field = lowLight * (patch ? 0.163 : 0.545 - 0.166 * salt)
      if (low === lo) X[i * 3 + 2] = 1 - lowLight * 0.216
      for (let j = 0; j < 3; j++) {
        const idx = i * 4 + j
        C[idx] = knMix(C[idx], tint[j] * 0.561 + 0.032 * salt, field)
      }
    }
  }
}

// The upper and lower edge of each beard are registered independently
// on the face. Sample the arc about the throat, rather than the jaw
// hinge, to keep a hair on the same patch as it crosses that seam.
function studioCropLine(F) {
  const D = F.life
  const stations = [0, 0.296, 0.524, 0.773, 0.99, 1.21, 1.413, 1.659]
  const y = (v) => F.level[0] + (D.frame[4] - v) * F.s
  const edge = (j) =>
    studioSection(
      stations,
      D.crop.edge.map((q) => y(q[j])),
    )
  const radius = studioSection(
    stations,
    D.crop.edge.map(([x, , z]) => Math.hypot(x * F.s, F.cornealZ + (z - D.side[0]) * F.sz + 1.372)),
  )
  return { top: edge(3), base: edge(1), y, radius }
}

// At the underside of the chin a horizontal ray only sees the
// front edge. Sample the fan of triangles beneath it by area, keeping
// the roots outside the supporting throat even on a thick neck.
function studioUnderChin(p, F, skin) {
  const { P, I } = p
  const first = F.rows[0][0]
  const faces = []
  let area = 0
  for (let i = 0; i < I.length; i += 3) {
    if (I[i] < first || I[i] > F.underChin) continue
    const a = I[i + 1] * 3,
      b = I[i + 2] * 3,
      c = I[i] * 3
    const level = (P[a + 1] + P[b + 1] + P[c + 1]) / 3 - F.level[0]
    if (level > 3.27 || Math.max(P[a + 2], P[b + 2], P[c + 2]) < 1.693) continue
    const u = [0, 1, 2].map((j) => P[a + j] - P[c + j])
    const v = [0, 1, 2].map((j) => P[b + j] - P[c + j])
    const nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0]
    const weight = Math.hypot(nx, ny, nz)
    if (weight < 1e-6) continue
    const amount = weight * (0.174 + 0.826 * knStep(0.07, -0.47, ny / weight)) * knStep(3.27, 1.331, level)
    area += amount
    faces.push([area, u, v, c])
  }
  return (r) => {
    const draw = area * r()
    let left = 0,
      right = faces.length - 1
    while (left < right) {
      const mid = (left + right) >> 1
      if (faces[mid][0] < draw) left = mid + 1
      else right = mid
    }
    const [, u, v, c] = faces[left]
    const f = Math.sqrt(r()),
      t = r()
    const [x, y, z] = [0, 1, 2].map((j) => P[c + j] + f * (u[j] + t * (v[j] - u[j])))
    const a = Math.atan2(x, z + 1.372)
    const collar = skin(a, y, true)
    if (!collar || Math.hypot(x, z + 1.372) < Math.hypot(collar[0], collar[2] + 1.372) + 0.026) return
    // The direction changes continuously from the chin pad into
    // the underside. Follow gravity even below the horizontal part.
    const slope = knStep(1.813, -0.52, y - F.level[0]) * (0.434 + 0.249 * r())
    return [x, y, z, Math.sin(a) * Math.cos(slope), -Math.sin(slope), Math.cos(a) * Math.cos(slope), 0, 4]
  }
}

function studioCropHair(p, A) {
  const F = A.form,
    D = F.life
  const { depth, curl, age, tint, patch } = D.crop
  const skin = studioFollicles(p, F)
  const under = studioUnderChin(p, F, skin)
  const { top, base, y, radius } = studioCropLine(F)
  const { abs, sin, cos } = Math
  const coil = curl > 1,
    pale = !coil && age > 0.49
  const r = knRand(A.seed + 5183),
    S = knStep,
    L = knMix,
    colour = knCol(tint)
  const loose = true
  const total = loose ? (coil ? 5012 : pale ? 2707 : 3024) : coil ? 1792 : pale ? 1694 : 1349
  const early = pale ? 0.367 : coil ? 0.273 : 0.218
  const filler = pale ? 0 : Math.floor((coil ? 0.438 : 0.247) * total)
  for (let i = 0; i < filler; i++) {
    const root = under(r)
    if (!root) continue
    const angle = Math.atan2(root[0], root[2] + 1.372)
    const length = (0.661 + 0.784 * r()) * depth * (coil ? 1.119 : 1.023)
    const wave = knTau * r()
    p.use('hair', studioCoatTint(colour, 0.599 + 1.17 * r(), r() ** 9 * 0.133))
    studioDown(
      p,
      root,
      0.241,
      length,
      0.012 + 0.023 * r(),
      wave,
      0.137 * Math.sign(angle) + 0.579 * (r() - 0.5),
      6.931,
      5,
      85,
    )
  }
  let j = 0
  for (let pass = 0; j < total && pass < total * 5; pass++) {
    const spot = r() < (pale ? 0.014 : coil ? 0.034 : 0.023)
    let a = (r() - 0.5) * 3.313
    const h = abs(a)
    const floor = base(h),
      roof = top(h)
    const u = r()
    const v = u ** (pale ? 0.934 : 1.112)
    const phase = r() * knTau
    let level = L(floor, roof, v)
    if (spot) {
      const t = r() ** 0.832,
        phi = r() * knTau
      const x = F.toX(D.mouth[2]) + t * patch[2] * F.s * sin(phi) * (0.951 + 0.193 * cos(phi))
      level = y(L(patch[0], patch[1], 0.472 + 0.663 * t * cos(phi))) - 0.118 * sin(phase)
      a = Math.atan2(x, F.cornealZ + 1.769)
    } else {
      const rim = S(roof + 0.18, roof - 2.371, level)
      const rear = S(1.658, 1.264, h)
      const turn = S(floor - 0.181, floor + 0.992, level)
      const coverage = early + (1 - early) * rim * turn
      if (r() > coverage * rear * (0.836 + 0.139 * sin(17 * a - 3.267 * level))) continue
    }
    const root = skin(a, level)
    if (!root || root[2] < -1.67) continue
    if (!spot && !pale && root[6] === 1 && (level < F.level[0] + 0.636 || r() > 0.436)) continue
    const distance = Math.hypot(root[0], root[2] + 1.372)
    const gap = radius(h) - distance
    if (!pale && !spot && gap > 1.591 + 0.964 * h) continue
    const roll = S(0.156, 1.553, gap) * S(0.66, 0.129, v) * (pale ? 0.28 : 1)
    const length =
      (0.699 + 0.684 * r()) * depth * (spot ? 0.413 : pale ? 0.865 : 0.842) * (1 - 0.349 * S(0.417, 1, v) + 0.56 * roll)
    const light = r() < age ** 1.428 * (spot ? 0.18 : 1) * (0.661 + 0.129 * cos(9 * h + 3.6 * v))
    const silver = light ? 0.536 + 1.291 * r() : 0.026 * r()
    const shade = (0.691 + 1.357 * r()) * (spot ? 0.833 : 1)
    const wide = (0.013 + 0.026 * r()) * (spot ? 0.606 : pale ? 1.118 : coil ? 1.011 : 1.035)
    const direction = Math.sign(a) * (spot ? 0.239 : 0.371 * sin(1.493 * h + 0.34)) + 0.781 * (r() - 0.5)
    const wave = (r() < 0.5 ? -1 : 1) * curl * (coil ? 6.821 : 6.126)
    p.use('hair', studioCoatTint(colour, shade, silver))
    studioDown(
      p,
      root,
      coil ? 0.303 : pale ? 0.16 : 0.243,
      length,
      wide,
      phase,
      direction,
      wave,
      pale ? 4 : 6,
      light ? 84 : 85,
    )
    j++
  }
}

// Embed a tint beneath the bristles on both moving surfaces. This region
// is bounded by the measured upper edge and the turnover below the jaw.
function studioWhiskerShade(p, first, F) {
  const D = F.life
  const { P, U, C } = p
  const crop = D.crop
  const [lo, hi] = F.rimIndices
  const { abs, atan2, sin, cos } = Math
  const S = knStep,
    L = knMix
  const shade = knCol(crop.tint)
  const { top, base, y } = studioCropLine(F)
  const thick = crop.curl > 1,
    salt = crop.age
  for (const [a, b] of [
    [first, U.length / 2],
    [lo, hi],
  ]) {
    for (let i = a; i < b; i++) {
      if (a === first && U[2 * i] >= -260) break
      const x = P[3 * i],
        height = P[3 * i + 1],
        z = P[3 * i + 2]
      const h = abs(atan2(x, z + 1.372))
      if (h >= 1.801 || height < F.level[0] - 5.13 || height > F.level[3] - 0.231) continue
      const upper = top(h),
        lower = base(h)
      const stop = i >= lo && i < hi && (thick || salt <= 0.49) ? S(F.level[0] - 0.222, F.level[0] + 1.812, height) : 1
      const w = S(upper + 0.891, upper - 2.096, height) * S(lower - 0.641, lower + 0.871, height) * stop
      const lit = 0.798 + 0.094 * sin(31 * x + 2.674 * height) * cos(19 * z - 34.729 * height)
      const point = (crop.patch[0] + crop.patch[1]) / 2
      const radius = crop.patch[2] * F.s
      const tuft = S(
        0.923,
        0,
        Math.hypot((x - F.toX(D.mouth[2])) / (1.26 * radius), (height - y(point)) / (radius * 0.615)),
      )
      const power = Math.max(0.689 * tuft, (thick ? 0.999 : salt > 0.41 ? 0.83 : 0.942) * S(1.693, 1.237, h) * w) * lit
      for (let c = 0; c < 3; c++) C[4 * i + c] = L(C[4 * i + c], shade[c] * 0.814, power)
      if (i >= lo && i < hi) p.X[i * 3 + 2] = 1 - power * 0.57
    }
  }
}

export {
  studioFibre,
  studioCoatTint,
  studioLongBeard,
  studioBrush,
  studioBristles,
  studioPepper,
  studioCropHair,
  studioWhiskerShade,
}
