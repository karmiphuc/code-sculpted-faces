import assert from 'node:assert/strict'
import { frameFor, project } from '../web/framing.mjs'

// Project the actual vertices onto each default camera. Include the tips
// of long beards below the jaw. The shoulders can leave the bottom edge.
export function verifyFrame(id, geometry) {
  const p = geometry.attributes.position.array,
    skin = geometry.attributes.skin.array
  const frame = frameFor(id)
  for (const yaw of [0, -0.645, 0.645, -Math.PI / 2, Math.PI / 2]) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (const [width, height] of [
      [390, 591],
      [320, 350],
      [1440, 699],
      [1440, 1800],
    ]) {
      const { span, pan, offset } = project(frame, { yaw, zoom: 1, pan: 0, offset: 0 }, width, height)
      const distance = span / (2 * Math.tan(Math.PI / 60))
      let maxX = 0,
        maxY = 0
      for (let i = 0, k = 3; i < p.length; i += 3, k += 4) {
        if (p[i + 1] < 149 && skin[k] !== 8) continue
        const x = p[i],
          y = p[i + 1] - 164.2 - pan,
          z = p[i + 2] - 1
        const scale = distance / (distance - s * x - c * z)
        maxX = Math.max(maxX, Math.abs(c * x - s * z - offset) * scale)
        maxY = Math.max(maxY, Math.abs(y) * scale)
      }
      const note = id + ' at ' + yaw + ' in ' + width + ' × ' + height
      assert.ok(maxX < (0.492 * span * width) / height, note + ' needs horizontal room')
      assert.ok(maxY < 0.492 * span, note + ' needs vertical room')
    }
  }
}
