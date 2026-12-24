import * as T from './lib/three.module.js'

import {useTextile} from './textile-maps.js'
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
  function finish(root, { casts = true, bands = 3, albedo = 1, portrait = false } = {}) {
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
      const keyId = `${src.uuid}:${bands}:${portrait}`
      if (!matCache.has(keyId)) {
        const toon = new T.MeshToonMaterial({
          name:src.name,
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
        if(portrait){
          // Retain cool half-tones and limit the flat fill from back-facing lights.
          const skin=/skin|face|peach|cheek|earconcha/i.test(src.name)
          toon.gradientMap=portraitRamp(skin)
          if(skin){
            toon.onBeforeCompile=shader=>{
              shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
                float rimSkin=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
                float shadeSkin=1.-smoothstep(.18,.66,dot(outgoingLight,vec3(.213,.715,.072)));
                vec3 bounceSkin=mix(vec3(.032,.026,.043),vec3(.071,.034,.021),.5+.5*normal.y);
                float edgeWarm=shadeSkin*smoothstep(.06,.86,rimSkin);
                outgoingLight+=vec3(.058,.012,.007)*edgeWarm;
                outgoingLight+=diffuseColor.rgb*(bounceSkin*shadeSkin+vec3(.15,.064,.039)*rimSkin);
                outgoingLight*=mix(vec3(1.),vec3(1.018,.984,.983),shadeSkin);
                #include <opaque_fragment>`)
            }
          }
          if(/iris|amberRing/i.test(src.name)){
            const axis=new T.Vector3(),tint=new T.Color()
            toon.onBeforeRender=()=>{
              const source=key.position.z>0?key:rim
              axis.subVectors(source.position,source.target.position).normalize()
              tint.copy(source.color).multiplyScalar(Math.min(.18,.055+.048*source.intensity))
            }
            toon.onBeforeCompile=shader=>{
              shader.uniforms.uCatchAxis={value:axis}
              shader.uniforms.uCatchTint={value:tint}
              shader.fragmentShader='uniform vec3 uCatchAxis,uCatchTint;\n'+shader.fragmentShader
              shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
                vec3 eyeView=normalize(vViewPosition);
                vec3 eyeHalf=normalize(eyeView+mat3(viewMatrix)*uCatchAxis);
                float glossEye=pow(max(0.,dot(normal,eyeHalf)),54.);
                outgoingLight+=uCatchTint*glossEye+diffuseColor.rgb*.06;
                #include <opaque_fragment>`)
            }
          }
          if(/wool|sweater|knit|twill|denim|rib|fabric|jacket|oxford|pinafore|vest|chino|leather|sock|scarf|linen|shirt|coat/i.test(src.name)){
            const fiber=/leather/i.test(src.name)?3:/denim|chino|twill/i.test(src.name)?2:/knit|rib|wool|sweater|sock/i.test(src.name)?1:0
            toon.customProgramCacheKey=()=> 'textile-v2-'+fiber
            toon.onBeforeCompile=shader=>{
              shader.vertexShader='attribute vec3 restFiber; varying vec3 clothP;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n clothP=restFiber;')
              shader.fragmentShader='varying vec3 clothP;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
                float thread=(clothP.x+.41*clothP.z)*1160.+sin(clothP.y*1050.);
                float weave=sin(thread)*.054*(1.-smoothstep(.8,3.,fwidth(thread)));
                float yarn=(clothP.x-.37*clothP.z+.19*clothP.y)*272.;
                weave+=.046*sin(yarn)*(.72+.28*cos(clothP.y*152.))*(1.-smoothstep(.7,2.8,fwidth(yarn)));
                float twill=dot(clothP,vec3(483.,-621.,203.));
                float nap=sin(twill)*sin(twill*.49+clothP.y*82.);
                weave+=.041*nap*(1.-smoothstep(.55,2.7,fwidth(twill)));
                float phase=clothP.y*176.+sin(81.*clothP.x+31.*clothP.z);
                vec2 stitch=vec2((clothP.x+.43*clothP.z)*87.,clothP.y*108.);
                float column=abs(fract(stitch.x)-.5);
                float loopY=6.283185*(stitch.y-column*.83);
                float visibility=1.-smoothstep(.16,.52,max(fwidth(stitch.x),fwidth(stitch.y)));
                float rib=(.8*cos(loopY)+.36*cos(6.283185*column))*visibility;
                float dye=sin(phase*.19+sin(27.*clothP.z))*cos(19.*clothP.x+15.*clothP.z);
                float grain=sin(twill+2.*sin(thread*.49))*(1.-smoothstep(.4,1.9,fwidth(twill)));
                if(${fiber}==1)weave=.52*weave+.143*rib+.028*dye;
                if(${fiber}==2)weave+=.085*dye+.07*nap*(1.-smoothstep(.6,2.,fwidth(twill)));
                if(${fiber}==3)weave=.045*grain+.038*dye;
                float fuzz=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
                outgoingLight=outgoingLight*(1.+weave)+(.06*diffuseColor.rgb+.009)*fuzz;
                if(${fiber}==3)outgoingLight+=vec3(.069,.055,.046)*pow(max(0.,dot(normal,normalize(vec3(-.36,.54,1.)))),20.)*(1.+grain*.32);
                #include <opaque_fragment>`)
            }
          }
          if(/hair|chestnut|espresso waves/i.test(src.name)){
            // Low sheen follows the actual rim light, independent of camera cuts.
            const axis=new T.Vector3()
            const tint=new T.Color()
            toon.onBeforeRender=()=>{
              axis.subVectors(rim.position,rim.target.position).normalize()
              tint.copy(rim.color).multiplyScalar(rim.intensity*.105)
            }
            toon.onBeforeCompile=shader=>{
              shader.vertexShader='attribute vec3 restFiber;varying vec3 strandP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrandP=restFiber;')
              shader.fragmentShader='varying vec3 strandP;\n'+shader.fragmentShader
              shader.uniforms.uHairAxis={value:axis}
              shader.uniforms.uHairTint={value:tint}
              shader.fragmentShader='uniform vec3 uHairAxis,uHairTint;\n'+shader.fragmentShader.replace(
                '#include <opaque_fragment>',`
                vec3 hairL=normalize(mat3(viewMatrix)*uHairAxis);
                float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                float wrap=smoothstep(-.24,.74,dot(normal,hairL));
                float shine=1.-smoothstep(.04,.21,abs(normal.y-.42+.09*normal.x));
                float flow=strandP.x+.48*strandP.z+.014*sin(22.*strandP.y+9.*strandP.x);
                float lock=sin(205.*flow+sin(51.*flow));
                float strand=sin(876.*flow+2.*lock)*(1.-smoothstep(.45,2.6,fwidth(flow)*876.));
                outgoingLight+=diffuseColor.rgb*.092;
                outgoingLight*=1.+.068*lock+.105*strand;
                outgoingLight+=uHairTint*wrap*(.055+.94*edge*edge+.24*shine)*(1.+.24*lock+.2*strand);
                #include <opaque_fragment>`)
            }
          }
          if(skin)toon.emissive.set('#351a1c').multiplyScalar(.26)
        }
        if(portrait&&/^(SageJacket|MustardKnit|SageTrim|MustardRib|CharcoalBlazer|BlazerTrim)$/.test(src.name))o.userData.noInkHull=true
        if(portrait)useTextile(toon)
        matCache.set(keyId, toon)
      }
      if(portrait&&/cuff|turnback|hair|chestnut|espresso waves|wool|sweater|knit|twill|denim|rib|fabric|jacket|oxford|pinafore|vest|chino|leather|sock|scarf|linen|shirt|coat/i.test(src.name)&&!o.geometry.attributes.restFiber)
        o.geometry.setAttribute('restFiber',o.geometry.attributes.position.clone())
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
    depthWrite: false, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:2,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: thickness }
    shader.vertexShader = 'uniform float uOutlineWidth;\n' + shader.vertexShader.replace(
      '#include <skinning_vertex>',
      '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uOutlineWidth;'
    )
  }
  const targets = []
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.material || Array.isArray(o.material)) return
    if (!o.visible || o.userData.noInkHull || o.userData.sky || o.userData.outline || o.userData.ndSkip) return
    if (o.material.isMeshBasicMaterial || o.material.transparent) return
    targets.push(o)
  })
  const created = []
  for (const o of targets) {
    const hull = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, mat) : new T.Mesh(o.geometry, mat)
    if (o.isSkinnedMesh && o.skeleton) hull.bind(o.skeleton, o.bindMatrix)
    if(o.morphTargetInfluences) hull.morphTargetInfluences=o.morphTargetInfluences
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
const portraitMaps=new Map()
function portraitRamp(skin){
 if(!portraitMaps.has(skin)){
  const values=skin?[6,12,19,29,43,60,83,113,146,174,193,207,222,235,247,255]
                   :[0,2,4,7,12,19,28,46,82,135,169,185,209,229,245,255]
  const map=new T.DataTexture(new Uint8Array(values),values.length,1,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  portraitMaps.set(skin,map)
 }
 return portraitMaps.get(skin)
}
export function storybookLight(scene,renderer,{mood='golden',...options}={}){
  const palette=animePalettes[resolveMood(mood)]
  const twilight=mood==='night'||mood==='dusk'
  const rig=animeLight(scene,renderer,{
    mood, keyIntensity:palette.keyIntensity*.78, rimIntensity:palette.rimIntensity*.65,
    ...options
  })
  rig.key.position.set(-4.8,twilight?3.2:4.5,3.4)
  const apply=rig.finish
  rig.finish=(root,opts={})=>apply(root,{portrait:true,...opts})
  rig.fill.intensity*=.97
  rig.bounce.position.set(.6,-1.4,2.5)
  // PCFSoft filters across adjacent texels. Scale the normal offset to the map.
  if(renderer?.shadowMap)renderer.shadowMap.type=T.PCFSoftShadowMap
  const shadow=rig.key.shadow
  const texel=(shadow.camera.right-shadow.camera.left)/shadow.mapSize.x
  shadow.normalBias=texel*2.5
  shadow.bias=-.00024
  rig.bounce.intensity*=.8
  if(mood==='dusk'||mood==='golden'){
    rig.key.position.set(-4.8,mood==='dusk'?3.3:4.3,2.1)
    rig.fill.groundColor.set('#b98c89')
    rig.rim.color.set(mood==='dusk'?'#ffaf81':'#ffdf9d')
  }
  if(mood==='golden'){
    rig.key.color.set('#ffdfb3')
    rig.key.intensity*=1.16
    rig.fill.color.set('#a5c3fc')
    rig.rim.position.set(2.4,1.65,-5.5)
    rig.rim.intensity*=.92
  }
  if(mood==='night'){
    rig.bounce.color.set('#ffc18e')
    rig.bounce.intensity=.62
    rig.key.color.set('#bdceff')
  }
  rig.look={
    ...rig.look, cinematic:true, film:.96, sat:twilight?1.075:1.045,
    inkWidth:1.02, inkStrength:.31, creaseStrength:.17,
    halation:twilight ? .235 : .175, printGrain:.006, vig:twilight ? .16 : .11,
    cinf:2.1, near:.66
  }
  return rig
}
