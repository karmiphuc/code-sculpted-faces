// Sculpt in centimetres. A surface group shares its normals along folded
// borders. The material coordinates and two joint weights are preserved in
// the packed buffer used for the original mounted heads.
import { Vector3, BufferGeometry, BufferAttribute } from 'three'
import { knCol, knClamp } from './math.mjs'
const knMat = { linen: 0, wool: 1, leather: 2, skin: 7, hair: 8 }
const knRays = []
export class PortraitPen {
  constructor({ study, effort, bust, definition }) {
    this.study = study
    this.effort = effort
    this.bust = bust
    this.definition = definition
    this.P = []
    this.U = []
    this.C = []
    this.K = []
    this.X = []
    this.G = []
    this.I = []
    this.group = 0
    this.col = [1, 1, 1]
    this.mat = 0
    this.dye = 0
    this.bone = [4, 4, 0]
  }
  seg(n, least = 5) {
    return Math.max(least, Math.round(n))
  }
  use(mat, hex, dye = 0) {
    this.mat = typeof mat === 'string' ? knMat[mat] : mat
    ;((this.col = typeof hex === 'number' ? (hex <= 2 ? [hex, hex, hex] : knCol(hex)) : hex || [1, 1, 1]),
      (this.dye = dye))
    return this
  }
  on(...bone) {
    this.bone = typeof bone[0] === 'function' ? bone[0] : [bone[0], bone[1] ?? bone[0], bone[2] ?? 0]
    return this
  }
  vert(x, y, z, u, v, shade = 1, ao = 1) {
    const n = this.P.length / 3,
      k = typeof this.bone === 'function' ? this.bone(x, y, z) : this.bone
    ;(this.P.push(x, y, z),
      this.U.push(u, v),
      this.C.push(this.col[0] * shade, this.col[1] * shade, this.col[2] * shade, this.dye),
      this.K.push(k[0], k[1], k[2], this.mat),
      this.X.push(ao, 0, 1),
      this.G.push(this.group))
    return n
  }
  // A sheet f(s, t, out) with s and t in 0..1. Faces look along ds x dt.
  grid(nu, nv, f, { flip = false } = {}) {
    this.group++
    const W = nu + 1,
      pts = [],
      o = {}
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++)
        ((o.x = o.y = o.z = 0),
          (o.shade = 1),
          (o.ao = 1),
          (o.u = o.v = null),
          f(i / nu, j / nv, o, i, j),
          pts.push({ x: o.x, y: o.y, z: o.z, shade: o.shade, ao: o.ao, u: o.u, v: o.v }))
    if (pts[0].u == null) {
      // Texture coordinates in centimetres along the sheet
      let wide = 0
      for (let j = 0; j <= nv; j++) {
        let l = 0
        for (let i = 1; i <= nu; i++) {
          const a = pts[j * W + i],
            b = pts[j * W + i - 1]
          l += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
        }
        wide = Math.max(wide, l)
      }
      let tall = 0
      for (let j = 0; j <= nv; j++) {
        if (j) {
          let l = 0
          for (let i = 0; i <= nu; i++) {
            const a = pts[j * W + i],
              b = pts[(j - 1) * W + i]
            l += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
          }
          tall += l / W
        }
        for (let i = 0; i <= nu; i++) ((pts[j * W + i].u = (i / nu) * wide), (pts[j * W + i].v = tall))
      }
    }
    const put = (p) => this.vert(p.x, p.y, p.z, p.u, p.v, p.shade, p.ao),
      base = this.P.length / 3,
      face = (a, b, c, d, r) => {
        const P = this.P,
          same = (m, n) =>
            Math.abs(P[m * 3] - P[n * 3]) +
              Math.abs(P[m * 3 + 1] - P[n * 3 + 1]) +
              Math.abs(P[m * 3 + 2] - P[n * 3 + 2]) <
            1e-4
        ;(same(a, b) || (r ? this.I.push(a, c, b) : this.I.push(a, b, c)),
          same(c, d) || (r ? this.I.push(a, d, c) : this.I.push(a, c, d)))
      }
    pts.forEach(put)
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++)
        face(base + j * W + i, base + j * W + i + 1, base + (j + 1) * W + i + 1, base + (j + 1) * W + i, flip)
    // The barber samples this last sheet to attach short fibres.
    this.sheet = { base, W, H: nv + 1 }
    return this
  }
  // Parallel transport along a curve keeps hair and lip rims from twisting.
  tube(points, radii, { seg = 6, cap = 'bt', up = null } = {}) {
    const n = Math.max(3, seg),
      L = points.length,
      R = points.map((_, i) => {
        const r = Array.isArray(radii) ? radii[Math.min(i, radii.length - 1)] : radii
        return Array.isArray(r) ? r : [r, r]
      })
    const V = points.map((p) => new Vector3(...p)),
      side = new Vector3(),
      nor = new Vector3(),
      d = new Vector3(),
      rings = []
    for (let i = 0; i < L; i++) {
      d.subVectors(V[Math.min(L - 1, i + 1)], V[Math.max(0, i - 1)]).normalize()
      if (i === 0) (up ? nor.set(...up) : nor.set(0, 0, 1), Math.abs(nor.dot(d)) > 0.95 && nor.set(1, 0, 0))
      ;(nor.addScaledVector(d, -nor.dot(d)).normalize(), side.crossVectors(d, nor).normalize())
      rings.push([V[i], side.clone(), nor.clone()])
    }
    this.grid(
      n,
      L - 1,
      (s, t, o, i, j) => {
        const a = s * 2 * Math.PI,
          [p, x, z] = rings[j],
          [ra, rb] = R[j],
          c = -Math.sin(a) * ra,
          e = Math.cos(a) * rb
        ;((o.x = p.x + x.x * c + z.x * e), (o.y = p.y + x.y * c + z.y * e), (o.z = p.z + x.z * c + z.z * e))
      },
      { flip: true },
    )
    for (const end of cap) {
      const j = end === 't' ? L - 1 : 0,
        [p, x, z] = rings[j],
        [ra, rb] = R[j]
      if (ra < 0.05) continue
      this.group++
      const c = this.vert(p.x, p.y, p.z, 0, 0),
        b = this.P.length / 3
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * Math.PI,
          u = -Math.sin(a) * ra,
          v = Math.cos(a) * rb
        this.vert(p.x + x.x * u + z.x * v, p.y + x.y * u + z.y * v, p.z + x.z * u + z.z * v, u, v)
      }
      for (let i = 0; i < n; i++) end === 't' ? this.I.push(c, b + i + 1, b + i) : this.I.push(c, b + i, b + i + 1)
    }
    return this
  }
  ball(x, y, z, rx, ry = rx, rz = rx, nu = 9, nv = 6, bump = null) {
    return this.grid(this.seg(nu), Math.max(3, this.seg(nv, 3)), (s, t, o) => {
      const a = s * 2 * Math.PI + Math.PI,
        b = (t - 0.5) * Math.PI,
        c = Math.cos(b),
        k = bump ? bump(a, t) : 1
      ;((o.x = x + rx * Math.sin(a) * c * k), (o.y = y + ry * Math.sin(b) * k), (o.z = z + rz * Math.cos(a) * c * k))
    })
  }
  shelter(body) {
    const S = 4.5,
      X = 44,
      Y = 66,
      Z = 72,
      x0 = (-X * S) / 2,
      y0 = -9,
      z0 = (-Z * S) / 2,
      cells = (PortraitPen.cells ??= new Uint8Array(X * Y * Z)),
      P = this.P,
      I = this.I
    cells.fill(0)
    const mark = (x, y, z) => {
      const i = ((x - x0) / S) | 0,
        j = ((y - y0) / S) | 0,
        k = ((z - z0) / S) | 0
      i >= 0 && i < X && j >= 0 && j < Y && k >= 0 && k < Z && (cells[i + X * (j + Y * k)] = 1)
    }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3,
        b = I[t + 1] * 3,
        c = I[t + 2] * 3,
        ax = P[a],
        ay = P[a + 1],
        az = P[a + 2],
        bx = P[b],
        by = P[b + 1],
        bz = P[b + 2],
        cx = P[c],
        cy = P[c + 1],
        cz = P[c + 2]
      const l = Math.max(
          (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2,
          (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2,
          (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2,
        ),
        n = Math.min(9, Math.ceil(Math.sqrt(l) / S))
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = n ? i / n : 0,
            v = n ? j / n : 0,
            w = 1 - u - v
          mark(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v)
        }
    }
    if (body)
      for (const [cx, cy, cz, rx, ry, rz] of body)
        for (let y = -ry; y <= ry; y += S)
          for (let x = -rx; x <= rx; x += S)
            for (let z = -rz; z <= rz; z += S)
              (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 < 1 && mark(cx + x, cy + y, cz + z)
    // Rays: direction, its weight, and the place of each stop along it
    const reach = [5.5, 10, 16, 25],
      n = reach.length,
      D = (knRays[n] ??= (() => {
        const d = []
        for (let x = -1; x < 2; x++)
          for (let y = -1; y < 2; y++)
            for (let z = -1; z < 2; z++)
              if (x || y || z) {
                const l = Math.hypot(x, y, z),
                  e = [x / l, y / l, z / l]
                d.push(...e, 0.7 + 0.55 * e[1])
                for (const r of reach) d.push(e[0] * r, e[1] * r, e[2] * r)
              }
        return Float64Array.from(d)
      })()),
      wide = 4 + n * 3,
      less = reach.map((r) => 1.12 - r / 32),
      N = this.N,
      out = new Float32Array(P.length / 3)
    for (let v = 0; v < out.length; v++) {
      const k = v * 3,
        nx = N[k],
        ny = N[k + 1],
        nz = N[k + 2],
        px = P[k] + nx * 3.4,
        py = P[k + 1] + ny * 3.4,
        pz = P[k + 2] + nz * 3.4
      let sum = 0,
        lost = 0
      for (let d = 0; d < D.length; d += wide) {
        const c = D[d] * nx + D[d + 1] * ny + D[d + 2] * nz
        if (c < 0.12) continue
        const w = c * D[d + 3]
        sum += w
        for (let r = 0, e = d + 4; r < n; r++, e += 3) {
          const i = ((px + D[e] - x0) / S) | 0,
            j = ((py + D[e + 1] - y0) / S) | 0,
            q = ((pz + D[e + 2] - z0) / S) | 0
          if (i >= 0 && i < X && j >= 0 && j < Y && q >= 0 && q < Z && cells[i + X * (j + Y * q)]) {
            lost += w * less[r]
            break
          }
        }
      }
      out[v] = sum ? knClamp(1 - (0.92 * lost) / sum, 0.16, 1) : 1
    }
    return out
  }
  normals() {
    const P = this.P,
      I = this.I,
      G = this.G,
      n = P.length / 3,
      N = new Float32Array(n * 3)
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3,
        b = I[t + 1] * 3,
        c = I[t + 2] * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx
      ;((N[a] += x),
        (N[a + 1] += y),
        (N[a + 2] += z),
        (N[b] += x),
        (N[b + 1] += y),
        (N[b + 2] += z),
        (N[c] += x),
        (N[c + 1] += y),
        (N[c + 2] += z))
    }
    // Seams of one sheet share their light
    let size = 64
    while (size < n * 2) size *= 2
    const hash = new Int32Array(size).fill(-1),
      head = new Int32Array(n),
      sum = new Float64Array(n * 3),
      R = new Int32Array(n * 3)
    for (let v = 0; v < n * 3; v++) R[v] = Math.round(P[v] * 20)
    for (let v = 0; v < n; v++) {
      const g = G[v],
        k = v * 3,
        x = R[k],
        y = R[k + 1],
        z = R[k + 2]
      let h =
          (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(g, 39916801)) &
          (size - 1),
        o
      while ((o = hash[h]) >= 0 && (G[o] !== g || R[o * 3] !== x || R[o * 3 + 1] !== y || R[o * 3 + 2] !== z))
        h = (h + 1) & (size - 1)
      ;(o < 0 && (hash[h] = o = v),
        (head[v] = o),
        (sum[o * 3] += N[k]),
        (sum[o * 3 + 1] += N[k + 1]),
        (sum[o * 3 + 2] += N[k + 2]))
    }
    for (let v = 0; v < n; v++) {
      const k = v * 3,
        o = head[v] * 3,
        x = Math.fround(sum[o]),
        y = Math.fround(sum[o + 1]),
        z = Math.fround(sum[o + 2]),
        l = Math.hypot(x, y, z) || 1
      ;((N[k] = x / l), (N[k + 1] = y / l), (N[k + 2] = z / l))
    }
    return (this.N = N)
  }
  geometry(body = null, shelter = true) {
    if (!this.P.length) (this.vert(0, 0, 0, 0, 0), this.I.push(0, 0, 0))
    this.normals()
    const n = this.P.length / 3,
      ao = shelter ? this.shelter(body) : null,
      g = new BufferGeometry(),
      N = new Int8Array(n * 4),
      C = new Uint8Array(n * 4),
      K = new Uint8Array(n * 4),
      X = new Uint8Array(n * 4)
    for (let v = 0; v < n; v++) {
      for (let j = 0; j < 3; j++)
        ((N[v * 4 + j] = Math.round(this.N[v * 3 + j] * 127)),
          (C[v * 4 + j] = Math.round(Math.sqrt(knClamp(this.C[v * 4 + j] / 1.6)) * 255)))
      C[v * 4 + 3] = Math.round(this.C[v * 4 + 3] * 255)
      ;((K[v * 4] = this.K[v * 4]),
        (K[v * 4 + 1] = this.K[v * 4 + 1]),
        (K[v * 4 + 2] = Math.round(knClamp(this.K[v * 4 + 2]) * 255)),
        (K[v * 4 + 3] = this.K[v * 4 + 3]))
      ;((X[v * 4] = Math.round(knClamp(this.X[v * 3] * (ao ? ao[v] : 1)) * 255)),
        (X[v * 4 + 2] = Math.round(knClamp(this.X[v * 3 + 2]) * 255)))
    }
    return (
      g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)),
      g.setAttribute('normal', new BufferAttribute(N, 4, true)),
      g.setAttribute('color', new BufferAttribute(C, 4, true)),
      g.setAttribute('uv', new BufferAttribute(new Float32Array(this.U), 2)),
      g.setAttribute('skin', new BufferAttribute(K, 4)),
      g.setAttribute('extra', new BufferAttribute(X, 4, true)),
      g.setIndex(new BufferAttribute(new Uint32Array(this.I), 1)),
      g
    )
  }
}
