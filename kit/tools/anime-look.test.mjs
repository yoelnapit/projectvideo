import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Scene,
  Mesh,
  BoxGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  NearestFilter,
  BackSide,
  Texture,
} from '../engine/lib/three.module.js'
import {
  animeLook,
  animePalettes,
  animeGradientMap,
  animeLight,
  animeSky,
  animeOutline,
} from '../engine/anime-look.js'

test('animeLook and animePalettes cover golden, day, dusk, and night presets', () => {
  for (const mood of ['golden', 'day', 'dusk', 'night']) {
    assert.ok(animePalettes[mood])
    const look = animeLook[mood]
    assert.ok(look.inkStrength > 0.8)
    assert.ok(look.inkWidth > 1.5)
    assert.ok(look.sat >= 1.1)
    assert.ok(look.halation > 0.2)
  }
})

test('animeGradientMap creates a cached crisp NearestFilter step DataTexture', () => {
  const g3 = animeGradientMap(3)
  assert.ok(g3.isDataTexture)
  assert.equal(g3.minFilter, NearestFilter)
  assert.equal(g3.magFilter, NearestFilter)
  assert.equal(g3.generateMipmaps, false)
  assert.equal(animeGradientMap(3), g3)
  assert.notEqual(animeGradientMap(4), g3)
})

test('animeLight converts standard meshes to MeshToonMaterial cel shading while keeping MeshBasicMaterial intact', () => {
  const scene = new Scene()
  const renderer = { shadowMap: {} }
  const tex = new Texture()
  const stdMat = new MeshStandardMaterial({ color: '#e88b48', map: tex })
  const basicMat = new MeshBasicMaterial({ color: '#ffffff' })
  const mesh = new Mesh(new BoxGeometry(), stdMat)
  const card = new Mesh(new BoxGeometry(), basicMat)
  scene.add(mesh, card)

  const rig = animeLight(scene, renderer, { mood: 'golden' })
  assert.equal(renderer.shadowMap.enabled, true)
  assert.ok(rig.key.castShadow && rig.rim && rig.fill && rig.bounce)

  rig.finish(scene, { bands: 3, albedo: 0.9 })
  assert.equal(mesh.material.isMeshToonMaterial, true)
  assert.equal(mesh.material.gradientMap, animeGradientMap(3))
  assert.equal(mesh.material.map, tex)
  assert.equal(mesh.castShadow, true)
  assert.equal(mesh.receiveShadow, true)
  assert.equal(card.material, basicMat)
})

test('animeSky attaches a BackSide dome tagged userData.sky for ink pass exclusion', () => {
  const scene = new Scene()
  const dome = animeSky(scene, { mood: 'dusk', radius: 36 })
  assert.equal(dome.userData.sky, true)
  assert.equal(dome.userData.ndSkip, true)
  assert.equal(dome.material.side, BackSide)
  assert.equal(dome.material.depthWrite, false)
})

test('animeOutline attaches BackSide hull to solid meshes, skips sky/basic, and supports rimIntensity override', () => {
  const scene = new Scene()
  const renderer = { shadowMap: {} }
  const rig = animeLight(scene, renderer, { mood: 'golden', rimIntensity: 3.1 })
  assert.equal(rig.rim.intensity, 3.1)

  animeSky(scene, { mood: 'golden' })
  const actor = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: '#ffaa88' }))
  const basic = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ color: '#ffffff' }))
  scene.add(actor, basic)

  const out = animeOutline(scene, { thickness: 0.005, color: '#26181c' })
  assert.equal(out.count, 1)
  assert.equal(actor.children.length, 1)
  assert.equal(actor.children[0].userData.outline, true)
  assert.equal(actor.children[0].material.side, BackSide)
  assert.equal(basic.children.length, 0)

  out.dispose()
  assert.equal(actor.children.length, 0)
})

import {storybookLight} from '../engine/anime-look.js'
import {PCFSoftShadowMap,Group} from '../engine/lib/three.module.js'
import {shoeShadows} from '../engine/contact-shadow.js'
test('portrait lights filter shadows and avoid a second sleeve outline',()=>{
 const scene=new Scene(),renderer={shadowMap:{}}
 const rig=storybookLight(scene,renderer)
 assert.equal(renderer.shadowMap.type,PCFSoftShadowMap)
 const sleeve=new Mesh(new BoxGeometry(),new MeshStandardMaterial())
 sleeve.material.name='SageJacket'
 scene.add(sleeve)
 rig.finish(sleeve)
 assert.equal(animeOutline(sleeve).count,0)
 assert.ok(rig.key.shadow.normalBias>0)
})
test('shoe contacts fade on lift and return deterministically',()=>{
 const scene=new Scene(),root=new Group(),footL=new Group(),footR=new Group()
 root.add(footL,footR)
 const actor={root,bones:{footL,footR},plants:{L:{lift:0}}}
 const update=shoeShadows(scene,[{actor}])
 update()
 const patch=scene.children[0],rest=patch.material.opacity
 actor.plants.L.lift=.15
 update()
 assert.ok(patch.material.opacity<rest*.2)
 actor.plants.L.lift=0
 update()
 assert.equal(patch.material.opacity,rest)
})
