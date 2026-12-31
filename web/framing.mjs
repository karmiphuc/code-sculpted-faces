import { measurements } from '../src/index.mjs'
import { clamp } from './ui.mjs'

// The cast shares its pupil line. Give long beards space below that line,
// and leave room on the back side of the skull on a narrow screen.
export function frameFor(face) {
  const { length, groom, beardShape } = measurements(face)
  if (beardShape && length >= 7) return { span: 47, vertical: -5.3 }
  if (beardShape) return { span: 43, vertical: -2.8 }
  if (groom?.loop) return { span: 41, vertical: -0.8 }
  return { span: 38.25, vertical: -1.63 }
}

export function project(frame, camera, width, height) {
  const aspect = width / height
  const narrow = clamp(3 * (1.25 - aspect), 0, 1)
  const turn = Math.sin(camera.yaw)
  const minimum = 0.8 + 0.095 * turn * turn
  // At close range orbit about the eyes, slightly ahead of the skull.
  const focus = clamp((camera.zoom - 1) / 1.4, 0, 1)
  return {
    width,
    height,
    yaw: camera.yaw,
    pitch: camera.pitch,
    reverse: camera.reverse,
    span: (frame.span * Math.max(1, minimum / aspect)) / camera.zoom,
    pan: frame.vertical * (1 - focus) + camera.pan,
    offset: turn * (1.85 * narrow * (1 - focus) - 6.5 * focus) + camera.offset,
  }
}
