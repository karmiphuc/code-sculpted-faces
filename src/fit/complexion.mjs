import { studioSection, studioSkullSections } from './section.mjs'

// A source-only edition uses the same landmark chart as the private finish.
// Work in centimetres in the frontal plane. The chart angle follows the
// changing breadth of the skull, even across the fold of a moving cheek.
export function studioComplexion(width, height, D, grain) {
  const { abs, sin, exp, min, max, round } = Math
  const bell = (d, w) => (abs(d) > 3.1 * w ? 0 : exp(-((d / w) ** 2)))
  const fade = (a, b, x) => {
    const t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const groove = (d, w) => 0.46 * bell(d - 1.72 * w, 1.48 * w) - bell(d, w)
  const { row, screen, toX } = studioSkullSections(D)
  const [, , hairline, eyeline, chin, s] = D.frame
  const [age, mass] = D.tissue
  const [, , , stubble, sun] = D.paint
  const stations = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const eyes = D.eyes.map(([x0, y0, , yp, x1, y1], k) => {
    const arc = (offset) => studioSection(stations, [y0, ...D.lids[k].slice(offset, offset + 7).map((d) => d + yp), y1])
    const [start, y, peak, high, end, tail, thick] = D.brows[k]
    const brow = studioSection([0, (peak - start) / (end - start), 1], [y, high, tail])
    return { x0, x1, yp, y1, upper: arc(0), lower: arc(7), brow, start, end, thick }
  })
  const foldHeight = studioSection([0.15, 0.47, 0.86], D.eyefold.slice(0, 3))
  const trough = studioSection([2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], D.trough.slice(0, 8))
  const fold = studioSection([-0.4, 1, 2.4, 3.8], D.folds.slice(0, 4))
  const [left, ly, centre, my, right, ry] = D.mouth
  const seam = studioSection(stations, [ly - my, ...D.seal, ry - my])
  const borders = [0, 7].map((i) => studioSection(stations, [0, ...D.vermilion.slice(i, i + 7), 0]))
  const furrows = (D.furrows ?? []).map(([amount, ...levels]) => [
    amount,
    studioSection([-3.6, -1.8, 0, 1.8, 3.6], levels),
  ])
  // The last 196 rows belong to the ear and neck charts. Precompute
  // the angle and the forehead paths once per column.
  const rows = height - 196
  const columns = Array.from({ length: width }, (_, i) => {
    const arc = ((i + 0.5) / width - 0.5) * 35.2
    const angle = arc / 8
    return {
      arc,
      lateral: sin(angle),
      fadeOut: fade(1.48, 0.94, abs(angle)),
      lines: furrows.map(([amount, station]) => [amount, station(arc)]),
    }
  })
  const variation = 1.16 - 0.6 * age
  const tip = toX(D.nose[0])
  const wings = D.nose.slice(2, 4).map((value) => abs(toX(value)))
  // The procedural donor can feed several other wearers. Never draw on it.
  const out = grain.slice()
  const byte = (value) => {
    const spill = abs(value) - 85
    return round(128 + (spill <= 0 ? value : Math.sign(value) * (85 + (41 * spill) / (41 + spill))))
  }
  for (let j = 0; j < rows; j++) {
    const level = 152 + (27.6 * (j + 0.5)) / rows
    const v = screen(level)
    const visible = fade(hairline - 1 / s, hairline + 0.6 / s, v) * fade(chin, chin - 0.5 / s, v)
    if (!visible) continue
    const radius = row(level).w
    const down = (v - eyeline) * s
    const drop = (v - D.nose[4]) * s
    const drift = tip * fade(1.5, -0.8, drop) + toX(centre) * fade(0.5, 2.7, drop)
    const smile = fade(-1.1, -0.3, drop) * fade(0.1 * D.folds[4] + 0.43, 0.1 * D.folds[4] - 0.74, drop)
    const foldX = fold(drop),
      asymmetry = D.folds[7] * fade(-0.61, 1.34, drop)
    for (let i = 0; i < width; i++) {
      const { arc, lateral, fadeOut, lines } = columns[i]
      const cover = visible * fadeOut
      if (!cover) continue
      const x = radius * lateral,
        a = abs(x)
      const px = D.frame[0] + x / s
      const slot = 2 * (j * width + i)
      const grainY = grain[slot] - 128,
        grainC = grain[slot + 1] - 128
      const patch = sin(1.27 * x + 0.46 * down + grainC * 0.041) * sin(2.34 * down - 0.79 * x + age * 13)
      const cheek = bell(down - 2.25, 1.65) * bell(a - 4.5, 2.15)
      const nose = bell(down - 3.03, 1.27) * bell(a, 1.41)
      const coarse = max(-32, grainY)
      let luma = 9 + 5 * patch + (0.58 + cheek * 0.45 + nose * 0.31) * coarse * variation + 6 * cheek
      let pigment = grainC * 1.73 + patch * 11 + (sun * 11 - 5) * cheek + 19 * nose
      // Broken colour over the cheekbone. Use a second patch of the same
      // seeded grain for small clusters instead of scattering dots evenly.
      const fleck = grain[slot + 2 * 25 + 1] - 128
      const spot = cheek * fade(-9, -21, fleck) * (0.41 + sun)
      luma -= spot * 36
      pigment += spot * 19
      const browPlane = bell(down + 2.3, 1.24) * bell(a - 3.31, 2.69)
      luma += browPlane * 16 + bell(down + 4, 2.36) * 11
      if (down > 1.05 && down < 5.74 && a < 4) {
        const across = abs(x - tip)
        const edge = across - wings[+(x > 0)] - 0.06
        const side = bell(edge, 0.23) * bell(drop + 0.53, 0.64)
        luma += nose * 26 - 54 * side - 58 * bell(drop + 0.012, 0.27) * bell(across, 1.54)
        luma -= 29 * bell(across - 1.28, 0.28) * bell(drop + 0.31, 0.28)
        luma += 23 * bell(across - 1.43, 0.42) * bell(drop + 0.94, 0.45)
        luma += 15 * bell(edge - 0.45, 0.49) * bell(drop + 0.05, 0.84)
        pigment += 36 * side - 21 * bell(drop - 0.39, 0.38) * bell(across, 1.89)
      }
      // Keep both lids independent. Place the upper crease above the lash
      // margin and the trough below the pad.
      if (down > -3.8 && down < 2.8) {
        const e = eyes[+(x > 0)]
        const u = (px - e.x0) / (e.x1 - e.x0)
        const weight = fade(-0.13, 0.13, u) * fade(1.13, 0.82, u)
        if (weight) {
          const upper = (e.upper(8 * u) - v) * s
          const lower = (v - e.lower(8 * u)) * s
          const crease = upper - max(0.11, foldHeight(u) * 0.1)
          const cushion = lower - D.eyefold[4] * 0.1 * (0.94 + 0.23 * (u - 0.5))
          luma +=
            weight *
            ((41 + 33 * D.eyefold[3]) * groove(crease, 0.101) +
              (21 + 18 * age) * groove(cushion, 0.09) -
              54 * bell(upper - 0.047, 0.156) -
              46 * bell(lower - 0.023, 0.129) +
              47 * bell(upper - 0.57, 0.36) +
              28 * bell(lower - 0.23, 0.181) -
              12 * bell(lower - 0.48, 0.37))
          pigment += weight * (21 * bell(upper, 0.45) + 23 * bell(lower, 0.47))
        }
        const arch = (px - e.start) / (e.end - e.start)
        if (arch > -0.15 && arch < 1.15) {
          const z = (v - e.brow(arch)) / e.thick
          const aa = fade(-0.15, 0.12, arch) * fade(1.15, 0.72, arch)
          const roots = sin(arch * 187 + 8 * z + 2 * sin(arch * 39 + 4 * z) + 0.055 * grainY)
          luma +=
            aa *
            ((29 * roots - 24 * D.orbit[4]) * bell(z, 0.48) + 27 * bell(z + 0.82, 0.51) + 16 * bell(z - 0.78, 0.38))
          pigment -= aa * 21 * bell(z, 0.7)
        }
        const d = down + (eyeline - e.yp) * s - 0.1 * trough(a)
        const hollow = bell(a - 3.64, 1.68)
        luma +=
          hollow * ((19 + 31 * D.trough[8]) * groove(d, 0.168) - 13 * bell(d + 0.2, 0.43) + 18 * bell(d + 0.46, 0.24))
        pigment += hollow * 12 * bell(d, 0.43)
        // A shallow ridge catches light just beyond the crow's feet.
        const side = (v - e.y1) * s
        luma += bell(u - 1.01, 0.31) * (31 * bell(side + 0.38, 0.26) - 39 * bell(side, 0.161))
        const dx = a - abs(toX(e.x1))
        if (dx > 0 && age > 0.31) {
          const spread = fade(0.04, 0.51, dx) * fade(2.36, 1.11, dx)
          for (const slope of [-0.16, 0.16, 0.47]) {
            const r = side - slope * dx - 0.062 * dx * dx + 0.022 * sin(9 * x + age * 13)
            luma += 41 * (age - 0.31) * spread * groove(r, 0.087)
          }
        }
      }
      if (down < -0.52 && abs(arc) < 5.69) {
        const frown = a - 0.45 + 0.16 * (down + 2) + 0.043 * sin(v * 0.29)
        luma += age * 54 * groove(frown, 0.114) * bell(down + 2.44, 1.06)
        for (const [amount, line] of lines) {
          const d = (v - line) * s + 0.026 * sin(7 * arc + level)
          luma += amount * 68 * groove(d, 0.09) * fade(5.69, 2.98, abs(arc))
        }
      }
      // Smile folds follow this wearer's four measured cheek stations.
      const crease = abs(x - drift) - 0.1 * (foldX + Math.sign(x) * asymmetry)
      luma += smile * ((23 + 28 * D.folds[5]) * groove(crease, 0.157) + 26 * mass * bell(crease - 0.56, 0.55))
      // A thin broken seam, a warmer lower roll and fine vertical lines.
      const u = (8 * (px - left)) / (right - left)
      if (u > -0.54 && u < 8.54 && abs(v - my) * s < 2.34) {
        const d = (v - my - seam(u)) * s
        const span = max(0.097, 0.1 * borders[+(d > 0)](u))
        const weight = fade(-0.42, 0.52, u) * fade(8.42, 7.48, u)
        const along = abs(d) / span
        const ridges = sin(47 * x + 1.86 * sin(16 * x) + d * 6 + 0.066 * grainY)
        const lip = fade(1.18, 0.76, along)
        const border = d > 0 ? 9 : 36
        luma +=
          weight *
          ((d > 0 ? -3 : -47) * lip -
            82 * bell(d, 0.136) +
            18 * ridges * lip +
            border * bell(along - 1.12, 0.224) -
            36 * bell(d - 1.24, 0.36) +
            (d > 0 ? 34 * bell(along - 0.4, 0.25) : 0))
        luma -= 71 * bell(abs(u - 4) - 4, 0.58) * bell(d, 0.35)
        pigment += weight * (lip * (12 + 26 * D.labial[2]) - 29 * bell(d, 0.097))
        pigment -= weight * 24 * bell(along - 1.23, 0.27)
      }
      const beard = fade(0, 0.82, drop) * fade(4.94, 2.46, a) * stubble
      luma += beard * (0.88 * min(0, grainY) - 4) + 19 * bell(down - 8.42, 1.53) * bell(a, 3.14)
      pigment -= beard * 44
      out[slot] = byte(grainY + cover * luma)
      out[slot + 1] = byte(grainC + cover * pigment)
    }
  }
  return out
}
