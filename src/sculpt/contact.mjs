import { knClamp, knMix, knStep, knTau } from './math.mjs'

// With the camera a few centimetres from the throat, coarse 45 mm
// lighting cells leave steps in the shadow. Approximate the opposing skin
// by area-weighted patches. Only the neck sees the jaw and vice versa.
// The short separation term softens contacts where the two surfaces meet.
function studioContact(p, start, F) {
  const coarse = p.shelter
  const [lo, hi] = F.rimIndices
  let end = start
  while (end < p.P.length / 3 && p.U[end * 2] < -260) end++
  const chin = F.level[0]
  p.shelter = function (body) {
    const field = coarse.call(this, body)
    const { P, I, N } = this
    const disks = (first, last) => {
      const cells = new Map()
      const density = 0.917
      for (let t = 0; t < I.length; t += 3) {
        const i = I[t]
        if (i < first || i >= last) continue
        const a = i * 3,
          b = I[t + 1] * 3,
          c = I[t + 2] * 3
        const y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3
        if (y < chin - 8.6 || y > chin + 8.13) continue
        const x = (P[a] + P[b] + P[c]) / 3,
          z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3
        const u = P[b] - P[a],
          v = P[b + 1] - P[a + 1],
          w = P[b + 2] - P[a + 2]
        const l = P[c] - P[a],
          m = P[c + 1] - P[a + 1],
          n = P[c + 2] - P[a + 2]
        const dx = v * n - w * m,
          dy = w * l - u * n,
          dz = u * m - v * l
        const weight = Math.hypot(dx, dy, dz)
        if (weight < 0.000001) continue
        const key = Math.round(x * density) + Math.round(y * density) * 64 + Math.round(z * density) * 4096
        let q = cells.get(key)
        if (!q) cells.set(key, (q = [0, 0, 0, 0, 0, 0, 0]))
        q[0] += x * weight
        q[1] += y * weight
        q[2] += z * weight
        q[3] += dx
        q[4] += dy
        q[5] += dz
        q[6] += weight
      }
      const patches = new Float32Array(6 * cells.size)
      let i = 0
      for (const [x, y, z, nx, ny, nz, w] of cells.values()) {
        patches[i++] = x / w
        patches[i++] = y / w
        patches[i++] = z / w
        patches[i++] = nx / knTau
        patches[i++] = ny / knTau
        patches[i++] = nz / knTau
      }
      return patches
    }
    const shade = (first, last, other, neck) => {
      for (let i = first; i < last; i++) {
        const t = i * 3
        const x = P[t],
          y = P[t + 1],
          z = P[t + 2]
        const nx = N[t],
          ny = N[t + 1],
          nz = N[t + 2]
        const level = y - chin
        if (!neck && level > 8.4) continue
        const fade = neck ? 1 : knStep(8.4, 3.06, level)
        let shade = 0
        if (neck || ny < 0.29)
          for (let j = 0; j < other.length; j += 6) {
            const a = other[j] - x,
              b = other[j + 1] - y,
              c = other[j + 2] - z
            const view = a * nx + b * ny + c * nz
            if (view <= 0) continue
            const face = -(a * other[j + 3] + b * other[j + 4] + c * other[j + 5])
            if (face <= 0) continue
            const gap = 0.763 + a * a + b * b + c * c
            shade += (view * face) / (gap * gap)
          }
        const contact = (neck ? 0.731 : 0.579) * Math.min(0.7, shade)
        const broad = neck ? 0.049 : 0.133
        field[i] = knMix(field[i], 1 - contact - broad * (1 - field[i]), fade)
      }
    }
    shade(lo, hi, disks(start, end), true)
    shade(start, end, disks(lo, hi), false)
    studioHorizon(P, N, F.rows, field, chin)
    return field
  }
}

// Approximate the fraction of a cosine-weighted hemisphere hidden by the
// nearby skin. Sample the ring lattice in bind space. The rows are much
// closer together under the nose than across the cheeks, so accumulate
// the horizon by direction on the actual tangent plane at each vertex.
// The same relief lights the bare clay and the finished face.
function studioHorizon(P, N, rows, field, chin) {
  const width = rows[0].length
  const bins = 12
  const horizon = new Float32Array(bins)
  const offsets = []
  for (const radius of [1, 2, 3, 5, 8, 12, 18, 27]) {
    const count = radius === 1 ? 8 : 20
    for (let d = 0; d < count; d++) {
      const phase = (d * knTau) / count
      offsets.push(Math.round(radius * Math.cos(phase)), Math.round(radius * Math.sin(phase)))
    }
  }
  const fraction = bins / knTau
  for (let y = 0; y < rows.length; y++)
    for (let x = 0; x < width; x++) {
      const i = rows[y][x]
      const t = 3 * i
      const px = P[t],
        py = P[t + 1],
        pz = P[t + 2]
      if (pz < 0.9 || py > chin + 22 || py < chin + 1.6) continue
      const nx = N[t],
        ny = N[t + 1],
        nz = N[t + 2]
      const per = Math.sqrt(nx * nx + nz * nz)
      if (per < 0.001) continue
      const ax = nz / per,
        az = -nx / per
      const bx = ny * az,
        bz = -ny * ax
      horizon.fill(0)
      for (let j = 0; j < offsets.length; j += 2) {
        const a = x + offsets[j],
          b = y + offsets[j + 1]
        if (a < 0 || b < 0 || a >= width || b >= rows.length) continue
        const k = 3 * rows[b][a]
        const dx = P[k] - px,
          dy = P[k + 1] - py,
          dz = P[k + 2] - pz
        const h = nx * dx + ny * dy + nz * dz
        if (h <= 0.006) continue
        const l = dx * dx + dy * dy + dz * dz
        if (l > 18) continue
        const elevation = (h * h) / ((l + 0.00263) * (1 + 0.167 * l))
        const angle = bins + fraction * Math.atan2(dx * bx + dy * per + dz * bz, dx * ax + dz * az)
        const m = Math.floor(angle + 0.5) % bins
        horizon[m] = Math.max(horizon[m], elevation)
      }
      let sum = 0
      for (let j = 0; j < bins; j++) sum += horizon[j]
      const coverage = sum / bins
      const w = knStep(0.9, 4.35, pz) * knStep(chin + 1.6, chin + 4.15, py) * knStep(chin + 22, chin + 18.5, py)
      const ambient = Math.max(0.169, 1 - 1.918 * coverage)
      field[i] = knMix(field[i], ambient * (0.893 + 0.107 * field[i]), w)
    }
}

