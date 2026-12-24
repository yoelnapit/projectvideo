import * as T from './lib/three.module.js'

const gradCache = new Map()

/**
 * Frozen anime cel-shading post-processing presets for `createFinish` (`golden`, `day`, `dusk`, `night`).
 */
export const animePalettes = Object.freeze({
  golden: Object.freeze({
    ink: '#26181c',
    skyTop: '#4e7ec2',
    skyMid: '#f7b488',
    skyHorizon: '#ffdcb0',
    keyColor: '#ffd49c',
    keyIntensity: 2.95,
    fillSky: '#b7d6ff',
    fillGround: '#d89b72',
    fillIntensity: 0.92,
    rimColor: '#fff0be',
    rimIntensity: 2.25,
    bounceColor: '#ffe4c4',
    bounceIntensity: 0.42,
    lift: '#0a050c',
    gain: '#fff9f2',
    halation: 0.34,
    sat: 1.16,
    vig: 0.16,
  }),
  day: Object.freeze({
    ink: '#231a22',
    skyTop: '#4e8ed8',
    skyMid: '#9cd2f7',
    skyHorizon: '#eef7ff',
    keyColor: '#fff4df',
    keyIntensity: 2.85,
    fillSky: '#cce5ff',
    fillGround: '#bfa992',
    fillIntensity: 0.95,
    rimColor: '#ffffff',
    rimIntensity: 1.85,
    bounceColor: '#dff0ff',
    bounceIntensity: 0.38,
    lift: '#05060b',
    gain: '#ffffff',
    halation: 0.26,
    sat: 1.14,
    vig: 0.14,
  }),
  dusk: Object.freeze({
    ink: '#21152b',
    skyTop: '#312b6e',
    skyMid: '#a5568d',
    skyHorizon: '#ff9e7c',
    keyColor: '#ffaa82',
    keyIntensity: 2.75,
    fillSky: '#9899e8',
    fillGround: '#82465a',
    fillIntensity: 0.85,
    rimColor: '#ffd2a6',
    rimIntensity: 2.35,
    bounceColor: '#d09ce0',
    bounceIntensity: 0.34,
    lift: '#0b0414',
    gain: '#fff4ef',
    halation: 0.36,
    sat: 1.18,
    vig: 0.19,
  }),
  night: Object.freeze({
    ink: '#1a1428',
    skyTop: '#111638',
    skyMid: '#24326e',
    skyHorizon: '#485a98',
    keyColor: '#a8c8ff',
    keyIntensity: 2.35,
    fillSky: '#6e8ae0',
    fillGround: '#32294a',
    fillIntensity: 0.78,
    rimColor: '#9ce2ff',
    rimIntensity: 2.55,
    bounceColor: '#8d7cc4',
    bounceIntensity: 0.28,
    lift: '#040614',
    gain: '#f2f6ff',
    halation: 0.30,
    sat: 1.12,
    vig: 0.20,
  }),
})

export const animeLook = Object.freeze(
  Object.fromEntries(
    Object.entries(animePalettes).map(([mood, p]) => [
      mood,
      Object.freeze({
        ink: p.ink,
        inkWidth: 1.72,
        inkStrength: 0.90,
        creaseStrength: 0.64,
        printGrain: 0.02,
        sat: p.sat,
        vig: p.vig,
        halation: p.halation,
        cinematic: true,
        film: 0.78,
        lift: p.lift,
        gain: p.gain,
        cinf: 2.8,
      }),
    ])
  )
)

function resolveMood(mood) {
  return Object.hasOwn(animePalettes, mood) ? mood : 'golden'
}

/**
 * Create a cached crisp step-band `DataTexture` for `MeshToonMaterial.gradientMap`.
 */
export function animeGradientMap(bands = 3) {
  const n = Math.max(2, Math.min(6, Math.round(bands || 3)))
  if (gradCache.has(n)) return gradCache.get(n)
  const steps = n === 2 ? [96, 255] : n === 3 ? [92, 178, 255] : n === 4 ? [76, 148, 214, 255] : Array.from({ length: n }, (_, i) => Math.round(70 + (185 * i) / (n - 1)))
  const data = new Uint8Array(steps.length * 4)
  for (let i = 0; i < steps.length; i++) {
    const v = steps[i]
    data[i * 4] = v
    data[i * 4 + 1] = v
    data[i * 4 + 2] = v
    data[i * 4 + 3] = 255
  }
  const tex = new T.DataTexture(data, steps.length, 1, T.RGBAFormat)
  tex.minFilter = T.NearestFilter
  tex.magFilter = T.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  gradCache.set(n, tex)
  return tex
}

/**
 * Install directional cel key/fill/rim/bounce lighting and return `finish(root)` to convert
 * scene meshes to sharp cel-shaded `MeshToonMaterial` with anime ink preset `look`.
 */
