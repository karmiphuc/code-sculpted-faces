// This example runs directly in Node without a DOM or a WebGL context.
import { readFileSync } from 'node:fs'
import { catalog, composeFace, createFace, measurements, sculptFace, skinMap } from '../src/index.mjs'

const input = JSON.parse(readFileSync(new URL('./portrait.json', import.meta.url), 'utf8'))
const sitter = composeFace(input)
const face = createFace(sitter, { bust: false })
const clay = sculptFace(sitter, { clay: true, bust: false })
try {
  const geometry = face.mesh.geometry
  geometry.computeBoundingBox()
  const painted = skinMap(sitter)
  console.log({
    portraits: catalog.length,
    name: face.mesh.name,
    vertices: geometry.attributes.position.count,
    triangles: geometry.index.count / 3,
    clayTriangles: clay.index.count / 3,
    skinBytes: painted.byteLength,
    eyeCorners: measurements(sitter).eyes.map((eye) => [eye[0], eye[4]]),
    boundsCm: [geometry.boundingBox.min.toArray(), geometry.boundingBox.max.toArray()],
  })
} finally {
  face.dispose()
  clay.dispose()
}