// Ease short ridges under a turned tip. A row has much denser samples
// through the opening than at the cheek. Interpolate in actual x and y
// on each axis and limit the change to depth. The aperture, central
// profile, UVs and attachments of the surrounding skin stay registered.
function studioRoundAla(P, U, F) {
  const rows = F.rows,
    xTip = F.toX(F.life.nose[0])
  const patches = []
  for (let r = 1; r < rows.length - 1; r++) {
    const row = rows[r]
    for (let c = 1; c < row.length - 1; c++) {
      const i = row[c],
        j = i * 3
      const y = (U[2 * i + 1] % 32) + 152
      if (y <= 160.154 || y >= 162.034 || P[j + 2] < 4.991) continue
      const x = Math.abs(P[j] - xTip)
      const w =
        knStep(0.352, 0.919, x) * knStep(3.12, 2.45, x) * knStep(160.154, 160.638, y) * knStep(162.034, 161.057, y)
      if (w <= 0) continue
      const a = 3 * row[c - 1],
        b = 3 * row[c + 1],
        d = 3 * rows[r - 1][c],
        e = 3 * rows[r + 1][c]
      const low = F.rise(P[d + 1]),
        high = F.rise(P[e + 1])
      if (high <= low || P[b] <= P[a]) continue
      const u = knClamp((P[j] - P[a]) / (P[b] - P[a])),
        v = knClamp((F.rise(P[j + 1]) - low) / (high - low))
      patches.push({ j: j + 2, w, a: a + 2, b: b + 2, d: d + 2, e: e + 2, u, v, z: P[j + 2] })
    }
  }
  for (let k = 0; k < 3; k++) {
    for (const q of patches) {
      const lateral = knMix(P[q.a], P[q.b], q.u)
      const vertical = knMix(P[q.d], P[q.e], q.v)
      const depth = knMix(P[q.j], knMix(lateral, vertical, 0.417), q.w * 0.643)
      q.next = q.z + knClamp(depth - q.z, -0.169, 0.169)
    }
    for (const q of patches) P[q.j] = q.next
  }
}

// On the lips a narrow roll and a broad expanse of cheek can share
// one triangle. Weight their slopes by anatomical distance. The lighting
// normal turns over a small patch of skin while the geometric silhouette,
// the seam and both borders stay at the measured positions.
function studioSkinNormals(P, U, N, rows) {
  const S = knStep
  const previous = N.slice(3 * rows[0][0], 3 * (rows.at(-1).at(-1) + 1))
  const base = 3 * rows[0][0]
  const w = rows[0].length
  for (let r = 2; r < rows.length - 2; r++) {
    const row = rows[r]
    for (let c = 2; c < w - 2; c++) {
      const i = row[c]
      const y = (U[2 * i + 1] % 32) + 152
      if (y < 154.63 || y > 162.4) continue
      const a = 3 * i,
        px = P[a],
        py = P[a + 1],
        pz = P[a + 2]
      if (pz < 2.643 || Math.abs(px) > 5.873) continue
      const nose = S(159.449, 160.43, y) * S(162.4, 161.628, y) * S(3.538, 2.533, Math.abs(px))
      const lips = S(154.63, 156.365, y) * S(160.091, 159.267, y) * S(5.873, 4.144, Math.abs(px))
      const blend = Math.max(lips, nose) * S(2.643, 4.93, pz)
      if (!blend) continue
      const size = knMix(0.227 + 0.124 * S(1.776, 4.017, Math.abs(px)), 0.279, nose)
      const sigma = 1 / (size * size)
      let x = 0,
        h = 0,
        z = 0
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) {
          const j = 3 * rows[r + dr][c + dc]
          const dx = P[j] - px,
            dy = P[j + 1] - py,
            dz = P[j + 2] - pz
          const d = (dx * dx + dy * dy + dz * dz) * sigma
          if (d > 5.39) continue
          const q = j - base
          const ax = previous[q],
            ay = previous[q + 1],
            az = previous[q + 2]
          const angle = ax * N[a] + ay * N[a + 1] + az * N[a + 2]
          const weight = Math.exp(-d) * S(-0.621, 0.538, angle)
          x += ax * weight
          h += ay * weight
          z += az * weight
        }
      const f = (blend * 0.932) / Math.max(0.0001, Math.hypot(x, h, z))
      x = N[a] * (1 - 0.932 * blend) + f * x
      h = N[a + 1] * (1 - 0.932 * blend) + f * h
      z = N[a + 2] * (1 - 0.932 * blend) + f * z
      const inv = 1 / Math.hypot(x, h, z)
      N[a] = x * inv
      N[a + 1] = h * inv
      N[a + 2] = z * inv
    }
  }
}

export { studioContact, studioRoundAla, studioSkinNormals }
