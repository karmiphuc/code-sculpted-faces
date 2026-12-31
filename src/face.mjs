import { Mesh } from 'three'
import { sculptFace } from './geometry.mjs'
import { surfaceFor } from './render/material.mjs'

/** Return an independently disposable scene object. No canvas or DOM needed. */
export function createFace(id, { clay = false, detail = true, bust = true, effort = 0, pack } = {}) {
  const geometry = sculptFace(id, { clay, bust, effort })
  let surface
  try {
    surface = surfaceFor(id, { clay, detail, pack })
  } catch (error) {
    geometry.dispose()
    throw error
  }
  const mesh = new Mesh(geometry, surface.material)
  mesh.name = geometry.name
  mesh.castShadow = mesh.receiveShadow = true
  let disposed = false
  const live = (fn) => (value) => {
    if (disposed) throw Error('This face has been disposed')
    fn(value)
  }
  return {
    mesh,
    setDetail: live(surface.setDetail),
    setPixelSize: live(surface.setPixelSize),
    dispose() {
      if (disposed) return
      disposed = true
      mesh.removeFromParent()
      geometry.dispose()
      surface.dispose()
    },
  }
}
