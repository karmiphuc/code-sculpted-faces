# Using the sculptor

The [public entry point](../src/index.mjs) exposes ES modules. Three.js 0.187.0 is pinned because the surface material replaces named parts of its Phong shader. Use a single copy of Three.js in a consuming application. The viewer bundles that copy for offline use.

## Select a portrait

```js
import { catalog, composeFace, measurements } from './src/index.mjs'

const studies = catalog.filter(face => face.source === 'study')
const archer = composeFace({ from: 'archer3' })
const second = composeFace({ ...archer, nose: 'falconer' })
const landmarks = measurements(second)
```

The 80 ordered entries include an `id`, a family `role` and `title`, a one-based `number`, and a `source` of `study` or `composite`. IDs such as `archer3` are stable. The original work used these names to locate the same individual in a larger cast.

Use an ID or the return value of `composeFace` wherever this guide says **sitter**. The return value is frozen. To share a recipe, serialize it as JSON, then call `composeFace` on the parsed object when loading it. Keep the library revision alongside a recipe for reproducible results. The URL fragment stores identity. It opens at the default camera angle.

| Recipe key | Meaning |
| --- | --- |
| `from` | Optional ID from the 80 portraits. Without overrides this restores the original exactly. |
| `style` | A direct study for scalp, haircut and facial hair. Required for a new recipe without `from`. |
| `skull`, `eyes`, `nose`, `mouth`, `skin` | Direct study IDs for these regions. Missing parts inherit from the original recipe or the selected style. |
| `age` | Fraction from 0 to 1 controlling adult ageing, creases and related features. |
| `width` | Head breadth adjustment in percent from −7 to +5. |
| `hair` | Integer RGB swatch between 0 and 0xffffff. Use a decimal integer in JSON. |
| `seed` | Unsigned 32-bit integer for reproducible variation. |

`measurements(sitter)` returns a deep copy of the fitted data. It is safe to annotate that copy. Editing the copy has no effect on a future sculpt. For the 26 direct studies, changing a recipe control invokes the composite fitter. It can change related proportions. Use `setDetail` for a texture-only change.

## Add a head to a scene

```js
import { createFace } from './src/index.mjs'

const face = createFace('leader3', { bust: false })
scene.add(face.mesh)
face.setPixelSize(0.05)
face.setDetail(false)
face.setDetail(true)
// On removal
face.dispose()
```

The [two-portrait integration test](../tests/embedding.mjs) includes a complete camera, lights, renderer and cleanup. Use a hemisphere and directional light for a simple setup. `face.mesh` is a Three.js mesh with its own geometry and shader-backed material. Move the object with its transform. Vertex positions also serve as local skin coordinates, so baking a translation into those positions can move features away from their anchors.

- **Coordinates** are centimetres, with +Y up and +Z toward the frontal camera. The original pupil line is near Y = 164.2. The short neck ends near Y = 144. Scale the mesh by 0.01 in a metre-based scene.
- **Options** include `bust` (default true), `clay` (false), `effort` (0 to 1, default 0) and `detail` (true). Effort braces a resting expression. Clay omits grooming and clothing. Bust false omits the extended shoulders and binding.
- **Detail** changes the relief map on the existing geometry. `setPixelSize(cm)` takes the positive vertical span in centimetres divided by the height in physical pixels. It controls the strength of fine detail at distance.
- **Ownership** stays with the handle. Calling `dispose()` detaches its mesh, releases its texture and geometry, and releases shared tiles once the last user is gone.

For just the geometry call `sculptFace(sitter, { clay, bust, effort })`. The returned indexed `BufferGeometry` belongs to the caller. Call its `dispose()` when finished. The vertex attributes are packed for the included material. For example, the normal has three signed components and a padding byte. The UV coordinates also encode surface regions. A generic material or mesh exporter will not reproduce this shader automatically.

## Use the reference lights and camera

```js
import { portraitStage } from './src/index.mjs'

const stage = portraitStage(document.querySelector('canvas'))
stage.render('falconer', { width: 640, height: 800, yaw: -0.645, span: 47, pan: -5.3 })
// On teardown
stage.dispose()
```

`portraitStage(canvas, { shadowSize, pack })` owns one live portrait. The default shadow map is 2048 pixels square. `render` returns its current mesh and accepts the face options, dimensions in physical pixels, `yaw` and `pitch` in radians, vertical `fov` in degrees, vertical `span` in centimetres, vertical `pan`, lateral `offset` and `reverse` for the key light. Specify size and framing on every draw. Changing sitter, clay, bust or effort rebuilds geometry. The stage also exposes its renderer, camera and scene. Keep a separate handle if you need more than one head at once.

## Skin data

`skinMap(sitter, { detail, pack })` returns an owned 704 × 790 × 2 byte array. `chartSize` exposes its width and height. The channels are signed contrast and pigment centred at 128. They are intermediate data for the supplied shader.

The ordinary build is fully procedural. A separate Node-only loader in [primary.mjs](../src/fit/primary.mjs) accepts a compatible local directory. It checks the dimensions, study IDs, landmark digests, decompressed lengths and digests of all maps. The full format uses 26 studies. The earlier format supplies only 20. Pass the returned pack to a stage, face or skin map. The base finish always uses generated grain.

Only the explicit studio build reads a pack. Its output is `private/Faces.html`. Treat that file as private material. The navigation thumbnails always use the public procedural studies.
