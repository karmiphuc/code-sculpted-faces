import { Scene, WebGLRenderer, PerspectiveCamera, HemisphereLight, DirectionalLight, PCFShadowMap } from 'three'
import { createFace } from '../face.mjs'
import { findSitter } from '../catalog.mjs'

// These are the five framing profiles used for the original studies. The
// framing envelope depends on the hair and beard. Expanding it to include
// the entire collar changes the density of shadows on the eyes and nose.
const framing = { close: 179.2, full: 180.75, pinned: 181.275, knot: 182.673065, long: 180.75 }
function shadowExtent(id, clay) {
  const lens = clay ? 'close' : findSitter(id).lens
  const high = framing[lens],
    low = lens === 'long' ? 143.319595 : 144
  return (Math.fround(high) - Math.fround(low)) * 0.72
}

// A stationary bust with a movable camera. Pose in object space so neither
// an orbit nor a change in lighting requires another cut of the geometry.
export function portraitStage(canvas, { pack, shadowSize = 2048 } = {}) {
  if (!Number.isInteger(shadowSize) || shadowSize < 128 || shadowSize > 4096)
    throw RangeError('Shadow size must be between 128 and 4096')
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene(),
    camera = new PerspectiveCamera(6, 1, 2, 1500)
  const sky = new HemisphereLight(0xe0ecff, 0xe3bd9f, 1.04)
  const key = new DirectionalLight(0xffe7cf, 2.14)
  const rim = new DirectionalLight(0xb5dcff, 1.041)
  const fill = new DirectionalLight(0xc7d5e3, 0.34)
  key.castShadow = true
  key.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(key.shadow.camera, { near: 10, far: 640 })
  key.shadow.bias = -0.00018
  key.shadow.normalBias = 0.11
  fill.position.set(60, 33, 90)
  scene.add(sky, key, key.target, rim, fill)
  let current,
    identity,
    illumination,
    destroyed = false
  function render(
    id,
    {
      width = canvas.width,
      height = canvas.height,
      clay = false,
      detail = true,
      effort = 0,
      bust = true,
      yaw = 0,
      pitch = 0,
      span = 37,
      pan = -0.32,
      offset = 0,
      reverse = false,
      fov = 6,
    } = {},
  ) {
    if (destroyed) throw Error('This stage has been disposed')
    if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 8192))
      throw RangeError('Invalid canvas dimensions')
    if (![yaw, pitch, span, pan, offset, fov].every(Number.isFinite) || span <= 0 || fov <= 0 || fov >= 180)
      throw RangeError('Invalid camera')
    if (typeof detail !== 'boolean' || typeof reverse !== 'boolean')
      throw TypeError('detail and reverse must be booleans')
    findSitter(id)
    const signature = JSON.stringify([id, clay, effort, bust])
    const lighting = clay + '/' + reverse
    if (signature !== identity) {
      const next = createFace(id, { clay, detail, effort, bust, pack })
      scene.add(next.mesh)
      current?.dispose()
      current = next
      identity = signature
      // Keep the same density in shadow texels per centimetre as the
      // reference camera. The shoulders extend out of the portrait.
      const extent = shadowExtent(id, clay)
      Object.assign(key.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent })
      key.shadow.camera.updateProjectionMatrix()
      key.shadow.radius = shadowSize / (2 * extent)
      renderer.shadowMap.needsUpdate = true
    }
    current.setDetail(detail)
    current.setPixelSize(span / height)
    if (lighting !== illumination) {
      const y = 163.91
      key.position.set((reverse ? 184 : -194) * (clay ? 1 : 0.694), y + (clay ? 299 : 224), clay ? 160 : 209)
      key.target.position.set(0, y, 1)
      rim.position.set(reverse ? -140 : 140, 65, -174)
      key.intensity = clay ? 2.723 : 2.14
      rim.intensity = clay ? 1.39 : 1.041
      fill.intensity = clay ? 0.514 : 0.556
      sky.intensity = clay ? 0.692 : 1.04
      illumination = lighting
      renderer.shadowMap.needsUpdate = true
    }
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    camera.fov = fov
    const range = span / (2 * Math.tan((fov * Math.PI) / 360))
    camera.near = Math.max(1, range - 49)
    camera.far = range + 49
    const x = Math.cos(yaw) * offset,
      y = 164.2 + pan,
      z = 1 - Math.sin(yaw) * offset
    camera.position.set(
      x + range * Math.sin(yaw) * Math.cos(pitch),
      y + range * Math.sin(pitch),
      z + range * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(x, y, z)
    camera.setViewOffset(width, height, 0, 0, width, height)
    renderer.render(scene, camera)
    return current.mesh
  }
  return {
    render,
    renderer,
    scene,
    camera,
    dispose() {
      if (destroyed) return
      current?.dispose()
      current = null
      key.shadow.dispose()
      renderer.dispose()
      destroyed = true
    },
  }
}
