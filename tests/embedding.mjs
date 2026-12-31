import assert from 'node:assert/strict'

// Exercise the public API in a consumer's scene, outside portraitStage.
// The second portrait has to survive a material change and disposal of the first.
export async function verifyEmbedding(page) {
  const outcome = await page.evaluate(() => {
    const { createFace, composeFace, Scene, WebGLRenderer, PerspectiveCamera, DirectionalLight, HemisphereLight } =
      Reference
    const renderer = new WebGLRenderer({ preserveDrawingBuffer: true, alpha: true, antialias: true })
    renderer.setSize(800, 400)
    const scene = new Scene(),
      camera = new PerspectiveCamera(23, 2, 1, 170)
    camera.position.set(0, 164, 100)
    camera.lookAt(0, 164, 0)
    const key = new DirectionalLight(0xffefda, 2.5)
    key.position.set(-1, 2, 2)
    scene.add(key, new HemisphereLight(0xffffff, 0xc8ae8d, 1))
    const a = createFace('leader3', { bust: false }),
      b = createFace(composeFace({ from: 'villager2' }), { bust: false })
    a.mesh.position.x = -19
    b.mesh.position.x = 19
    a.setPixelSize(0.1)
    b.setPixelSize(0.1)
    scene.add(a.mesh, b.mesh)
    const sample = () => {
      renderer.render(scene, camera)
      const gl = renderer.getContext(),
        pixels = new Uint8Array(800 * 400 * 4)
      gl.readPixels(0, 0, 800, 400, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (gl.getError()) throw Error('Consumer scene GL error')
      return pixels
    }
    const first = sample()
    a.setDetail(false)
    const switched = sample()
    a.dispose()
    const last = sample()
    b.dispose()
    renderer.dispose()
    let changed = 0,
      leak = 0,
      remaining = 0,
      coverage = 0
    for (let i = 0; i < first.length; i += 4) {
      if ((i / 4) % 800 >= 400) {
        if (first[i + 3]) coverage++
        for (let k = 0; k < 4; k++) if (first[i + k] !== switched[i + k] || first[i + k] !== last[i + k]) leak++
      } else {
        if (first[i] !== switched[i]) changed++
        if (last[i + 3]) remaining++
      }
    }
    return { changed, leak, remaining, coverage }
  })
  assert.ok(outcome.changed > 500, 'A live second face masked the first material change')
  assert.ok(outcome.coverage > 20000, 'Missing second face')
  assert.equal(outcome.leak, 0, 'Shared resource cross-talk')
  assert.equal(outcome.remaining, 0, 'First face was left in the scene')
  console.log('PASS two independently lit and disposable meshes in a plain Three.js scene')
}
