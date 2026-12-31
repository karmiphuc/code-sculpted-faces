import { Color, DataArrayTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshPhongMaterial } from 'three'
import { findSitter } from '../catalog.mjs'
import { chartSize, reliefPixels, skinMap } from '../skin.mjs'
import { anchors } from './landmarks.mjs'
import { acquireTiles, hues } from './tiles.mjs'
import { frame, light, softbox, glint } from './lighting.mjs'
import { surface, binding, normals, finish } from './surface.mjs'
import { complexion } from './complexion.mjs'
import { hair } from './hair.mjs'

const varyings = /* glsl */ `
 varying vec4 vKn;
 varying vec3 vObj;
 varying float studioSlope;
 flat varying vec2 faceInfo;
`
const fragmentPars = /* glsl */ `
 precision highp sampler2DArray;
 uniform float studioCast, knPix;
 uniform vec3 faceTint;
 uniform vec4 studioTip, studioAlar, studioTissue, studioEarAnchor, studioCorneaLight;
 uniform vec3 studioRim;
 uniform vec2 studioWhite;
 uniform sampler2DArray studioRelief, studioStrands, knSquares;
 const float studioInk=1., studioUseRelief=1., knCalm=0., vCalm=0.;
`

function chunk(src, name, text) {
  const marker = '#include <' + name + '>'
  if (src.split(marker).length !== 2) throw Error('Expected one Three.js shader chunk ' + name)
  return src.replace(marker, () => text)
}

function compile(program, uniforms) {
  Object.assign(program.uniforms, uniforms)
  // All landmarks, including the bridge of the nose, live on the local
  // surface. The model matrix can turn without dragging a texture across it.
  let vertex = 'attribute vec4 extra, skin;\n' + varyings + program.vertexShader
  vertex = chunk(vertex, 'color_vertex', 'vColor=color;')
  vertex = chunk(vertex, 'beginnormal_vertex', 'vec3 objectNormal=normalize(normal);')
  program.vertexShader = chunk(
    vertex,
    'begin_vertex',
    `
   vec3 transformed=position;
   vKn=vec4(uv,extra.x,extra.z);
   // Material and grain phase travel together without interpolation.
   faceInfo=vec2(skin.w,.37);
   vObj=position;
   studioSlope=abs(normal.x);
 `,
  )
  let fragment = varyings + fragmentPars + frame + program.fragmentShader
  fragment = chunk(fragment, 'lights_phong_pars_fragment', light)
  fragment = chunk(fragment, 'shadowmap_pars_fragment', '#include <shadowmap_pars_fragment>\n' + softbox)
  fragment = chunk(fragment, 'color_fragment', surface + complexion + binding + hair + '\ndiffuseColor.rgb=kC;')
  fragment = chunk(fragment, 'normal_fragment_maps', normals)
  fragment = chunk(fragment, 'lights_phong_fragment', finish)
  program.fragmentShader = chunk(fragment, 'opaque_fragment', glint)
}

export function surfaceFor(id, { clay, detail, pack }) {
  const { width, height } = chartSize
  const map = reliefPixels(skinMap(id, { detail, pack }))
  const relief = new DataArrayTexture(map, width, height, 1)
  relief.magFilter = LinearFilter
  relief.minFilter = LinearMipmapLinearFilter
  relief.generateMipmaps = true
  relief.anisotropy = 4
  relief.needsUpdate = true
  const tiles = acquireTiles()
  const { name, role, definition } = findSitter(id)
  const uniforms = {
    ...anchors(definition),
    studioCast: { value: clay ? 1 : 0 },
    knPix: { value: 0.04 },
    faceTint: { value: new Color(hues[role]) },
    studioRelief: { value: relief },
    studioStrands: { value: tiles.strands },
    knSquares: { value: tiles.samples },
  }
  const material = new MeshPhongMaterial({ vertexColors: true, specular: 0, shininess: 1, side: DoubleSide })
  material.name = 'Sculpt • ' + name
  material.customProgramCacheKey = () => 'code-sculpted-faces-1'
  material.onBeforeCompile = (shader) => compile(shader, uniforms)
  const cache = new Map([[detail, map]])
  return {
    material,
    setDetail(enabled) {
      if (typeof enabled !== 'boolean') throw TypeError('Detail must be a boolean')
      if (!cache.has(enabled)) cache.set(enabled, reliefPixels(skinMap(id, { detail: enabled, pack })))
      if (relief.image.data === cache.get(enabled)) return
      relief.image.data = cache.get(enabled)
      relief.needsUpdate = true
    },
    setPixelSize(cm) {
      if (!Number.isFinite(cm) || cm <= 0) throw RangeError('Expected a positive number of centimetres per pixel')
      uniforms.knPix.value = cm
    },
    dispose() {
      cache.clear()
      material.dispose()
      relief.dispose()
      tiles.release()
    },
  }
}
