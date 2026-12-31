// A short arc in the local skin chart. The mesh and shader use the same
// endpoints (horizontal distance from the midline, height) and midpoint
// deflection. Keep these clear of the eye openings and the hairline.
export const marks = [
  [0, 0, 0, 0, 0], // clear
  [4.69, 165.21, 3.78, 168.06, -0.047], // Huscarl, split brow
  [5.18, 160.18, 3.33, 163.34, 0.081], // Marksman, high cheek
  [-1.61, 162.57, 2.24, 163.24, -0.137], // Berserker, bridge
  [1.98, 156.41, 1.16, 159.58, 0.138], // Champion, upper lip
  [6.08, 161.27, 4.023, 167.55, 0.348], // Legionary, temple to brow
]

export function markShader() {
  const vec = ([x, y, z, w]) => 'vec4(' + [x, y, z, w].map((v) => v.toFixed(4)).join(',') + ')'
  return (
    'const vec4 stroke[' +
    marks.length +
    ']=vec4[](' +
    marks.map(vec).join(',') +
    ');\n' +
    'const float curve[' +
    marks.length +
    ']=float[](' +
    marks.map((row) => row[4].toFixed(4)).join(',') +
    ');'
  )
}