export function animeLight(scene, renderer, { mood = 'golden', span = 3.7, mapSize = 2048, rimIntensity, keyIntensity } = {}) {
  const mKey = resolveMood(mood)
  const p = animePalettes[mKey]
  const look = animeLook[mKey]

  const key = new T.DirectionalLight(p.keyColor, keyIntensity ?? p.keyIntensity)
  key.position.set(-5.2, 5.1, 2.8)
  key.target.position.set(0, 1.3, 0)
  const fill = new T.HemisphereLight(p.fillSky, p.fillGround, p.fillIntensity)
  const rim = new T.DirectionalLight(p.rimColor, rimIntensity ?? p.rimIntensity)
  rim.position.set(3.8, 3.6, -3.6)
  const bounce = new T.DirectionalLight(p.bounceColor, p.bounceIntensity)
  bounce.position.set(1.2, -0.2, 4.0)
  scene.add(key, key.target, fill, rim, bounce)

  if (renderer && renderer.shadowMap) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
  }
  key.castShadow = true
  key.shadow.mapSize.set(mapSize, mapSize)
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.15, far: 16 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.radius = 2.0
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.012

  const matCache = new Map()
  function finish(root, { casts = true, bands = 3, albedo = 1 } = {}) {
    const grad = animeGradientMap(bands)
    const soft = bands>=4 ? animeGradientMap(6) : grad
    root.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.isMeshBasicMaterial || o.userData.sky) return
      const src = o.material
      if (src.onBeforeCompile && src.onBeforeCompile !== T.Material.prototype.onBeforeCompile) {
        o.castShadow = casts && !src.transparent
        o.receiveShadow = true
        return
      }
      const keyId = `${src.uuid}:${bands}`
      if (!matCache.has(keyId)) {
        const toon = new T.MeshToonMaterial({
          color: src.color ? src.color.clone() : new T.Color('#ffffff'),
          map: src.map || null,
          gradientMap: /skin|face|cheek/i.test(src.name||'') ? soft : grad,
          side: src.side ?? T.FrontSide,
          vertexColors: Boolean(src.vertexColors),
          transparent: Boolean(src.transparent),
          opacity: src.opacity ?? 1,
          alphaTest: src.alphaTest ?? 0,
          depthWrite: src.depthWrite ?? true,
        })
        matCache.set(keyId, toon)
      }
      o.material = matCache.get(keyId)
      if (albedo !== 1 && !o.userData.animeGraded) {
        const cloned = o.material.clone()
        cloned.color.multiplyScalar(albedo)
        o.material = cloned
        o.userData.animeGraded = true
      }
      o.castShadow = casts && !o.material.transparent
      o.receiveShadow = true
    })
  }

  return { key, fill, rim, bounce, finish, look }
}

/**
 * Add a seamless painterly anime sky dome (`userData.sky = true`, never ink-outlined).
 */
export function animeSky(scene, { mood = 'golden', radius = 42 } = {}) {
  const p = animePalettes[resolveMood(mood)]
  let map = null
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 256
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 0, c.height)
    g.addColorStop(0.0, p.skyTop)
    g.addColorStop(0.46, p.skyMid)
    g.addColorStop(0.56, p.skyHorizon)
    g.addColorStop(1.0, p.skyHorizon)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)
    map = new T.CanvasTexture(c)
  }
  const geo = new T.SphereGeometry(radius, 32, 20)
  const mat = new T.MeshBasicMaterial({
    color: map ? '#ffffff' : p.skyMid,
    map,
    side: T.BackSide,
    depthWrite: false,
  })
  const dome = new T.Mesh(geo, mat)
  dome.userData.sky = true
  dome.userData.ndSkip = true
  scene.add(dome)
  return dome
}

/**
 * Attach crisp inverted-hull anime outlines (`BackSide`, extruded along vertex normals)
 * to solid meshes and skinned characters, skipping `userData.sky` and `MeshBasicMaterial`.
 */
export function animeOutline(root, { thickness = 0.004, color = '#26181c', opacity = 1 } = {}) {
  if (!(thickness > 0 && Number.isFinite(thickness))) throw RangeError('Outline thickness must be positive')
  const mat = new T.MeshBasicMaterial({
    color,
    side: T.BackSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: thickness }
    shader.vertexShader = 'uniform float uOutlineWidth;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normalize(objectNormal) * uOutlineWidth;'
    )
  }
  const targets = []
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.material || Array.isArray(o.material)) return
    if (o.userData.sky || o.userData.outline || o.userData.ndSkip) return
    if (o.material.isMeshBasicMaterial || o.material.transparent) return
    targets.push(o)
  })
  const created = []
  for (const o of targets) {
    const hull = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, mat) : new T.Mesh(o.geometry, mat)
    if (o.isSkinnedMesh && o.skeleton) hull.bind(o.skeleton, o.bindMatrix)
    hull.name = (o.name || 'mesh') + '_outline'
    hull.userData.outline = true
    hull.userData.ndSkip = true
    hull.castShadow = false
    hull.receiveShadow = false
    hull.frustumCulled = o.frustumCulled
    o.add(hull)
    created.push(hull)
  }
  return {
    count: created.length,
    material: mat,
    dispose() {
      for (const hull of created) hull.parent?.remove(hull)
      mat.dispose()
    },
  }
}

// Tuned for createFinish in linear light. Do not apply a second tone mapper.
export function storybookLight(scene,renderer,{mood='golden',...options}={}){
  const palette=animePalettes[resolveMood(mood)]
  const twilight=mood==='night'||mood==='dusk'
  const rig=animeLight(scene,renderer,{
    mood, keyIntensity:palette.keyIntensity*.78, rimIntensity:palette.rimIntensity*.65,
    ...options
  })
  rig.key.position.set(-4.8,twilight?3.2:4.5,3.4)
  rig.fill.intensity*=1.06
  if(mood==='golden'){
    rig.key.color.set('#ffd5a1')
    rig.fill.color.set('#b3d0fb')
    rig.rim.position.set(3.8,1.65,-4.5)
    rig.rim.intensity*=1.21
  }
  if(mood==='night'){
    rig.bounce.color.set('#ffc18e')
    rig.bounce.intensity=.62
    rig.key.color.set('#bdceff')
  }
  rig.look={
    ...rig.look, film:.93, sat:twilight?1.045:1.025,
    inkWidth:1.25, inkStrength:.48, creaseStrength:.32,
    halation:twilight ? .21 : .16, printGrain:.014, vig:twilight ? .16 : .11,
    cinf:2.1, near:.66
  }
  return rig
}
