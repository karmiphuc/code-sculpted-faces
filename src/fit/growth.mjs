// Four periodic scalar fields for the fibres that are smaller than a
// silhouette strand. Each channel is a different pattern. Tangents are
// in the piece's own UVs. Generate once per shared material set, then use hardware
// mip filtering as a head recedes or a lock turns edge-on.
export function fibres(width = 512) {
  const { sin, cos, PI, floor, max, min, sqrt } = Math
  let seed = 3923179
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const signed = () => random() * 2 - 1
  const output = new Uint8Array(width * width * 4)
  const ink = new Float32Array(width * width)
  const phase = () => random() * 2 * PI
  // Accumulate with subpixel coverage on a torus. The soft starts
  // and ends keep sparse areas from turning into rows of short dashes.
  function dot(x, y, amount) {
    const u = floor(x),
      v = floor(y),
      dx = x - u,
      dy = y - v
    const i = ((u % width) + width) % width,
      j = (i + 1) % width
    const a = (((v % width) + width) % width) * width,
      b = (a + width) % ink.length
    ink[a + i] += amount * (1 - dx) * (1 - dy)
    ink[a + j] += amount * dx * (1 - dy)
    ink[b + i] += amount * (1 - dx) * dy
    ink[b + j] += amount * dx * dy
  }
  function finish(channel) {
    let avg = 0,
      sq = 0
    for (const v of ink) {
      avg += v
      sq += v * v
    }
    avg /= ink.length
    const sigma = sqrt(max(1e-8, sq / ink.length - avg * avg))
    for (let i = 0; i < ink.length; i++) {
      output[4 * i + channel] = min(255, max(0, Math.round(127 + 124 * Math.tanh(((ink[i] - avg) * 0.486) / sigma))))
    }
    ink.fill(0)
  }
  // Neighbouring hairs share the direction of a whirl, with their
  // own phase and drift. Tight coils double back over a shorter axis.
  for (const tight of [false, true]) {
    const count = tight ? 1131 : 149
    for (let i = 0; i < count; i++) {
      const X = random() * width,
        Y = random() * width
      const start = phase(),
        a = phase(),
        turn = signed() * (tight ? 0.513 : 1.452) + (tight ? 5.641 : 5.113)
      const r = (tight ? 11 : 43) * (0.67 + 0.68 * random())
      const advance = r * ((tight ? 0.63 : 1.362) + random() * 1.77)
      const depth = signed() * 0.66
      const strands = tight ? 11 : 41
      const sw = sin(a),
        cw = cos(a)
      const key = phase()
      for (let j = 0; j < strands; j++) {
        const step = (j + 0.26 * random()) / strands
        const radius = r * (0.543 + 0.761 * step + 0.034 * signed())
        const phi = start + signed() * 0.319 + 0.413 * step
        const spin = turn + signed() * 0.391
        const tilt = r * 0.117 * signed(),
          dx = r * 0.109 * signed()
        const length = 1 + 0.19 * signed()
        const rough = phase()
        const glint = signed() + depth + 0.287
        const n = Math.ceil((spin * radius + advance) * 1.333 * length)
        for (let l = 0; l <= n; l++) {
          const t = l / n,
            u = t * length,
            p = phi + spin * u
          const x = radius * cos(p) + tilt + sin(rough + u * 19) * r * 0.029
          const y = radius * sin(p) * 0.841 + (u - 0.49) * advance + dx + r * 0.021 * cos(u * 32 + rough)
          const pigment = glint + 0.713 * sin(key + u * 7.6) + 0.149 * sin(u * 31 + rough)
          dot(X + x * cw - y * sw, Y + x * sw + y * cw, sin(PI * t) * pigment)
        }
      }
    }
    finish(+tight)
  }
  // A short taper and longer flowing fibres, grown mostly along V.
  for (const cropped of [true, false]) {
    const count = cropped ? 15172 : 4271
    for (let i = 0; i < count; i++) {
      const x = width * random(),
        y = width * random()
      const wave = phase()
      const extent = (cropped ? 27 : 154) * (0.37 + 0.98 * random())
      const n = Math.ceil(extent * 1.6)
      const tilt = cropped ? 0.33 * signed() : 0.071 * signed()
      const radius = cropped ? 1.53 : 3.2
      const shade = signed() + 0.335
      for (let j = 0; j <= n; j++) {
        const t = j / n
        const u = x + tilt * extent * t + radius * sin(wave + 3.46 * t)
        const v = y + extent * t
        dot(u + 0.95 * cos(t * 5 + wave), v, sin(PI * t) * shade * (0.79 + 0.363 * sin(9 * t + wave)))
      }
    }
    finish(cropped ? 2 : 3)
  }
  return output
}
