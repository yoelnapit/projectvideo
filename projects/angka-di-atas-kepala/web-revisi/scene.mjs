import * as T from './lib/three.module.js'
import { loadActor } from './glb-actor.js'
import { raniDriver, naturalWalkPose } from './rani-motion.js'
import { animeLight, animeOutline, animeLook, animePalettes } from './anime-look.js'
import { createFinish } from './finish.js'
import { createGhibliWorld, makeGhibliSkyTex } from './ghibli-env.js'

import {decorate, distinguish} from './art.mjs'
const { sin, cos, PI, min, max, abs } = Math
const clamp = (v, a = 0, b = 1) => min(b, max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (v, a, b) => T.MathUtils.smoothstep(v, a, b)
const ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x) }

// Parse language & render dimensions
const q = new URLSearchParams(location.search)
const W = Number(q.get('w')) || 1080
const H = Number(q.get('h')) || Math.round(W * 16 / 9)
const hashMatch = (location.hash || '').match(/lang=(id|en)/i)
const LANG = hashMatch ? hashMatch[1].toLowerCase() : 'id'

const allTimings = await (await fetch('./timings.json')).json()
const TDATA = allTimings[LANG] || allTimings.id
const SCENES = TDATA.scenes
const CUES = TDATA.cues
const FPS = TDATA.fps || 30

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(W, H, false)
renderer.setPixelRatio(1)
renderer.outputColorSpace = T.SRGBColorSpace
document.body.appendChild(renderer.domElement)

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(38, W / H, 0.08, 140)
scene.add(camera)

// Fade-to-black curtain attached to camera (never ink-outlined)
const fadeMat = new T.MeshBasicMaterial({
  color: '#000000', transparent: true, opacity: 0, depthTest: false, depthWrite: false,
})
const fadePlane = new T.Mesh(new T.PlaneGeometry(2, 2), fadeMat)
fadePlane.position.set(0, 0, -0.25)
fadePlane.renderOrder = 999
fadePlane.userData.ndSkip = true
fadePlane.userData.sky = true
camera.add(fadePlane)

// Lighting rig + finish pipeline
const rigLight = animeLight(scene, renderer, { mood: 'golden', span: 6.5, mapSize: 2048 })
const { key, fill, rim, bounce, finish } = rigLight
const post = createFinish(renderer, W, H)

// Dynamic warm interior lamp light for night scenes
const lampLight = new T.PointLight('#ffb96a', 0, 9.5, 1.5)
lampLight.position.set(-0.55, 1.45, -0.25)
scene.add(lampLight)

function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return { tex, canvas: c, ctx }
}

// ---------------------------------------------------------------------------
// 1. FLOATING FANTASY NUMBER BADGE SYSTEM (luminous, crisp, language-neutral)
// ---------------------------------------------------------------------------
function makeNumberBadge(text, { warm = false, scale = 0.50 } = {}) {
  const { tex, ctx, canvas } = makeCanvasTex(512, 256, () => {})
  const drawNum = (str, isWarm, glowBoost = 0) => {
    const w = canvas.width, h = canvas.height
    ctx.clearRect(0, 0, w, h)
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.52, 16, w * 0.5, h * 0.52, w * 0.36)
    if (isWarm) {
      grad.addColorStop(0.0, `rgba(255, 224, 130, ${0.76 + glowBoost * 0.24})`)
      grad.addColorStop(0.45, `rgba(255, 174, 68, ${0.36 + glowBoost * 0.20})`)
      grad.addColorStop(1.0, 'rgba(255, 160, 50, 0)')
    } else {
      grad.addColorStop(0.0, `rgba(220, 245, 255, ${0.58 + glowBoost * 0.24})`)
      grad.addColorStop(0.50, `rgba(130, 200, 255, ${0.26 + glowBoost * 0.18})`)
      grad.addColorStop(1.0, 'rgba(110, 185, 255, 0)')
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    const fontSize = str.length >= 5 ? 106 : str.length === 1 ? 168 : 130
    ctx.font = `700 ${fontSize}px "Segoe UI", "Trebuchet MS", system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const tw = ctx.measureText(str).width
    const pw = Math.min(w - 28, tw + 72)
    const ph = fontSize * 1.02 + 22
    const px = (w - pw) * 0.5, py = (h - ph) * 0.5
    ctx.beginPath()
    ctx.roundRect(px, py, pw, ph, ph * 0.48)
    ctx.fillStyle = isWarm ? 'rgba(42, 24, 10, 0.84)' : 'rgba(18, 30, 54, 0.84)'
    ctx.fill()
    ctx.lineWidth = isWarm ? 4.5 : 3.2
    ctx.strokeStyle = isWarm ? 'rgba(255, 224, 148, 0.90)' : 'rgba(214, 240, 255, 0.78)'
    ctx.stroke()

    ctx.lineJoin = 'round'
    ctx.lineWidth = 10
    ctx.strokeStyle = isWarm ? 'rgba(60, 28, 8, 0.80)' : 'rgba(20, 32, 58, 0.74)'
    ctx.strokeText(str, w * 0.5, h * 0.52)
    ctx.fillStyle = isWarm ? '#fff7dc' : '#ffffff'
    ctx.fillText(str, w * 0.5, h * 0.52)
    tex.needsUpdate = true
  }
  drawNum(text, warm, 0)
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true })
  const sprite = new T.Sprite(mat)
  sprite.scale.set(scale * 2.0, scale, 1)
  sprite.renderOrder = 40
  sprite.userData.ndSkip = true
  sprite.userData.sky = true
  let curText = text, curBoost = 0
  return {
    sprite,
    setText(newStr, newWarm = warm, boost = 0) {
      if (newStr !== curText || abs(boost - curBoost) > 0.04) {
        curText = newStr; curBoost = boost
        drawNum(newStr, newWarm, boost)
      }
    },
    setOpacity(op) { mat.opacity = clamp(op); sprite.visible = op > 0.01 },
    setScale(s) { sprite.scale.set(s * 2.0, s, 1) },
  }
}

// ---------------------------------------------------------------------------
// 2. LOAD & PREPARE PERMANENT 3D ANIME CAST (Raka, Ibu, Boss, Barista/Coworkers)
// ---------------------------------------------------------------------------
const FACE_DETAIL_MATS = new Set([
  'Ivory', 'WarmBrownIris', 'WarmMotherIris', 'AmberRing', 'Pupil', 'Catchlight',
  'LidCrease', 'WarmLip', 'MouthLine', 'WarmEspresso', 'Brows', 'LaughLine', 'EyeWhite',
  'WarmAmberRing', 'EyeIris', 'Iris', 'Lip', 'Brow',
])

function prepAnimeActor(actor, { tintMap = null, outlineThick = 0.0038 } = {}) {
  for (const m of actor.meshes) {
    const matName = m.material?.name || ''
    if (tintMap) {
      for (const [keySub, hex] of Object.entries(tintMap)) {
        if (matName.toLowerCase().includes(keySub.toLowerCase()) || m.name.toLowerCase().includes(keySub.toLowerCase())) {
          m.material = m.material.clone()
          m.material.color.set(hex)
        }
      }
    }
    if (FACE_DETAIL_MATS.has(matName) || /eye|iris|pupil|brow|lip|mouth|catch|lash|laugh/i.test(m.name + ' ' + matName)) {
      m.userData.ndSkip = true
    }
  }
  finish(actor.root, { bands: 3 })
  animeOutline(actor.root, { thickness: outlineThick, color: '#26181c' })
  const pose=raniDriver(actor)
  return {actor, drive(options){
    lastPoseIssues.push(...pose(options))
  }}
}

const raka = prepAnimeActor(await loadActor(scene, './Raka.glb'))
const ibu = prepAnimeActor(await loadActor(scene, './Ibu.glb'))
const boss = prepAnimeActor(await loadActor(scene, './Raka.glb'), {
  tintMap: {
    FacePeach:'#be805f', SoftPeach:'#be805f', Hair: '#74706a',
    Blazer: '#242934',
    Jacket: '#242934',
    Pants: '#1e222b',
    Tie: '#862b38',
  },
})
const friendA = prepAnimeActor(await loadActor(scene, './Sora.glb'))
const friendB = prepAnimeActor(await loadActor(scene, './Hana.glb'))
const friendC = prepAnimeActor(await loadActor(scene, './Sora.glb'), {
  tintMap: {
    FacePeach:'#a26343', SoftPeach:'#a26343', SageJacket:'#406381', SageTrim:'#23384c', ChinoBrown:'#364156', WarmAmberIris:'#365448',
    Pants: '#2f3542',
    Hair: '#983e25',
  },
})

// Sleek glasses on Boss's head bone
{
  const gGroup = new T.Group()
  const frameMat = new T.MeshStandardMaterial({ color: '#1e2028', roughness: 0.35 })
  const glassMat = new T.MeshBasicMaterial({ color: '#dceeff', transparent: true, opacity: 0.22 })
  for (const s of [-1, 1]) {
    const rimMesh = new T.Mesh(new T.TorusGeometry(0.056, 0.0065, 8, 20), frameMat)
    rimMesh.position.set(s * 0.082, 0.215, 0.228)
    gGroup.add(rimMesh)
    const lens = new T.Mesh(new T.CircleGeometry(0.052, 16), glassMat)
    lens.position.set(s * 0.082, 0.215, 0.226)
    gGroup.add(lens)
  }
  const bridge = new T.Mesh(new T.BoxGeometry(0.052, 0.007, 0.007), frameMat)
  bridge.position.set(0, 0.220, 0.228)
  gGroup.add(bridge)
  gGroup.traverse(o => { o.userData.ndSkip = true })
  boss.actor.bones.head.add(gGroup)
}

// Cozy barista apron & cap on friendA for Scene 2 (fitted cleanly to chest below neck!)
const baristaGear = new T.Group()
{
  const apMat = new T.MeshToonMaterial({ color: '#5a3b28' })
  const apronFront = new T.Mesh(new T.BoxGeometry(0.28, 0.32, 0.03), apMat)
  apronFront.position.set(0, 0.06, 0.135)
  baristaGear.add(apronFront)
  const pocket = new T.Mesh(new T.BoxGeometry(0.14, 0.09, 0.015), new T.MeshToonMaterial({ color: '#452b1c' }))
  pocket.position.set(0, -0.02, 0.155)
  baristaGear.add(pocket)
  friendA.actor.bones.spine.add(baristaGear)
}
const baristaCap = new T.Group()
{
  const capMat = new T.MeshToonMaterial({ color: '#452b1c' })
  const dome = new T.Mesh(new T.SphereGeometry(0.242, 18, 12, 0, PI * 2, 0, PI * 0.44), capMat)
  dome.position.set(0, 0.28, 0.02)
  baristaCap.add(dome)
  const brim = new T.Mesh(new T.CylinderGeometry(0.24, 0.26, 0.016, 18, 1, false, -PI * 0.44, PI * 0.88), capMat)
  brim.position.set(0, 0.305, 0.12)
  brim.rotation.x = 0.10
  baristaCap.add(brim)
  friendA.actor.bones.head.add(baristaCap)
}

// Warm ceramic coffee cup in Raka's right hand (Scene 2)
const coffeeCup = new T.Group()
{
  const cupBody = new T.Mesh(new T.CylinderGeometry(0.048, 0.036, 0.128, 16), new T.MeshToonMaterial({ color: '#faf4ea' }))
  const sleeve = new T.Mesh(new T.CylinderGeometry(0.046, 0.041, 0.048, 16), new T.MeshToonMaterial({ color: '#b87a48' }))
  const lid = new T.Mesh(new T.CylinderGeometry(0.052, 0.050, 0.020, 16), new T.MeshToonMaterial({ color: '#423026' }))
  lid.position.y = 0.068
  coffeeCup.add(cupBody, sleeve, lid)
  coffeeCup.position.set(0.01, -0.02, 0.055)
  coffeeCup.rotation.x = 0.12
  scene.add(coffeeCup)
  coffeeCup.rotation.x=0
  coffeeCup.position.set(-.14,1.094,-.72)
}

// Tall stack of office documents carried by Boss (Scene 3)
const bossDocs = new T.Group()
{
  for (let i = 0; i < 8; i++) {
    const col = i % 3 === 0 ? '#f7f3ea' : i % 3 === 1 ? '#e2eaf5' : '#fae8ce'
    const sheet = new T.Mesh(new T.BoxGeometry(0.30, 0.034, 0.22), new T.MeshToonMaterial({ color: col }))
    sheet.position.set((i % 2 ? 0.008 : -0.008), i * 0.036, 0)
    sheet.rotation.y = (i - 3.5) * 0.045
    bossDocs.add(sheet)
  }
  bossDocs.position.set(0, 0.12, 0.28)
  boss.actor.bones.spine.add(bossDocs)
}

// Vintage warm-brown travel suitcase prop
function makeSuitcase() {
  const g = new T.Group()
  const body = new T.Mesh(new T.BoxGeometry(0.46, 0.36, 0.18), new T.MeshStandardMaterial({ color: '#8a5233', roughness: 0.72 }))
  body.position.y = 0.18
  const strapMat = new T.MeshStandardMaterial({ color: '#4d2b18', roughness: 0.62 })
  for (const sx of [-0.14, 0.14]) {
    const st = new T.Mesh(new T.BoxGeometry(0.036, 0.368, 0.190), strapMat)
    st.position.set(sx, 0.18, 0); g.add(st)
  }
  const brass = new T.MeshStandardMaterial({ color: '#d9b15f', roughness: 0.35 })
  for (const sx of [-0.14, 0.14]) {
    const buckle = new T.Mesh(new T.BoxGeometry(0.046, 0.036, 0.198), brass)
    buckle.position.set(sx, 0.30, 0); g.add(buckle)
  }
  const handle = new T.Mesh(new T.TorusGeometry(0.065, 0.012, 8, 16, PI), strapMat)
  handle.position.set(0, 0.36, 0)
  g.add(body, handle)
  finish(g, { bands: 3 })
  return g
}
const worldSuitcase = makeSuitcase()
scene.add(worldSuitcase)

// Old printed family photo prop (rich Ghibli painted memory of Ibu & Raka!)
const photoTexObj = makeCanvasTex(320, 240, (ctx, w, h) => {
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, w, h)
  const g = ctx.createLinearGradient(16, 16, 16, h - 24)
  g.addColorStop(0, '#85bce6'); g.addColorStop(0.55, '#f4dfb8'); g.addColorStop(1, '#79a85d')
  ctx.fillStyle = g; ctx.fillRect(16, 16, w - 32, h - 38)
  // Soft sunlit clouds
  ctx.fillStyle = 'rgba(255,252,240,0.75)'
  ctx.beginPath(); ctx.arc(70, 56, 22, 0, PI * 2); ctx.arc(96, 52, 26, 0, PI * 2); ctx.arc(240, 62, 24, 0, PI * 2); ctx.fill()
  // Ibu on left (plum cardigan + silver bun)
  ctx.fillStyle = '#b47480'; ctx.beginPath(); ctx.ellipse(115, 185, 38, 42, 0, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#f8f2e4'; ctx.beginPath(); ctx.ellipse(115, 178, 16, 30, 0, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#8b929c'; ctx.beginPath(); ctx.arc(88, 128, 12, 0, PI * 2); ctx.fill() // nape bun
  ctx.fillStyle = '#f7d8c5'; ctx.beginPath(); ctx.arc(115, 118, 27, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#9aa1ab'
  ctx.beginPath(); ctx.arc(115, 112, 28, PI * 1.02, PI * 1.98); ctx.fill()
  // Young Raka on right (blue blazer + tie + dark windswept hair)
  ctx.fillStyle = '#536e8d'; ctx.beginPath(); ctx.ellipse(202, 180, 40, 48, 0, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#f8f2e4'; ctx.beginPath(); ctx.ellipse(202, 172, 15, 32, 0, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#3b5b82'; ctx.fillRect(198, 150, 8, 38)
  ctx.fillStyle = '#f7d8c5'; ctx.beginPath(); ctx.arc(202, 108, 28, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#483a34'; ctx.beginPath(); ctx.arc(202, 101, 29, PI * 0.96, PI * 2.04); ctx.fill()
  // Warm rosy cheeks, eyes, & smiles
  for (const [cx, cy] of [[115, 118], [202, 108]]) {
    ctx.fillStyle = 'rgba(240,145,135,0.35)'
    ctx.beginPath(); ctx.ellipse(cx - 13, cy + 5, 6, 3.5, 0, 0, PI * 2); ctx.ellipse(cx + 13, cy + 5, 6, 3.5, 0, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#3a2218'
    ctx.beginPath(); ctx.arc(cx - 9, cy - 2, 3.5, 0, PI * 2); ctx.arc(cx + 9, cy - 2, 3.5, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(cx - 10, cy - 3.5, 1.3, 0, PI * 2); ctx.arc(cx + 8, cy - 3.5, 1.3, 0, PI * 2); ctx.fill()
    ctx.strokeStyle = '#7c453a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy + 6, 8, 0.2, PI - 0.2); ctx.stroke()
  }
})
const familyPhotoCard = new T.Mesh(
  new T.BoxGeometry(0.19, 0.145, 0.008),
  [
    new T.MeshBasicMaterial({ color: '#f7f0e2' }), new T.MeshBasicMaterial({ color: '#f7f0e2' }),
    new T.MeshBasicMaterial({ color: '#f7f0e2' }), new T.MeshBasicMaterial({ color: '#f7f0e2' }),
    new T.MeshBasicMaterial({ map: photoTexObj.tex }), new T.MeshBasicMaterial({ color: '#e8dec8' }),
  ]
)
// NOTE: keep ndSkip FALSE so familyPhotoCard writes depth cleanly and occludes Raka behind it!
scene.add(familyPhotoCard)

// ---------------------------------------------------------------------------
// 3. LANGUAGE-NEUTRAL DYNAMIC SMARTPHONE PROP (Video Call, Reveal 7, Ticket UI)
// ---------------------------------------------------------------------------
const phoneScreenObj = makeCanvasTex(512, 896, () => {})
let lastPhoneKey = ''
let callImage=null
function drawPhoneScreen(mode, prog = 0) {
  const keyStr = `${mode}:${Math.round(prog * 25)}`
  if (!mode.startsWith('call') && keyStr === lastPhoneKey) return
  lastPhoneKey = keyStr
  const ctx = phoneScreenObj.ctx, w = 512, h = 896
  ctx.clearRect(0, 0, w, h)

  if (mode === 'off') {
    ctx.fillStyle = '#141923'; ctx.fillRect(0, 0, w, h)
    phoneScreenObj.tex.needsUpdate = true; return
  }

  if (mode === 'ringing') {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#1e2c44'); g.addColorStop(1, '#121826')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
    const pulse = 0.5 + 0.5 * sin(prog * PI * 6)
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(w * 0.5, 310, 108 + i * 32 + pulse * 18, 0, PI * 2)
      ctx.strokeStyle = `rgba(116, 224, 152, ${0.42 - i * 0.12})`; ctx.lineWidth = 6; ctx.stroke()
    }
    ctx.save(); ctx.beginPath(); ctx.arc(w * 0.5, 310, 100, 0, PI * 2); ctx.clip()
    ctx.fillStyle = '#f2cfa0'; ctx.fillRect(w * 0.5 - 105, 205, 210, 210)
    ctx.fillStyle = '#b97683'; ctx.beginPath(); ctx.ellipse(w * 0.5, 415, 76, 70, 0, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#f7dac7'; ctx.beginPath(); ctx.arc(w * 0.5, 305, 56, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#9aa1aa'; ctx.beginPath(); ctx.arc(w * 0.5, 286, 60, PI * 0.96, PI * 2.04); ctx.fill()
    ctx.fillStyle = '#2d1c16'; ctx.beginPath(); ctx.arc(w * 0.5 - 20, 304, 6, 0, PI * 2); ctx.arc(w * 0.5 + 20, 304, 6, 0, PI * 2); ctx.fill()
    ctx.strokeStyle = '#8b4e43'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(w * 0.5, 322, 16, 0.2, PI - 0.2); ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#36c96c'; ctx.beginPath(); ctx.arc(w * 0.68, 700, 56, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#e54d4d'; ctx.beginPath(); ctx.arc(w * 0.32, 700, 56, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(w * 0.68 - 22, 686, 30, 28)
    ctx.beginPath(); ctx.moveTo(w * 0.68 + 10, 700); ctx.lineTo(w * 0.68 + 26, 686); ctx.lineTo(w * 0.68 + 26, 714); ctx.closePath(); ctx.fill()
    ctx.fillRect(w * 0.32 - 22, 694, 44, 12)
    phoneScreenObj.tex.needsUpdate = true; return
  }

  if (mode === 'call_cropped' || mode === 'call_reveal_7') {
    const panUp = mode === 'call_reveal_7' ? ease(prog) : 0
    if (callImage) ctx.drawImage(callImage,0,0,w,h)
    // THE REVEAL: Glowing Golden "7" floating right above Ibu's head!
    if (mode === 'call_reveal_7' && panUp > 0.05) {
      const a7 = smooth(panUp, 0.08, 0.65)
      const ny = 148 + sin(prog * PI * 2) * 5
      ctx.save()
      ctx.globalAlpha = a7
      const halo = ctx.createRadialGradient(256, ny, 14, 256, ny, 145)
      halo.addColorStop(0.0, 'rgba(255, 224, 130, 0.94)')
      halo.addColorStop(0.45, 'rgba(255, 168, 56, 0.48)')
      halo.addColorStop(1.0, 'rgba(255, 160, 40, 0)')
      ctx.fillStyle = halo; ctx.fillRect(80, ny - 145, 352, 290)

      ctx.beginPath(); ctx.roundRect(178, ny - 92, 156, 184, 78)
      ctx.fillStyle = 'rgba(42, 24, 10, 0.48)'; ctx.fill()
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255, 226, 148, 0.95)'; ctx.stroke()

      ctx.font = '700 156px "Segoe UI", system-ui, sans-serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(54, 26, 8, 0.85)'
      ctx.strokeText('7', 256, ny + 8)
      ctx.fillStyle = '#fff8de'
      ctx.fillText('7', 256, ny + 8)
      ctx.restore()
    }

    // Minimal language-neutral video call controls
    ctx.fillStyle = 'rgba(14, 18, 28, 0.55)'; ctx.beginPath(); ctx.roundRect(76, 756, 360, 96, 48); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(150, 804, 28, 0, PI * 2); ctx.fill()
    ctx.fillStyle = '#e54d4d'; ctx.beginPath(); ctx.arc(256, 804, 34, 0, PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(362, 804, 28, 0, PI * 2); ctx.fill()

    if (mode === 'call_cropped') {
      ctx.fillStyle = '#253147'; ctx.beginPath(); ctx.roundRect(356, 42, 118, 160, 18); ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.stroke()
      ctx.fillStyle = '#f5d4c2'; ctx.beginPath(); ctx.arc(415, 114, 26, 0, PI * 2); ctx.fill()
      ctx.fillStyle = '#3b2e2a'; ctx.beginPath(); ctx.arc(415, 102, 27, PI, PI * 2); ctx.fill()
      ctx.fillStyle = '#485970'; ctx.beginPath(); ctx.ellipse(415, 174, 38, 30, 0, 0, PI * 2); ctx.fill()
    }

    phoneScreenObj.tex.needsUpdate = true; return
  }

  // Language-neutral ticket booking UI (one-way vs hesitated)
  const isOneWay = mode === 'ticket_oneway'
  ctx.fillStyle = '#f6f8fc'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#2c4c7c'; ctx.fillRect(0, 0, w, 148)
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(216, 44, 80, 62, 14); ctx.fill()
  ctx.fillStyle = '#2c4c7c'; ctx.fillRect(228, 56, 56, 26)
  ctx.beginPath(); ctx.arc(236, 94, 6, 0, PI * 2); ctx.arc(276, 94, 6, 0, PI * 2); ctx.fill()

  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(36, 186, 440, 220, 28); ctx.fill()
  ctx.strokeStyle = '#d7e2f2'; ctx.lineWidth = 4; ctx.stroke()
  ctx.fillStyle = '#48668f'
  ctx.fillRect(76, 262, 34, 86); ctx.fillRect(116, 238, 38, 110); ctx.fillRect(160, 280, 26, 68)
  ctx.fillStyle = '#c26c48'
  ctx.beginPath(); ctx.moveTo(334, 286); ctx.lineTo(384, 240); ctx.lineTo(434, 286); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#e7cfa8'; ctx.fillRect(348, 286, 72, 62)
  ctx.fillStyle = '#6c472c'; ctx.fillRect(374, 312, 20, 36)
  ctx.strokeStyle = '#2b8a57'; ctx.lineWidth = 10; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(212, 288); ctx.lineTo(304, 288); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(286, 270); ctx.lineTo(308, 288); ctx.lineTo(286, 306); ctx.stroke()
  ctx.strokeStyle = '#cbd4e1'; ctx.lineWidth = 6
  ctx.beginPath(); ctx.moveTo(302, 326); ctx.lineTo(214, 326); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(228, 314); ctx.lineTo(212, 326); ctx.lineTo(228, 338); ctx.stroke()

  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(36, 438, 440, 148, 28); ctx.fill()
  ctx.strokeStyle = '#d7e2f2'; ctx.lineWidth = 4; ctx.stroke()
  ctx.fillStyle = '#2c4c7c'; ctx.font = '700 66px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('21:30  →  06:15', 256, 514)

  const confirmed = isOneWay && prog > 0.35
  ctx.fillStyle = isOneWay ? (confirmed ? '#28a760' : '#3578d4') : '#c95656'
  ctx.beginPath(); ctx.roundRect(84, 650, 344, 118, 59); ctx.fill()
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (isOneWay) {
    ctx.beginPath(); ctx.moveTo(216, 710); ctx.lineTo(246, 738); ctx.lineTo(302, 680); ctx.stroke()
  } else {
    ctx.beginPath(); ctx.moveTo(230, 684); ctx.lineTo(282, 736); ctx.moveTo(282, 684); ctx.lineTo(230, 736); ctx.stroke()
  }
  phoneScreenObj.tex.needsUpdate = true
}

const phoneProp = new T.Group()
{
  const body = new T.Mesh(new T.BoxGeometry(0.112, 0.205, 0.014), new T.MeshStandardMaterial({ color: '#242934', roughness: 0.35 }))
  const screen = new T.Mesh(new T.PlaneGeometry(0.098, 0.178), new T.MeshBasicMaterial({ map: phoneScreenObj.tex }))
  screen.position.z = 0.0082
  const camBump = new T.Mesh(new T.BoxGeometry(0.036, 0.044, 0.006), new T.MeshStandardMaterial({ color: '#151820', roughness: 0.25 }))
  camBump.position.set(-0.025, 0.064, -0.009)
  phoneProp.add(body, screen, camBump)
  scene.add(phoneProp)
}

// ---------------------------------------------------------------------------
// 4. BUILD ALL 5 STUDIO GHIBLI 3D ENVIRONMENTS (SOLID DEPTH OCCLUSION ENABLED!)
// ---------------------------------------------------------------------------
const daySkyTex = makeGhibliSkyTex('day')
const morningSkyDome = new T.Mesh(
  new T.SphereGeometry(58, 32, 20),
  new T.MeshBasicMaterial({ map: daySkyTex, side: T.BackSide, depthWrite: false })
)
morningSkyDome.userData.sky = true; morningSkyDome.userData.ndSkip = true
scene.add(morningSkyDome)

const nightSkyTex = makeCanvasTex(512, 256, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#0a1029'); g.addColorStop(0.55, '#192550'); g.addColorStop(1, '#2b396c')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255, 248, 224, ${0.35 + (i % 5) * 0.14})`
    ctx.beginPath(); ctx.arc((i * 89) % w, (i * 43) % (h * 0.55), 1 + (i % 2), 0, PI * 2); ctx.fill()
  }
  ctx.fillStyle = '#fff5cf'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.22, 18, 0, PI * 2); ctx.fill()
  ctx.fillStyle = '#121b3e'; ctx.beginPath(); ctx.arc(w * 0.72 + 7, h * 0.22 - 4, 16, 0, PI * 2); ctx.fill()
}).tex
const nightSkyDome = new T.Mesh(
  new T.SphereGeometry(58, 28, 18),
  new T.MeshBasicMaterial({ map: nightSkyTex, side: T.BackSide, depthWrite: false })
)
nightSkyDome.userData.sky = true; nightSkyDome.userData.ndSkip = true
scene.add(nightSkyDome)

// ---- SET 1: MORNING CITY STREET (Scene 1) ----
const streetSet = new T.Group()
{
  const ground = new T.Mesh(new T.PlaneGeometry(42, 42), new T.MeshStandardMaterial({ color: '#d8ceb9', roughness: 0.92 }))
  ground.rotation.x = -PI / 2; streetSet.add(ground)
  const road = new T.Mesh(new T.PlaneGeometry(42, 6.5), new T.MeshStandardMaterial({ color: '#585e6a', roughness: 0.94 }))
  road.rotation.x = -PI / 2; road.position.set(0, 0.004, -5.2); streetSet.add(road)
  for (let i = -5; i <= 5; i++) {
    const stripe = new T.Mesh(new T.PlaneGeometry(0.45, 2.4), new T.MeshStandardMaterial({ color: '#f3efe5', roughness: 0.88 }))
    stripe.rotation.x = -PI / 2; stripe.position.set(i * 0.95, 0.008, -4.6); streetSet.add(stripe)
  }
  const curb = new T.Mesh(new T.BoxGeometry(42, 0.12, 0.26), new T.MeshStandardMaterial({ color: '#b7ae9c', roughness: 0.9 }))
  curb.position.set(0, 0.06, -2.0); streetSet.add(curb)

  const bldSpecs = [
    [-7.5, -10.8, 4.4, 7.2, '#f2d9be', '#b85c48'],
    [-2.8, -11.4, 4.6, 8.8, '#dce7f2', '#52708f'],
    [ 2.1, -10.8, 4.4, 6.8, '#f5e6cc', '#5b8a63'],
    [ 7.0, -11.2, 4.8, 8.4, '#ead7d2', '#9c6252'],
  ]
  for (const [bx, bz, bw, bh, wallHex, trimHex] of bldSpecs) {
    const b = new T.Mesh(new T.BoxGeometry(bw, bh, 3.6), new T.MeshStandardMaterial({ color: wallHex, roughness: 0.88 }))
    b.position.set(bx, bh * 0.5, bz); streetSet.add(b)
    const awning = new T.Mesh(new T.BoxGeometry(bw * 0.92, 0.28, 1.1), new T.MeshStandardMaterial({ color: trimHex, roughness: 0.82 }))
    awning.position.set(bx, 2.55, bz + 2.1); awning.rotation.x = 0.26; streetSet.add(awning)
    const winMat = new T.MeshStandardMaterial({ color: '#9cc4de', roughness: 0.4 })
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c <= 1; c++) {
        const win = new T.Mesh(new T.BoxGeometry(0.82, 1.1, 0.08), winMat)
        win.position.set(bx + c * 1.22, 3.8 + r * 1.85, bz + 1.82); streetSet.add(win)
      }
    }
  }
  for (const tx of [-4.6, -1.9, 2.3, 5.2]) {
    const trunk = new T.Mesh(new T.CylinderGeometry(0.11, 0.16, 2.3, 8), new T.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.92 }))
    trunk.position.set(tx, 1.15, -2.25); streetSet.add(trunk)
    const foliage = new T.Mesh(new T.SphereGeometry(1.05, 14, 12), new T.MeshStandardMaterial({ color: '#5fa052', roughness: 0.86 }))
    foliage.position.set(tx, 2.85, -2.25); foliage.scale.set(1.1, 0.92, 1.0); streetSet.add(foliage)
    const hi = new T.Mesh(new T.SphereGeometry(0.68, 12, 10), new T.MeshStandardMaterial({ color: '#8ac264', roughness: 0.85 }))
    hi.position.set(tx + 0.35, 3.25, -2.05); streetSet.add(hi)
  }
  finish(streetSet, { bands: 3 })
  scene.add(streetSet)
}

// ---- SET 2: CORNER COFFEE SHOP (Scene 2) ----
const coffeeSet = new T.Group()
{
  const floor = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshStandardMaterial({ color: '#d6c5ae', roughness: 0.9 }))
  floor.rotation.x = -PI / 2; coffeeSet.add(floor)
  const wall = new T.Mesh(new T.BoxGeometry(8.5, 4.6, 1.2), new T.MeshStandardMaterial({ color: '#f3e5cf', roughness: 0.88 }))
  wall.position.set(0, 2.3, -2.4); coffeeSet.add(wall)
  const woodCounter = new T.Mesh(new T.BoxGeometry(3.8, 0.96, 0.78), new T.MeshStandardMaterial({ color: '#8c5a37', roughness: 0.82 }))
  woodCounter.position.set(0, 0.48, -0.95); coffeeSet.add(woodCounter)
  const counterTop = new T.Mesh(new T.BoxGeometry(4.0, 0.08, 0.92), new T.MeshStandardMaterial({ color: '#c49263', roughness: 0.74 }))
  counterTop.position.set(0, 0.99, -0.95); coffeeSet.add(counterTop)
  for (let i = -4; i <= 4; i++) {
    const st = new T.Mesh(new T.BoxGeometry(0.46, 0.14, 1.6), new T.MeshStandardMaterial({ color: i % 2 === 0 ? '#c45b44' : '#fbf4e4', roughness: 0.85 }))
    st.position.set(i * 0.46, 2.75, -1.15); st.rotation.x = 0.30; coffeeSet.add(st)
  }
  const esp = new T.Mesh(new T.BoxGeometry(0.55, 0.44, 0.42), new T.MeshStandardMaterial({ color: '#b83c34', roughness: 0.38 }))
  esp.position.set(-1.15, 1.25, -0.98); coffeeSet.add(esp)
  const cupStack = new T.Mesh(new T.CylinderGeometry(0.06, 0.05, 0.22, 14), new T.MeshStandardMaterial({ color: '#f9f4eb', roughness: 0.5 }))
  cupStack.position.set(-0.72, 1.14, -0.92); coffeeSet.add(cupStack)
  for (const px of [-2.35, 2.35]) {
    const pot = new T.Mesh(new T.CylinderGeometry(0.24, 0.18, 0.44, 12), new T.MeshStandardMaterial({ color: '#b86848', roughness: 0.85 }))
    pot.position.set(px, 0.22, -1.2); coffeeSet.add(pot)
    const bush = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), new T.MeshStandardMaterial({ color: '#58944c', roughness: 0.88 }))
    bush.position.set(px, 0.68, -1.2); coffeeSet.add(bush)
  }
  finish(coffeeSet, { bands: 3 })
  scene.add(coffeeSet)
}

// ---- SET 3: SUNLIT CITY OFFICE (Scene 3 & Flashback A) ----
const officeSet = new T.Group()
{
  const floor = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshStandardMaterial({ color: '#d7cab7', roughness: 0.88 }))
  floor.rotation.x = -PI / 2; officeSet.add(floor)
  const backWall = new T.Mesh(new T.BoxGeometry(14, 4.8, 0.24), new T.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.90 }))
  backWall.position.set(0, 2.4, -3.4); officeSet.add(backWall)
  const winPane = new T.Mesh(new T.PlaneGeometry(5.6, 2.5), new T.MeshBasicMaterial({ color: '#cce8fa' }))
  winPane.position.set(0, 2.45, -3.26); officeSet.add(winPane)
  for (const fx of [-2.8, -0.95, 0.95, 2.8]) {
    const mullion = new T.Mesh(new T.BoxGeometry(0.09, 2.55, 0.10), new T.MeshStandardMaterial({ color: '#8a95a6', roughness: 0.7 }))
    mullion.position.set(fx, 2.45, -3.22); officeSet.add(mullion)
  }
  // 3 office desks with monitors placed off-center so coworkers' faces are NEVER occluded!
  for (const [dx, dz] of [[-1.55, -1.45], [0.0, -1.45], [1.55, -1.45]]) {
    const desk = new T.Mesh(new T.BoxGeometry(1.38, 0.08, 0.76), new T.MeshStandardMaterial({ color: '#c8a682', roughness: 0.8 }))
    desk.position.set(dx, 0.78, dz); officeSet.add(desk)
    for (const lx of [-0.60, 0.60]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.06, 0.78, 0.66), new T.MeshStandardMaterial({ color: '#6b7280', roughness: 0.7 }))
      leg.position.set(dx + lx, 0.39, dz); officeSet.add(leg)
    }
    const mon = new T.Mesh(new T.BoxGeometry(0.46, 0.32, 0.04), new T.MeshStandardMaterial({ color: '#2b3240', roughness: 0.4 }))
    mon.position.set(dx - 0.42, 1.00, dz - 0.16); mon.rotation.y = 0.25; officeSet.add(mon)
    const scr = new T.Mesh(new T.PlaneGeometry(0.40, 0.26), new T.MeshBasicMaterial({ color: '#e6f2fc' }))
    scr.position.set(dx - 0.42, 1.00, dz - 0.135); scr.rotation.y = 0.25; officeSet.add(scr)
  }
  finish(officeSet, { bands: 3 })
  scene.add(officeSet)
}

// ---- SET 4: NIGHT APARTMENT ROOM (Scenes 4, 5, 6-present, 7-room) ----
const roomSet = new T.Group()
let laptopLidPivot = null
let bedSuitcaseOpen = null
{
  const floor = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshStandardMaterial({ color: '#7a5c44', roughness: 0.86 }))
  floor.rotation.x = -PI / 2; roomSet.add(floor)
  const backWall = new T.Mesh(new T.BoxGeometry(8, 4.2, 0.2), new T.MeshStandardMaterial({ color: '#45495c', roughness: 0.92 }))
  backWall.position.set(0, 2.1, -2.0); roomSet.add(backWall)
  const leftWall = new T.Mesh(new T.BoxGeometry(0.2, 4.2, 8), new T.MeshStandardMaterial({ color: '#3b3f52', roughness: 0.92 }))
  leftWall.position.set(-2.6, 2.1, 0.5); roomSet.add(leftWall)

  const winBg = new T.Mesh(new T.PlaneGeometry(1.75, 1.65), new T.MeshBasicMaterial({ map: nightSkyTex }))
  winBg.position.set(0.65, 2.12, -1.88); roomSet.add(winBg)
  const winFrame = new T.Mesh(new T.BoxGeometry(1.86, 0.08, 0.10), new T.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.8 }))
  winFrame.position.set(0.65, 1.28, -1.85); roomSet.add(winFrame)
  const winMullionV = new T.Mesh(new T.BoxGeometry(0.06, 1.70, 0.08), new T.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.8 }))
  winMullionV.position.set(0.65, 2.12, -1.85); roomSet.add(winMullionV)

  const desk = new T.Mesh(new T.BoxGeometry(1.65, 0.08, 0.82), new T.MeshStandardMaterial({ color: '#8f6443', roughness: 0.78 }))
  desk.position.set(-0.35, 0.82, -0.85); roomSet.add(desk)
  for (const lx of [-1.08, 0.38]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.08, 0.82, 0.72), new T.MeshStandardMaterial({ color: '#5c3f2b', roughness: 0.82 }))
    leg.position.set(lx, 0.41, -0.85); roomSet.add(leg)
  }
  const lapBase = new T.Mesh(new T.BoxGeometry(0.42, 0.022, 0.28), new T.MeshStandardMaterial({ color: '#c4cad4', roughness: 0.35 }))
  lapBase.position.set(-0.32, 0.872, -0.78); roomSet.add(lapBase)
  laptopLidPivot = new T.Group()
  laptopLidPivot.position.set(-0.32, 0.882, -0.915)
  const lapLid = new T.Mesh(new T.BoxGeometry(0.42, 0.27, 0.016), new T.MeshStandardMaterial({ color: '#b4bcc8', roughness: 0.35 }))
  lapLid.position.set(0, 0.135, 0)
  const lapScr = new T.Mesh(new T.PlaneGeometry(0.38, 0.23), new T.MeshBasicMaterial({ color: '#cce6ff' }))
  lapScr.position.set(0, 0.135, 0.010)
  laptopLidPivot.add(lapLid, lapScr)
  roomSet.add(laptopLidPivot)

  const lampBase = new T.Mesh(new T.CylinderGeometry(0.08, 0.10, 0.04, 14), new T.MeshStandardMaterial({ color: '#47362b', roughness: 0.6 }))
  lampBase.position.set(-0.92, 0.88, -1.04); roomSet.add(lampBase)
  const lampStem = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.42, 10), new T.MeshStandardMaterial({ color: '#47362b', roughness: 0.6 }))
  lampStem.position.set(-0.92, 1.08, -1.04); roomSet.add(lampStem)
  const lampShade = new T.Mesh(new T.ConeGeometry(0.16, 0.18, 16, 1, true), new T.MeshBasicMaterial({ color: '#ffd98c', side: T.DoubleSide }))
  lampShade.position.set(-0.84, 1.28, -0.96); lampShade.rotation.z = -0.35; roomSet.add(lampShade)

  const papers = new T.Mesh(new T.BoxGeometry(0.24, 0.07, 0.30), new T.MeshStandardMaterial({ color: '#f2eadc', roughness: 0.88 }))
  papers.position.set(0.14, 0.895, -0.84); papers.rotation.y = 0.16; roomSet.add(papers)
  const deskFrame = new T.Mesh(new T.BoxGeometry(0.20, 0.16, 0.02), new T.MeshStandardMaterial({ color: '#784c2e', roughness: 0.7 }))
  deskFrame.position.set(-0.78, 0.94, -0.78); deskFrame.rotation.y = 0.45
  const deskPic = new T.Mesh(new T.PlaneGeometry(0.16, 0.12), new T.MeshBasicMaterial({ map: photoTexObj.tex }))
  deskPic.position.z = 0.012; deskFrame.add(deskPic); roomSet.add(deskFrame)

  const bedFrame = new T.Mesh(new T.BoxGeometry(1.45, 0.42, 2.05), new T.MeshStandardMaterial({ color: '#6b4d37', roughness: 0.86 }))
  bedFrame.position.set(1.38, 0.21, -0.55); roomSet.add(bedFrame)
  const mattress = new T.Mesh(new T.BoxGeometry(1.36, 0.18, 1.96), new T.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.9 }))
  mattress.position.set(1.38, 0.50, -0.55); roomSet.add(mattress)
  const duvet = new T.Mesh(new T.BoxGeometry(1.38, 0.14, 1.38), new T.MeshStandardMaterial({ color: '#58718e', roughness: 0.88 }))
  duvet.position.set(1.38, 0.57, -0.25); roomSet.add(duvet)

  bedSuitcaseOpen = new T.Group()
  bedSuitcaseOpen.position.set(1.22, 0.65, -0.42)
  const scBot = new T.Mesh(new T.BoxGeometry(0.56, 0.14, 0.40), new T.MeshStandardMaterial({ color: '#8a5233', roughness: 0.72 }))
  scBot.position.y = 0.07
  const scTop = new T.Mesh(new T.BoxGeometry(0.56, 0.40, 0.06), new T.MeshStandardMaterial({ color: '#7c482c', roughness: 0.72 }))
  scTop.position.set(0, 0.30, -0.20); scTop.rotation.x = -0.22
  const clothA = new T.Mesh(new T.BoxGeometry(0.22, 0.09, 0.26), new T.MeshStandardMaterial({ color: '#dce4ef', roughness: 0.88 }))
  clothA.position.set(-0.12, 0.14, 0.02)
  const clothB = new T.Mesh(new T.BoxGeometry(0.22, 0.10, 0.26), new T.MeshStandardMaterial({ color: '#4d6580', roughness: 0.88 }))
  clothB.position.set(0.13, 0.145, -0.02)
  bedSuitcaseOpen.add(scBot, scTop, clothA, clothB)
  roomSet.add(bedSuitcaseOpen)

  const chairSeat = new T.Mesh(new T.BoxGeometry(0.50, 0.08, 0.50), new T.MeshStandardMaterial({ color: '#383d4a', roughness: 0.8 }))
  chairSeat.position.set(-0.32, 0.48, -0.10); roomSet.add(chairSeat)

  finish(roomSet, { bands: 3 })
  scene.add(roomSet)
}

// ---- SET 4B: NIGHT BUS JOURNEY (Scene 7 ending beat) ----
const busSet = new T.Group()
const busLights = []
{
  const floor = new T.Mesh(new T.BoxGeometry(4, 0.1, 6), new T.MeshStandardMaterial({ color: '#272b38', roughness: 0.9 }))
  busSet.add(floor)
  const busWall = new T.Mesh(new T.BoxGeometry(0.14, 2.6, 5.5), new T.MeshStandardMaterial({ color: '#30394f', roughness: 0.85 }))
  busWall.position.set(-0.82, 1.3, 0); busSet.add(busWall)
  const busWin = new T.Mesh(new T.PlaneGeometry(3.8, 1.15), new T.MeshBasicMaterial({ map: nightSkyTex }))
  busWin.position.set(-0.74, 1.48, 0); busWin.rotation.y = PI / 2; busSet.add(busWin)
  for (let i = 0; i < 8; i++) {
    const orb = new T.Mesh(new T.SphereGeometry(0.065, 10, 10), new T.MeshBasicMaterial({ color: i % 2 ? '#ffd27d' : '#ff9f58' }))
    orb.position.set(-0.70, 1.12 + (i % 3) * 0.22, -1.8 + i * 0.52)
    orb.userData.ndSkip = true
    busSet.add(orb); busLights.push(orb)
  }
  const seatBack = new T.Mesh(new T.BoxGeometry(0.68, 0.96, 0.16), new T.MeshStandardMaterial({ color: '#365070', roughness: 0.88 }))
  seatBack.position.set(-0.26, 0.92, -0.26); busSet.add(seatBack)
  const seatBase = new T.Mesh(new T.BoxGeometry(0.68, 0.18, 0.58), new T.MeshStandardMaterial({ color: '#365070', roughness: 0.88 }))
  seatBase.position.set(-0.26, 0.45, 0.02); busSet.add(seatBase)
  finish(busSet, { bands: 3 })
  scene.add(busSet)
}

// ---- SET 5: STUDIO GHIBLI SUNLIT VILLAGE MORNING + IBU'S HOUSE (Scene 8 & 9 hug) ----
const villageSet = new T.Group()
const ghibliWorld = createGhibliWorld(villageSet, { mood: 'golden' })
let doorPivot = null
{
  const house = new T.Group()
  house.position.set(0, 0, -2.25)
  const wallMat = new T.MeshStandardMaterial({ color: '#f7ebd5', roughness: 0.90 })
  const timberMat = new T.MeshStandardMaterial({ color: '#6e492c', roughness: 0.86 })
  const roofMat = new T.MeshStandardMaterial({ color: '#b5563b', roughness: 0.82 })
  const leftW = new T.Mesh(new T.BoxGeometry(2.1, 2.75, 2.4), wallMat); leftW.position.set(-1.58, 1.375, -1.2); house.add(leftW)
  const rightW = new T.Mesh(new T.BoxGeometry(2.1, 2.75, 2.4), wallMat); rightW.position.set(1.58, 1.375, -1.2); house.add(rightW)
  const lintel = new T.Mesh(new T.BoxGeometry(1.12, 0.72, 2.4), wallMat); lintel.position.set(0, 2.39, -1.2); house.add(lintel)
  const alcove = new T.Mesh(new T.BoxGeometry(1.25, 2.2, 2.1), new T.MeshBasicMaterial({ color: '#f7d8a6' }))
  alcove.position.set(0, 1.1, -2.15); house.add(alcove)
  const roof = new T.Mesh(new T.ConeGeometry(4.35, 1.65, 4), roofMat)
  roof.position.set(0, 3.55, -1.15); roof.rotation.y = PI / 4; house.add(roof)
  const porchStep = new T.Mesh(new T.BoxGeometry(3.6, 0.14, 1.15), timberMat)
  porchStep.position.set(0, 0.07, 0.45); house.add(porchStep)
  for (const px of [-1.45, 1.45]) {
    const post = new T.Mesh(new T.BoxGeometry(0.12, 2.45, 0.12), timberMat)
    post.position.set(px, 1.30, 0.88); house.add(post)
  }
  const eave = new T.Mesh(new T.BoxGeometry(3.8, 0.12, 1.25), roofMat)
  eave.position.set(0, 2.52, 0.48); eave.rotation.x = 0.22; house.add(eave)
  doorPivot = new T.Group()
  doorPivot.position.set(-0.52, 0.14, -0.02)
  const doorMesh = new T.Mesh(new T.BoxGeometry(1.04, 1.96, 0.08), new T.MeshStandardMaterial({ color: '#8a5936', roughness: 0.82 }))
  doorMesh.position.set(0.52, 0.98, 0)
  const knob = new T.Mesh(new T.SphereGeometry(0.038, 10, 10), new T.MeshStandardMaterial({ color: '#e2bd64', roughness: 0.3 }))
  knob.position.set(0.92, 0.95, 0.06)
  doorPivot.add(doorMesh, knob)
  for(const x of [.27,.77]) for(const y of [.49,1.45]){
    const panel=new T.Mesh(new T.BoxGeometry(.41,.82,.025),new T.MeshStandardMaterial({color:0x6d3e29}))
    panel.position.set(x,y,.045)
    doorPivot.add(panel)
  }
  house.add(doorPivot)
  const winGlow = new T.Mesh(new T.PlaneGeometry(0.85, 0.85), new T.MeshBasicMaterial({ color: '#ffe5a8' }))
  winGlow.position.set(1.38, 1.52, 0.02); house.add(winGlow)
  const flowerBox = new T.Mesh(new T.BoxGeometry(0.95, 0.22, 0.24), timberMat)
  flowerBox.position.set(1.38, 0.96, 0.12); house.add(flowerBox)
  for (let i = -2; i <= 2; i++) {
    const fl = new T.Mesh(new T.SphereGeometry(0.08, 8, 8), new T.MeshStandardMaterial({ color: i % 2 ? '#ff9eb5' : '#ffd86b' }))
    fl.position.set(1.38 + i * 0.18, 1.12, 0.14); house.add(fl)
  }
  house.name='home'
  villageSet.add(house)
  scene.add(villageSet)
}

// ---- SET 6: WARM SUNLIT VILLAGE DINING ROOM (PROPORTIONED FOR 9:16 PORTRAIT!) ----
const diningSet = new T.Group()
let serveBowl = null
{
  const floor = new T.Mesh(new T.PlaneGeometry(10, 10), new T.MeshStandardMaterial({ color: '#b58458', roughness: 0.86 }))
  floor.rotation.x = -PI / 2; diningSet.add(floor)
  const backWall = new T.Mesh(new T.BoxGeometry(9, 4.4, 0.22), new T.MeshStandardMaterial({ color: '#f5e4c8', roughness: 0.90 }))
  backWall.position.set(0, 2.2, -2.25); diningSet.add(backWall)
  for (const bx of [-1.8, 0, 1.8]) {
    const beam = new T.Mesh(new T.BoxGeometry(0.14, 4.4, 0.24), new T.MeshStandardMaterial({ color: '#70492c', roughness: 0.85 }))
    beam.position.set(bx, 2.2, -2.18); diningSet.add(beam)
  }
  // Sunlit open garden window showing Ghibli sky & clouds!
  const gardenWin = new T.Mesh(new T.PlaneGeometry(1.35, 1.25), new T.MeshBasicMaterial({ map: daySkyTex }))
  gardenWin.position.set(-0.85, 2.15, -2.12); diningSet.add(gardenWin)
  const winSill = new T.Mesh(new T.BoxGeometry(1.46, 0.08, 0.16), new T.MeshStandardMaterial({ color: '#70492c', roughness: 0.8 }))
  winSill.position.set(-0.85, 1.50, -2.08); diningSet.add(winSill)

  // Language-neutral wall calendar (pure numeric grid blocks, zero text!)
  const calTex = makeCanvasTex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#fffcf4'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c85b48'; ctx.fillRect(0, 0, w, 68)
    ctx.fillStyle = '#ffffff'; ctx.font = '700 40px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'; ctx.fillText('10', w * 0.5, 48)
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        ctx.fillStyle = c === 0 ? '#d86552' : '#4a433d'
        ctx.fillRect(18 + c * 32, 92 + r * 40, 20, 22)
      }
    }
    ctx.strokeStyle = '#d84e42'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.arc(18 + 3 * 32 + 10, 92 + 2 * 40 + 11, 18, 0, PI * 2); ctx.stroke()
  }).tex
  const calMesh = new T.Mesh(new T.BoxGeometry(0.38, 0.48, 0.02), [
    new T.MeshBasicMaterial({ color: '#e8dec8' }), new T.MeshBasicMaterial({ color: '#e8dec8' }),
    new T.MeshBasicMaterial({ color: '#e8dec8' }), new T.MeshBasicMaterial({ color: '#e8dec8' }),
    new T.MeshBasicMaterial({ map: calTex }), new T.MeshBasicMaterial({ color: '#e8dec8' }),
  ])
  calMesh.position.set(0.32, 2.08, -2.11); diningSet.add(calMesh)

  // Wooden village front door frame on right background (suitcase rests right beside it!)
  const doorBg = new T.Mesh(new T.BoxGeometry(0.88, 2.05, 0.08), new T.MeshStandardMaterial({ color: '#8a5936', roughness: 0.84 }))
  doorBg.position.set(1.12, 1.03, -2.12); diningSet.add(doorBg)

  // Cozy intimate wooden dining table (1.02m wide so Ibu & Raka sit warmly together inside 9:16!)
  const tableTop = new T.Mesh(new T.BoxGeometry(1.04, 0.06, 0.84), new T.MeshStandardMaterial({ color: '#9c683e', roughness: 0.78 }))
  tableTop.position.set(0, 0.70, -0.35); diningSet.add(tableTop)
  for (const [lx, lz] of [[-0.45, -0.70], [0.45, -0.70], [-0.45, 0.00], [0.45, 0.00]]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.07, 0.70, 0.07), new T.MeshStandardMaterial({ color: '#784c2c', roughness: 0.84 }))
    leg.position.set(lx, 0.35, lz); diningSet.add(leg)
  }
  for (const cx of [-0.68, 0.68]) {
    const chSeat = new T.Mesh(new T.BoxGeometry(0.42, 0.05, 0.42), new T.MeshStandardMaterial({ color: '#865432', roughness: 0.82 }))
    chSeat.position.set(cx, 0.34, -0.35); diningSet.add(chSeat)
    for (const [clx, clz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
      const cleg = new T.Mesh(new T.BoxGeometry(0.04, 0.34, 0.04), new T.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 }))
      cleg.position.set(cx + clx, 0.17, -0.35 + clz); diningSet.add(cleg)
    }
    const chBack = new T.Mesh(new T.BoxGeometry(0.05, 0.56, 0.42), new T.MeshStandardMaterial({ color: '#865432', roughness: 0.82 }))
    chBack.position.set(cx + (cx < 0 ? -0.20 : 0.20), 0.62, -0.35); diningSet.add(chBack)
  }
  // Simple delicious home-cooked dishes & teapot on table!
  const bowlMat = new T.MeshStandardMaterial({ color: '#f7f2e6', roughness: 0.45 })
  const mainDish = new T.Mesh(new T.CylinderGeometry(0.15, 0.12, 0.06, 18), new T.MeshStandardMaterial({ color: '#5c7c8a', roughness: 0.45 }))
  mainDish.position.set(0, 0.76, -0.38); diningSet.add(mainDish)
  const stew = new T.Mesh(new T.CylinderGeometry(0.125, 0.125, 0.025, 16), new T.MeshStandardMaterial({ color: '#d48238', roughness: 0.6 }))
  stew.position.set(0, 0.79, -0.38); diningSet.add(stew)
  for (const bx of [-0.30, 0.30]) {
    const bowl = new T.Mesh(new T.CylinderGeometry(0.095, 0.062, 0.072, 16), bowlMat)
    bowl.position.set(bx, 0.766, -0.32); diningSet.add(bowl)
    const rice = new T.Mesh(new T.SphereGeometry(0.082, 14, 10, 0, PI * 2, 0, PI * 0.5), new T.MeshStandardMaterial({ color: '#fffdf7', roughness: 0.85 }))
    rice.position.set(bx, 0.796, -0.32); rice.scale.set(1, 0.52, 1); diningSet.add(rice)
  }
  serveBowl = new T.Mesh(new T.SphereGeometry(0.042, 10, 10), new T.MeshStandardMaterial({ color: '#d48238', roughness: 0.6 }))
  serveBowl.position.set(0.30, 0.84, -0.32); diningSet.add(serveBowl)
  const teapot = new T.Mesh(new T.SphereGeometry(0.082, 14, 12), new T.MeshStandardMaterial({ color: '#768f68', roughness: 0.48 }))
  teapot.position.set(-0.14, 0.80, -0.58); diningSet.add(teapot)

  finish(diningSet, { bands: 3 })
  scene.add(diningSet)
}

// ---------------------------------------------------------------------------
// 5. FLOATING NUMBER BADGES FOR ALL CHARACTERS
// ---------------------------------------------------------------------------
const badges = {
  a: makeNumberBadge('42', { warm: false, scale: 0.42 }),
  b: makeNumberBadge('318', { warm: false, scale: 0.42 }),
  c: makeNumberBadge('1.240', { warm: false, scale: 0.44 }),
  boss: makeNumberBadge('2.847', { warm: false, scale: 0.50 }),
  ibu: makeNumberBadge('7', { warm: true, scale: 0.50 }),
}
for (const b of Object.values(badges)) scene.add(b.sprite)

decorate(streetSet,coffeeSet,officeSet,roomSet,villageSet.getObjectByName('home'),diningSet,busSet)
distinguish(boss.actor,friendC.actor,friendB.actor,ibu.actor)
function placeBadgeAbove(badge, actorRoot, headBone, yOff = 0.48, sec = 0, phase = 0) {
  actorRoot.updateMatrixWorld(true)
  const p = new T.Vector3(0, max(yOff,.704), 0)
  headBone.localToWorld(p)
  p.x=headBone.getWorldPosition(new T.Vector3()).x
  p.y += sin(sec * 2.2 + phase) * 0.020
  badge.sprite.position.copy(p)
}

function applyMood(moodName, { sepia = 0, lamp = 0, fogHex = null, fogDensity = 0.0 } = {}) {
  const p = animePalettes[moodName] || animePalettes.golden
  const baseLook = animeLook[moodName] || animeLook.golden
  key.color.set(p.keyColor); key.intensity = p.keyIntensity
  fill.color.set(p.fillSky); fill.groundColor.set(p.fillGround); fill.intensity = p.fillIntensity
  rim.color.set(p.rimColor); rim.intensity = p.rimIntensity
  bounce.color.set(p.bounceColor); bounce.intensity = p.bounceIntensity
  lampLight.intensity = lamp
  scene.fog = fogHex ? new T.FogExp2(fogHex, fogDensity) : null
  if (sepia > 0.01) {
    return {
      ...baseLook,
      sat: lerp(baseLook.sat, 0.64, sepia),
      gain: '#ffe8c6',
      halation: lerp(baseLook.halation, 0.44, sepia),
      vig: lerp(baseLook.vig, 0.30, sepia),
    }
  }
  return baseLook
}

function hideAll() {
  for (const s of [streetSet, coffeeSet, officeSet, roomSet, busSet, villageSet, diningSet, morningSkyDome, nightSkyDome]) {
    s.visible = false
  }
  for (const c of [raka, ibu, boss, friendA, friendB, friendC]) {
    c.actor.root.visible = false
    c.actor.root.position.set(0, 0, 0)
    c.actor.root.rotation.set(0, 0, 0)
  }
  for (const b of Object.values(badges)) b.setOpacity(0)
  baristaGear.visible = false
  baristaCap.visible = false
  coffeeCup.visible = false
  bossDocs.visible = false
  worldSuitcase.visible = false
  familyPhotoCard.visible = false
  phoneProp.visible = false
  if (bedSuitcaseOpen) bedSuitcaseOpen.visible = false
  if (serveBowl) serveBowl.visible = false
}

function blinkAt(f, marks) {
  for (const m of marks) {
    const d = abs(f - m)
    if (d < 4.5) return clamp(1 - d / 4.5)
  }
  return 0
}

function findScene(f) {
  for (let i = 0; i < SCENES.length; i++) {
    const sc = SCENES[i]
    if (f >= sc.start && (f < sc.end || i === SCENES.length - 1)) {
      const span = max(1, sc.end - sc.start)
      return { sc, u: clamp((f - sc.start) / span, 0, 1) }
    }
  }
  return { sc: SCENES[SCENES.length - 1], u: 1 }
}

// ---------------------------------------------------------------------------
// 6. MASTER FRAME CHOREOGRAPHY (ALL 10 SCENES — BILINGUAL SYNCED!)
// ---------------------------------------------------------------------------
let currentLook = animeLook.golden
let lastPoseIssues = []

// Solve the shoulder and elbow against the actual rig lengths.
function reach(actor,side,target,pole){
  const upper=actor.bones['arm'+side],lower=actor.bones['elbow'+side],hand=actor.bones['hand'+side]
  const origin=upper.getWorldPosition(new T.Vector3())
  const axis=target.clone().sub(origin)
  const a=lower.position.length(),b=hand.position.length()
  const d=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  const along=(a*a-b*b+d*d)/(2*d)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const joint=origin.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(max(0,a*a-along*along)))
  function point(bone,end,direction){
    const inverse=bone.parent.getWorldQuaternion(new T.Quaternion()).invert()
    bone.quaternion.setFromUnitVectors(end.position.clone().normalize(),direction.normalize().applyQuaternion(inverse))
  }
  point(upper,lower,joint.clone().sub(origin))
  point(lower,hand,origin.addScaledVector(axis,d).sub(joint))
  if(!Number.isFinite(hand.getWorldPosition(new T.Vector3()).x))lastPoseIssues.push('invalid arm pose')
}
const stand=new T.Mesh(new T.CylinderGeometry(.016,.021,1,12),new T.MeshStandardMaterial({color:0x453440}))
scene.add(stand)
function stageFrame(f) {
  const sec = f / FPS
  const { sc, u } = findScene(f)
  const id = sc.id
  hideAll()
  fadeMat.color.set('#000000')
  fadeMat.opacity = 0
  lastPoseIssues = []

  const intoScene = f - sc.start
  const outOfScene = sc.end - f
  if (id === 1 && intoScene < 10) fadeMat.opacity = 1 - intoScene / 10

  // =========================================================================
  // SCENE 1: MORNING CITY STREET — FLOATING NUMBERS ABOVE PEDESTRIANS
  // =========================================================================
  if (id === 1) {
    streetSet.visible = true
    morningSkyDome.visible = true
    currentLook = applyMood('day', { fogHex: '#e4f1fb', fogDensity: 0.011 })

    // Raka stands bewildered on lower-left foreground sidewalk, arms relaxed, looking up & across at numbers!
    raka.actor.root.visible = true
    raka.actor.root.position.set(-0.39, 0, .71)
    raka.actor.root.rotation.y = 0.28
    const scanYaw = sin(u * PI * 2.2 - 0.5) * 0.40
    raka.drive({
      yaw: scanYaw,
      pitch: -0.12 + sin(u * PI * 3) * 0.05,
      tilt: 0.02,
      blink: blinkAt(f, [sc.start + 45, sc.start + 112]),
      smile: 0.04,
      arms: {
        L: { raise: -0.36, bend: 0.16 },
        R: { raise: -0.36, bend: 0.18 },
      },
    })

    // Three pedestrians walking smoothly past — cleanly separated across left/mid/right so 42, 318, 1.240 never collide!
    friendA.actor.root.visible = true
    friendA.actor.root.position.set(-.32, 0, -1.15)
    friendA.actor.root.rotation.y = PI / 2
    friendA.drive(naturalWalkPose({ f, startFrame: sc.start - 10, endFrame: sc.end + 20, zStart: 0, steps: 6, stepLen: 0.24, smile: 0.35 }))
    badges.a.setText('42', false); badges.a.setOpacity(1); badges.a.setScale(0.40)
    placeBadgeAbove(badges.a, friendA.actor.root, friendA.actor.bones.head, 0.76, sec, 0)

    friendB.actor.root.visible = true
    friendB.actor.root.position.set(1.16, 0, -2.35)
    friendB.actor.root.rotation.y = -PI / 2
    friendB.drive(naturalWalkPose({ f: f + 14, startFrame: sc.start - 10, endFrame: sc.end + 20, zStart: 0, steps: 6, stepLen: 0.22, smile: 0.45 }))
    badges.b.setText('318', false); badges.b.setOpacity(1); badges.b.setScale(0.44)
    placeBadgeAbove(badges.b, friendB.actor.root, friendB.actor.bones.head, 1.10, sec, 1.8)

    friendC.actor.root.visible = true
    friendC.actor.root.position.set(-1.31, 0, -3.45)
    friendC.actor.root.rotation.y = PI / 2
    friendC.drive(naturalWalkPose({ f: f + 28, startFrame: sc.start - 10, endFrame: sc.end + 20, zStart: 0, steps: 6, stepLen: 0.24, smile: 0.25 }))
    badges.c.setText('1.240', false); badges.c.setOpacity(1); badges.c.setScale(0.48)
    placeBadgeAbove(badges.c, friendC.actor.root, friendC.actor.bones.head, 1.48, sec, 3.4)

    camera.fov = 42; camera.updateProjectionMatrix()
    camera.position.set(lerp(0.10, 0.24, u), lerp(2.25, 2.04, u), lerp(5.65, 5.25, u))
    camera.lookAt(0.0, 1.38, -0.85)
  }

  // =========================================================================
  // SCENE 2: COFFEE SHOP — BARISTA 184 -> NEXT MORNING 183!
  // =========================================================================
  else if (id === 2) {
    coffeeSet.visible = true
    morningSkyDome.visible = true
    const afterTick = f >= CUES.coffee_tick
    const tickPulse = clamp(1 - abs(f - CUES.coffee_tick) / 14)
    currentLook = applyMood(afterTick ? 'golden' : 'day', { fogHex: afterTick ? '#f8dec2' : '#e6f2fc', fogDensity: 0.01 })
    if (abs(f - (CUES.coffee_tick - 14)) < 7) {
      fadeMat.color.set('#fff5de')
      fadeMat.opacity = (1 - abs(f - (CUES.coffee_tick - 14)) / 7) * 0.65
    }

    // Barista behind solid wooden cafe counter
    friendA.actor.root.visible = true
    baristaGear.visible = true
    baristaCap.visible = true
    friendA.actor.root.position.set(-0.28, 0, -1.55)
    friendA.actor.root.rotation.y = 0.22
    friendA.drive({
      yaw: -0.14 + sin(sec * 1.1) * 0.06,
      smile: 0.72,
      blink: blinkAt(f, [sc.start + 60, sc.start + 170, sc.start + 250]),
      arms: {
        L: { raise: -0.32, bend: 0.45 },
        R: { raise: -0.32, swing: 0.42, bend: 0.58 },
      },
    })

    // Raka stops in front of cafe counter holding warm ceramic coffee cup
    raka.actor.root.visible = true
    coffeeCup.visible = true
    const walkIn = smooth(u, 0.0, 0.22)
    raka.actor.root.position.set(.38, 0, .08)
    raka.actor.root.rotation.y = -2.50
    if (u < 0.22) {
      const approach=naturalWalkPose({f,startFrame:sc.start,endFrame:sc.start+Math.round((sc.end-sc.start)*.22),zStart:0,steps:3,stepLen:.22,smile:.12})
      raka.actor.root.position.addScaledVector(new T.Vector3(sin(-2.5),0,cos(-2.5)),-.22)
      raka.drive(approach)
    } else {
      const lookCup = afterTick ? smooth(f, CUES.coffee_tick + 24, CUES.coffee_tick + 64) : 0
      raka.drive({
        yaw: lerp(0.18, -0.08, lookCup),
        pitch: lerp(-.11, .22, lookCup),
        blink: blinkAt(f, [sc.start + 120, CUES.coffee_tick + 18]),
        smile: lerp(0.08, 0.26, lookCup),
        arms: {
          L: { raise: -0.34, bend: 0.18 },
          R: { raise: -0.28, swing: 0.62, bend: 1.08, fold: -0.20 },
        },
      })
    }

    badges.a.setText(afterTick ? '183' : '184', afterTick && tickPulse > 0.1, tickPulse)
    badges.a.setOpacity(1)
    badges.a.setScale(0.48 * (1 + tickPulse * 0.22))
    placeBadgeAbove(badges.a, friendA.actor.root, friendA.actor.bones.head, 0.82, sec, 0.4)

    camera.fov = 36; camera.updateProjectionMatrix()
    camera.position.set(lerp(0.62, 0.34, u), 1.48, lerp(3.88, 3.43, u))
    camera.lookAt(-0.01, 1.41, -0.82)
  }

  // =========================================================================
  // SCENE 3: CITY OFFICE — FRIENDS (426, 583, 712) & BOSS (2.847) -> LAUGH!
  // =========================================================================
  else if (id === 3) {
    officeSet.visible = true
    morningSkyDome.visible = true
    currentLook = applyMood('day')

    const bossIn = smooth(f, CUES.boss_enter - 18, CUES.boss_enter + 26)
    const laughBeat = smooth(f, CUES.boss_enter + 34, CUES.boss_enter + 58)

    friendA.actor.root.visible = true
    friendA.actor.root.position.set(-.99, 0, -2.18)
    friendA.actor.root.rotation.y = 0.22
    friendA.drive({ drop: 0.014, smile: 0.55, yaw: 0.18, arms: { L: { swing: 0.45, bend: 0.8 }, R: { swing: 0.45, bend: 0.8 } } })
    badges.a.setText('426', false); badges.a.setOpacity(1 - bossIn); badges.a.setScale(0.40)
    placeBadgeAbove(badges.a, friendA.actor.root, friendA.actor.bones.head, 0.52, sec, 0.2)

    friendB.actor.root.visible = true
    friendB.actor.root.position.set(0, 0, -2.18)
    friendB.actor.root.rotation.y = -0.10
    friendB.drive({ drop: 0.014, smile: 0.65, yaw: -0.12, arms: { L: { swing: 0.42, bend: 0.85 }, R: { swing: 0.55, bend: 0.9, raise: 0.20 } } })
    badges.b.setText('583', false); badges.b.setOpacity(1 - bossIn); badges.b.setScale(0.40)
    placeBadgeAbove(badges.b, friendB.actor.root, friendB.actor.bones.head, 0.52, sec, 1.5)

    friendC.actor.root.visible = true
    friendC.actor.root.position.set(1.0, 0, -2.18)
    friendC.actor.root.rotation.y = -0.32
    friendC.drive({ drop: 0.014, smile: 0.48, arms: { L: { swing: 0.45, bend: 0.8 }, R: { swing: 0.45, bend: 0.8 } } })
    badges.c.setText('712', false); badges.c.setOpacity(1 - bossIn); badges.c.setScale(0.40)
    placeBadgeAbove(badges.c, friendC.actor.root, friendC.actor.bones.head, 0.52, sec, 2.8)

    // Raka on left, Boss enters on right with 2.847 cleanly inside the portrait frame!
    raka.actor.root.visible = true
    raka.actor.root.position.set(lerp(-.42,-.39,bossIn), 0, 0.16)
    raka.actor.root.rotation.y = lerp(0.50, 0.96, bossIn)
    const chuckleBob = laughBeat * sin(sec * 13) * 0.035
    raka.drive({
      yaw: lerp(0.18, 0.24, bossIn),
      pitch: lerp(-.055, -.10, bossIn) - laughBeat * 0.14 + chuckleBob,
      tilt: laughBeat * 0.06,
      smile: lerp(0.42, 0.96, laughBeat),
      blink: max(blinkAt(f, [sc.start + 55]), laughBeat * 0.45),
      arms: {
        L: { raise: -0.34, bend: 0.22 },
        R: { raise: -0.30, swing: lerp(0.48, 0.22, bossIn), bend: 0.48 },
      },
    })

    boss.actor.root.visible = bossIn > 0.02
    bossDocs.visible = false
    boss.actor.root.position.set(lerp(1.52, 0.42, bossIn), 0, lerp(-0.15, 0.08, bossIn))
    boss.actor.root.rotation.y = -1.12
    if (bossIn < 1) {
      boss.drive(naturalWalkPose({ f, startFrame: CUES.boss_enter - 18, endFrame: CUES.boss_enter + 26, zStart: -.22*bossIn, steps: 3, stepLen: 0.22, smile: 0 }))
    } else {
      boss.drive({
        yaw: -0.05, pitch: -0.04, smile: 0.0, blink: blinkAt(f, [CUES.boss_enter + 70]),
        arms: {
          L: { raise: -0.22, swing: 0.62, bend: 1.02, fold: 0.28 },
          R: { raise: -0.22, swing: 0.62, bend: 1.02, fold: 0.28 },
        },
      })
    }
    badges.boss.setText('2.847', false)
    badges.boss.setOpacity(bossIn)
    badges.boss.setScale(0.48)
    placeBadgeAbove(badges.boss, boss.actor.root, boss.actor.bones.head, 0.81, sec, 0.9)

    camera.fov = 40; camera.updateProjectionMatrix()
    camera.position.set(lerp(-0.10, 0.00, bossIn), lerp(2.7, 1.51, bossIn), lerp(5.24, 4.15, bossIn))
    camera.lookAt(0.0, lerp(1.19, 1.32, bossIn), lerp(-0.80, -0.15, bossIn))
  }

  // =========================================================================
  // SCENE 4: NIGHT ROOM — IBU'S VIDEO CALL (NUMBER HIDDEN YET!)
  // =========================================================================
  else if (id === 4) {
    roomSet.visible = true
    nightSkyDome.visible = true
    laptopLidPivot.rotation.x = 0.22
    currentLook = applyMood('night', { lamp: 3.6 })

    const pickedUp = smooth(f, CUES.phone_ring + 14, CUES.phone_ring + 44)
    const raiseHandBusy = smooth(u, 0.62, 0.92)

    raka.actor.root.visible = true
    raka.actor.root.position.set(-0.34, 0, -0.10)
    raka.actor.root.rotation.y = PI - 0.16
    const glanceLaptop = smooth(u, 0.50, 0.68) - smooth(u, 0.72, 0.88)
    raka.drive({
      drop: 0.22,
      tilt: 0.08 + raiseHandBusy * 0.04,
      yaw: lerp(0.0, -0.35, glanceLaptop),
      pitch: lerp(-0.12, -0.20, pickedUp),
      smile: lerp(0.32, 0.18, raiseHandBusy),
      blink: blinkAt(f, [sc.start + 52, sc.start + 150, sc.start + 220]),
      arms: {
        R: { raise: -0.22, swing: lerp(0.45, 0.78, pickedUp), bend: lerp(0.7, 1.08, pickedUp), fold: 0.25 },
        L: { raise: lerp(-0.26, 0.08, raiseHandBusy), swing: lerp(0.35, 0.62, raiseHandBusy), bend: lerp(0.6, 0.95, raiseHandBusy) },
      },
    })

    phoneProp.visible = true
    const vib = pickedUp < 0.1 ? sin(f * 1.9) * 0.008 : 0
    phoneProp.position.set(lerp(0.12, 0.02, pickedUp) + vib, lerp(0.87, 1.18, pickedUp), lerp(-0.66, -0.44, pickedUp))
    phoneProp.rotation.set(lerp(-PI / 2, -0.16, pickedUp), lerp(0.15, 0.48, pickedUp), 0)
    phoneProp.scale.setScalar(lerp(1.0, 2.30, pickedUp))
    drawPhoneScreen(pickedUp < 0.25 ? 'ringing' : 'call_cropped', u)

    camera.fov = 35; camera.updateProjectionMatrix()
    camera.position.set(lerp(0.88, 0.54, pickedUp), lerp(1.52, 1.38, pickedUp), lerp(1.16, 1.01, pickedUp))
    camera.lookAt(lerp(-0.09, -0.07, pickedUp), lerp(1.18, 1.24, pickedUp), lerp(-0.48, -0.38, pickedUp))
  }

  // =========================================================================
  // SCENE 5: THE REVEAL — GLOWING "7" ABOVE IBU'S HEAD! (ZERO CROPPING!)
  // =========================================================================
  else if (id === 5) {
    roomSet.visible = true
    nightSkyDome.visible = true
    laptopLidPivot.rotation.x = 0.22
    currentLook = applyMood('night', { lamp: 3.3 })

    const revealProg = smooth(f, CUES.reveal_7 - 12, CUES.reveal_7 + 14)
    const shockHold = smooth(f, CUES.reveal_7 - 4, CUES.reveal_7 + 20)

    // Angle Raka so we see his stunned 3/4 profile on left AND the ENTIRE phone screen with "7" on right!
    raka.actor.root.visible = true
    raka.actor.root.position.set(-0.42, 0, -0.12)
    raka.actor.root.rotation.y = PI - 0.52
    raka.drive({
      drop: 0.22,
      tilt: lerp(0.08, 0.16, shockHold),
      pitch: lerp(-0.14, -0.02, shockHold),
      yaw: 0.18,
      smile: lerp(0.24, 0.0, shockHold),
      blink: 0,
      arms: {
        R: { raise: -0.22, swing: lerp(0.76, 0.88, shockHold), bend: lerp(1.05, 1.20, shockHold), fold: 0.26 },
        L: { raise: 0.10, swing: 0.62, bend: 0.94 },
      },
    })

    // Full phone screen centered-right cleanly in frame — entire glowing "7" and Ibu's smile visible!
    phoneProp.visible = true
    phoneProp.position.set(lerp(0.04, 0.06, revealProg), lerp(1.24, 1.26, revealProg), -0.44)
    phoneProp.rotation.set(-0.06, 0.38, 0)
    phoneProp.scale.setScalar(lerp(2.45, 2.65, revealProg))
    drawPhoneScreen('call_reveal_7', revealProg)

    camera.fov = 35; camera.updateProjectionMatrix()
    camera.position.set(lerp(0.58, 0.44, revealProg), lerp(1.36, 1.32, revealProg), lerp(1.05, .93, revealProg))
    camera.lookAt(0.02, 1.26, -0.41)
    if(f>CUES.reveal_7+36){
      const reaction=smooth(f,CUES.reveal_7+36,sc.end)
      raka.actor.root.rotation.y=.26
      raka.actor.root.position.set(-.32,0,-.12)
      raka.drive({drop:.22,pitch:.055+.12*reaction,yaw:-.06,smile:0,blink:blinkAt(f,[CUES.reveal_7+49])})
      for(const [face,index] of raka.actor.morphs.get('Smile'))face.morphTargetInfluences[index]=-1.25*reaction
      camera.position.set(.11,1.29,1.69-.125*reaction)
      camera.lookAt(-.32,1.22,-.12)
    }
  }

  // =========================================================================
  // SCENE 6: 3 WARM-SEPIA FLASHBACKS -> PRESENT NIGHT GUILT (FACE VISIBLE!)
  // =========================================================================
  else if (id === 6) {
    if (u < 0.28) {
      // Flashback A: Ignoring ringing phone at office desk while working
      officeSet.visible = true; morningSkyDome.visible = true
      currentLook = applyMood('dusk', { sepia: 0.82 })
      raka.actor.root.visible = true
      raka.actor.root.position.set(0.0, 0, -1.05)
      raka.actor.root.rotation.y = PI + 0.25
      raka.drive({
        drop: 0.22, tilt: 0.14, yaw: lerp(0.45, -0.12, smooth(u, 0.06, 0.22)), pitch: -0.18, smile: 0.0,
        arms: { L: { swing: 0.52, bend: 0.88 }, R: { swing: 0.52, bend: 0.88 } },
      })
      phoneProp.visible = true
      phoneProp.position.set(0.42 + sin(f * 2.1) * 0.006, 0.84, -1.28)
      phoneProp.rotation.set(-PI / 2, 0.2, 0); phoneProp.scale.setScalar(1.35)
      drawPhoneScreen('ringing', u * 3)
      camera.fov = 36; camera.updateProjectionMatrix()
      camera.position.set(1.22, 1.85, 0.52)
      camera.lookAt(0.21, 1.02, -1.22)
    } else if (u < 0.58) {
      // Flashback B: Ibu sitting alone at village dining table gazing at EMPTY CHAIR across!
      diningSet.visible = true; morningSkyDome.visible = true
      currentLook = applyMood('golden', { sepia: 0.84 })
      ibu.actor.root.visible = true
      ibu.actor.root.position.set(-0.62, 0.055, -0.35)
      ibu.actor.root.rotation.y = PI / 2
      ibu.drive({
        drop: 0.205, tilt: 0.08, pitch: -0.10, yaw: 0.06, smile: 0.08,
        blink: blinkAt(f, [sc.start + 95]),
        arms: { L: { raise: -0.18, swing: .94, bend: 0.82 }, R: { raise: -0.18, swing: .94, bend: 0.82 } },
      })
      camera.fov = 42; camera.updateProjectionMatrix()
      const fbU = (u - 0.28) / 0.30
      camera.position.set(lerp(0.06, 0.18, fbU), 1.46, lerp(4.18, 4.32, fbU))
      camera.lookAt(0.02, 1.02, -0.35) // frames Ibu on left, steaming bowls, AND empty chair on right!
    } else if (u < 0.80) {
      // Flashback C: Hesitating on travel booking app & closing it
      roomSet.visible = true; nightSkyDome.visible = true
      laptopLidPivot.rotation.x = 0.22
      currentLook = applyMood('night', { sepia: 0.72, lamp: 2.8 })
      phoneProp.visible = true
      phoneProp.position.set(-0.18, 1.12, -0.58)
      phoneProp.rotation.set(-0.12, 0.22, 0); phoneProp.scale.setScalar(2.85)
      drawPhoneScreen('ticket_hesitate', (u - 0.58) / 0.22)
      camera.fov = 33; camera.updateProjectionMatrix()
      camera.position.set(.06+.07*ease((u-.58)/.22),1.22,.64+.1*ease((u-.58)/.22))
      camera.lookAt(-0.18, 1.12, -0.58)
    } else {
      // Present night room: front-3/4 shot showing Raka's remorseful downcast face & slumped shoulders!
      roomSet.visible = true; nightSkyDome.visible = true
      laptopLidPivot.rotation.x = 0.22
      currentLook = applyMood('night', { lamp: 3.0 })
      const pU = (u - 0.80) / 0.20
      raka.actor.root.visible = true
      raka.actor.root.position.set(-0.32, 0, -0.15)
      raka.actor.root.rotation.y = 0.42 // turned gently toward camera in quiet reflection!
      raka.drive({
        drop: 0.22, tilt: lerp(0.08, 0.16, pU), pitch: .18, yaw: -0.10, smile: 0.0,
        blink: smooth(pU, 0.35, 0.85) * 0.65,
        arms: { L: { raise: -0.30, swing: 0.48, bend: 0.82 }, R: { raise: -0.30, swing: 0.48, bend: 0.82 } },
      })
      phoneProp.visible = true
      phoneProp.position.set(-0.14, 0.88, -0.62)
      phoneProp.rotation.set(-PI / 2, 0.22, 0); phoneProp.scale.setScalar(1.30)
      drawPhoneScreen('off', 0)
      camera.fov = 36; camera.updateProjectionMatrix()
      camera.position.set(0.32, 1.37, 1.48)
      camera.lookAt(-0.28, 1.16, -0.18)
    }
  }

  // =========================================================================
  // SCENE 7: DECISION — CLOSE LAPTOP, ONE-WAY TICKET, PACK SUITCASE, NIGHT BUS
  // =========================================================================
  else if (id === 7) {
    if (u < 0.26) {
      const sU = u / 0.26
      roomSet.visible = true; nightSkyDome.visible = true
      currentLook = applyMood('night', { lamp: 3.4 })
      laptopLidPivot.rotation.x = lerp(0.22, PI / 2 - 0.04, ease(sU))
      raka.actor.root.visible = true
      raka.actor.root.position.set(-0.32, 0, -0.12)
      raka.actor.root.rotation.y = PI - 0.15
      raka.drive({
        drop: 0.26, tilt: 0.14, pitch: -0.18, smile: 0.05,
        arms: {
          L: { raise: -0.24, swing: 0.4, bend: 0.6 },
          R: { raise: -0.20, swing: lerp(0.85, 0.65, sU), bend: lerp(0.42, 0.72, sU) },
        },
      })
      camera.fov = 35; camera.updateProjectionMatrix()
      camera.position.set(0.68, 1.44, 0.82)
      camera.lookAt(-0.32, 1.06, -0.66)
    } else if (u < 0.50) {
      const sU = (u - 0.26) / 0.24
      roomSet.visible = true; nightSkyDome.visible = true
      laptopLidPivot.rotation.x = PI / 2 - 0.04
      currentLook = applyMood('night', { lamp: 3.2 })
      phoneProp.visible = true
      phoneProp.position.set(-0.12, 1.14, -0.45)
      phoneProp.rotation.set(-0.08, 0.16, 0); phoneProp.scale.setScalar(2.90)
      drawPhoneScreen('ticket_oneway', sU)
      camera.fov = 32; camera.updateProjectionMatrix()
      camera.position.set(.085-.055*ease(sU),1.18,.82-.116*ease(sU))
      camera.lookAt(-0.12, 1.14, -0.45)
    } else if (u < 0.72) {
      const sU = (u - 0.50) / 0.22
      roomSet.visible = true; nightSkyDome.visible = true
      bedSuitcaseOpen.visible = true
      laptopLidPivot.rotation.x = PI / 2 - 0.04
      currentLook = applyMood('night', { lamp: 3.5 })
      raka.actor.root.visible = true
      raka.actor.root.position.set(0.45, 0, -0.42)
      raka.actor.root.rotation.y = PI / 2
      raka.drive({
        tilt: 0.12, pitch: 0.24, smile: 0.14,
        arms: {
          L: { raise: -0.18, swing: 0.78 + sin(sU * PI) * 0.20, bend: 0.72 },
          R: { raise: -0.18, swing: 0.75 + sin(sU * PI) * 0.24, bend: 0.76 },
        },
      })
      camera.fov = 38; camera.updateProjectionMatrix()
      camera.position.set(0.79, 1.74, 2.66)
      camera.lookAt(0.92, 0.92, -0.42)
    } else {
      // Beat D: Night bus journey — holding family photo cleanly BELOW his smile!
      const sU = (u - 0.72) / 0.28
      busSet.visible = true; nightSkyDome.visible = true
      currentLook = applyMood('night', { lamp: 2.0 })
      for (let i = 0; i < busLights.length; i++) {
        busLights[i].position.z = ((-1.8+i*.52 + sU * 4.5 + 2.0) % 4.0) - 2.0
      }
      raka.actor.root.visible = true
      raka.actor.root.position.set(-0.26, 0, 0.02)
      raka.actor.root.rotation.y = 0.22
      raka.drive({
        drop: 0.22, tilt: 0.06, yaw: -0.06, pitch: 0.22, smile: 0.62,
        blink: blinkAt(f, [sc.start + Math.round((sc.end - sc.start) * 0.88)]),
        arms: {
          L: { raise: -0.32, swing: 1.00, bend: 1.08, fold: -0.1 },
          R: { raise: -0.32, swing: 1.00, bend: 1.08, fold: -0.1 },
        },
      })
      // Photo held clearly at chest height — zero occlusion of Raka's warm smile & solid depth!
      familyPhotoCard.visible = true
      familyPhotoCard.position.set(-0.16, 0.82, 0.41)
      familyPhotoCard.rotation.set(-0.42, 0.26, 0.04)
      familyPhotoCard.scale.setScalar(1.35)
      camera.fov = 36; camera.updateProjectionMatrix()
      camera.position.set(0.62, 1.32, 1.72)
      camera.lookAt(-0.20, 1.12, 0.16)
    }
  }

  // =========================================================================
  // SCENE 8: NEXT MORNING IN VILLAGE — GHIBLI MEADOW WALK -> DOOR OPENS -> 7->6!
  // =========================================================================
  else if (id === 8) {
    villageSet.visible = true
    ghibliWorld.update(sec)
    currentLook = applyMood('golden', { fogHex: '#f7d8b5', fogDensity: 0.015 })

    const walkEnd = 0.36
    const knockU = smooth(u, 0.36, 0.46)
    const doorOpen = smooth(u, 0.46, 0.60)
    const isSix = f >= CUES.change_6
    const changePulse = clamp(1 - abs(f - CUES.change_6) / 14)
    const dropCase = smooth(f, CUES.change_6 + 14, CUES.change_6 + 34)
    const openArms = smooth(f, CUES.change_6 + 22, CUES.change_6 + 44)

    doorPivot.rotation.y = doorOpen * 1.48

    // Raka walks along lush flowering path then steps slightly left-of-door so Ibu is 100% unobstructed!
    raka.actor.root.visible = true
    const walkFrac = clamp(u / walkEnd)
    raka.actor.root.position.set(lerp(0.08, -0.275, smooth(u, 0.28, 0.50)), 0, lerp(.84, -1.18, ease(walkFrac)))
    raka.actor.root.rotation.y = lerp(PI, PI - 0.26, smooth(u, 0.35, 0.55))
    if (u < walkEnd) {
      raka.drive(naturalWalkPose({
        f, startFrame: sc.start, endFrame: sc.start + Math.round((sc.end - sc.start) * walkEnd),
        zStart: -.36*walkFrac, steps: 4, stepLen: 0.24, smile: 0.36,
      }))
    } else {
      const knockSwing = (u >= 0.36 && u <= 0.48) ? sin((u - 0.36) * PI * 6) * 0.16 : 0
      raka.drive({
        pitch: lerp(0.02, 0.14, smooth(u, 0.54, 0.72)),
        smile: lerp(0.28, 0.85, openArms),
        blink: blinkAt(f, [CUES.change_6 + 8]),
        arms: {
          L: { raise: lerp(-0.30, 0.52, openArms), swing: lerp(0.10, 0.68, openArms), bend: lerp(0.20, 0.34, openArms) },
          R: { raise: lerp(-0.30, 0.52, openArms), swing: lerp(0.15 + knockU * 0.62 + knockSwing, 0.68, openArms), bend: lerp(0.20 + knockU * 0.65, 0.34, openArms) },
        },
      })
    }

    worldSuitcase.visible = true
    const grip=new T.Vector3(raka.actor.root.position.x+.335,.653,raka.actor.root.position.z+.025)
    const release=smooth(f,CUES.change_6+12,CUES.change_6+31)
    grip.y-=.046*release
    grip.x+=.065*release
    if(release<1){
      reach(raka.actor,'L',grip,new T.Vector3(.3,-.4,.9))
    }
    const palm=raka.actor.bones.handL.localToWorld(new T.Vector3(.005,-.045,.012))
    worldSuitcase.position.set(
      lerp(palm.x,.164,release),
      lerp(palm.y-.421,0,release),
      lerp(palm.z,-.94,release)
    )
    worldSuitcase.rotation.y=PI/2-.18*release
    // Ibu steps warmly into sunlit doorway slightly right so her joyful face + 7->6 are crystal clear!
    ibu.actor.root.visible = doorOpen > 0.05
    ibu.actor.root.position.set(0.16, 0.14, lerp(-2.45, -1.72, doorOpen))
    ibu.actor.root.rotation.y = -0.22
    ibu.drive({
      smile: lerp(0.45, 1.0, doorOpen),
      pitch: 0.05,
      blink: blinkAt(f, [CUES.change_6 - 10]),
      arms: {
        L: { raise: -0.20 + openArms * 0.45, swing: 0.52 + openArms * 0.25, bend: lerp(0.95, 0.45, openArms) },
        R: { raise: -0.20 + openArms * 0.45, swing: 0.52 + openArms * 0.25, bend: lerp(0.95, 0.45, openArms) },
      },
    })

    // LUMINOUS GOLDEN 7 -> SHIMMERS TO 6 RIGHT ON CUES.change_6!!
    badges.ibu.setText(isSix ? '6' : '7', true, changePulse)
    badges.ibu.setOpacity(doorOpen)
    badges.ibu.setScale(0.50 * (1 + changePulse * 0.28))
    placeBadgeAbove(badges.ibu, ibu.actor.root, ibu.actor.bones.head, 0.76, sec, 0)

    const camSwitch = smooth(u, 0.34, 0.54)
    camera.fov = lerp(42, 38, camSwitch); camera.updateProjectionMatrix()
    camera.position.set(lerp(1.12, .5, camSwitch), lerp(1.62, 1.56, camSwitch), lerp(5.14, 1.94, camSwitch))
    camera.lookAt(lerp(0.0, 0.06, camSwitch), lerp(1.16, 1.28, camSwitch), lerp(-0.65, -1.72, camSwitch))
  }

  // =========================================================================
  // SCENE 9: TENDER SIDE-3/4 PORCH HUG -> COZY SUNLIT VILLAGE DINING TABLE!
  // =========================================================================
  else if (id === 9) {
    if (u < 0.30) {
      const hU = u / 0.30
      villageSet.visible = true
      ghibliWorld.update(sec)
      doorPivot.rotation.y = 1.48
      currentLook = applyMood('golden', { fogHex: '#f7d8b5', fogDensity: 0.014 })

      raka.actor.root.visible = true
      raka.actor.root.position.set(-.19, 0.14, -1.36)
      raka.actor.root.rotation.y = PI
      raka.drive({
        tilt: 0.045, pitch: -0.03, yaw: 0.28,
        blink: 1.0, smile: 0.88,
        arms: {
          L: { raise: 0.08, swing: 0.92, bend: 1.02, fold: 0.52 },
          R: { raise: 0.08, swing: 0.92, bend: 1.02, fold: 0.52 },
        },
      })

      ibu.actor.root.visible = true
      ibu.actor.root.position.set(.19, 0.14, -1.81)
      ibu.actor.root.rotation.y = 0
      ibu.drive({
        tilt: 0.045, pitch: 0.03, yaw: -0.28,
        blink: 1.0, smile: 0.98,
        arms: {
          L: { raise: 0.12, swing: 0.94, bend: 0.98, fold: 0.52 },
          R: { raise: 0.12, swing: 0.94, bend: 0.98, fold: 0.52 },
        },
      })

      worldSuitcase.visible = true
      worldSuitcase.position.set(0.164, 0, -.94); worldSuitcase.rotation.y = PI/2-.18

      badges.ibu.setText('6', true, 0)
      badges.ibu.setOpacity(0.96); badges.ibu.setScale(0.46)
      placeBadgeAbove(badges.ibu, ibu.actor.root, ibu.actor.bones.head, 0.74, sec, 0)

      // Side-3/4 emotional view: BOTH faces & glowing "6" completely unobstructed!
      camera.fov = 38; camera.updateProjectionMatrix()
      camera.position.set(lerp(2.83, 2.70, hU), 1.57, lerp(.04, -.38, hU))
      camera.lookAt(0.0, 1.46, -1.62)
    } else {
      // Beat B: Cozy village dining table — BOTH Ibu & Raka framed gloriously in 9:16 portrait!
      const dU = (u - 0.30) / 0.70
      diningSet.visible = true; morningSkyDome.visible = true
      currentLook = applyMood('golden')

      const askBeat = smooth(dU, 0.02, 0.25) - smooth(dU, 0.36, 0.52)
      const shakeBeat = smooth(dU, 0.32, 0.62)
      const faceDown = smooth(f, CUES.phone_facedown - 12, CUES.phone_facedown + 10)
      const serveBeat = smooth(dU, 0.66, 0.92)
      serveBowl.visible = serveBeat > 0.35

      // Suitcase resting quietly near the village door in background!
      worldSuitcase.visible = true
      worldSuitcase.position.set(0.38, 0.0, -1.78); worldSuitcase.rotation.y = -0.32

      // Ibu seated cleanly ON chair (-0.64) facing Raka across the intimate wooden table
      ibu.actor.root.visible = true
      ibu.actor.root.position.set(-0.64, 0.055, -0.35)
      ibu.actor.root.rotation.y = PI / 2 - 0.15
      ibu.drive({
        drop: 0.205,
        tilt: 0.06 + serveBeat * 0.12,
        yaw: lerp(0.0, -0.32, askBeat),
        smile: lerp(0.75, 1.0, serveBeat),
        blink: blinkAt(f, [sc.start + 130, sc.start + 210]),
        arms: {
          L: { raise: -0.14 + askBeat * 0.35, swing: 0.94 + askBeat * 0.35, bend: 0.72 },
          R: { raise: -0.14, swing: 0.96 + serveBeat * 0.44, bend: lerp(0.76, 0.56, serveBeat) },
        },
      })

      // Raka seated cleanly ON chair (+0.64) facing Ibu, shaking head gently & placing phone FACE-DOWN!
      raka.actor.root.visible = true
      raka.actor.root.position.set(0.64, 0.055, -0.35)
      raka.actor.root.rotation.y = -PI / 2 + 0.15
      const headShake = (shakeBeat > 0.01 && shakeBeat < 0.99) ? sin(shakeBeat * PI * 3.0) * 0.24 : 0
      raka.drive({
        drop: 0.215,
        tilt: 0.06 + faceDown * 0.05,
        yaw: headShake,
        pitch: -0.04,
        smile: lerp(0.72, 0.96, serveBeat),
        blink: blinkAt(f, [sc.start + 150]),
        arms: {
          L: { raise: -0.16, swing: 0.94 + faceDown * 0.28, bend: lerp(0.84, 0.62, faceDown) },
          R: { raise: -0.16, swing: .96, bend: 0.80 },
        },
      })

      // Phone flipped SCREEN FACE-DOWN on table right in front of Raka!
      phoneProp.visible = true
      phoneProp.position.set(lerp(0.30, 0.24, faceDown), lerp(.745, .745, faceDown)+.116*sin(PI*faceDown), lerp(-0.08, -0.08, faceDown))
      phoneProp.rotation.set(lerp(-PI / 2, PI / 2, faceDown), 0.25, 0)
      phoneProp.scale.setScalar(1.05)
      drawPhoneScreen('off', 0)

      // Luminous golden "6" hovers peacefully above Ibu's head
      badges.ibu.setText('6', true, 0)
      badges.ibu.setOpacity(0.95); badges.ibu.setScale(0.44)
      placeBadgeAbove(badges.ibu, ibu.actor.root, ibu.actor.bones.head, 0.73, sec, 0)

      camera.fov = 42; camera.updateProjectionMatrix()
      camera.position.set(lerp(0.08, 0.02, dU), lerp(1.50, 1.48, dU), lerp(4.18, 4.27, dU))
      camera.lookAt(0.0, 1.24, -0.35)
    }
  }

  // =========================================================================
  // SCENE 10 ENDING: WARM MEAL TOGETHER, "6" ABOVE IBU, RAKA ONLY LOOKS AT HER
  // -> SERENE CAMERA PULL-BACK -> FADE TO BLACK
  // =========================================================================
  else {
    diningSet.visible = true
    morningSkyDome.visible = true
    serveBowl.visible = true
    currentLook = applyMood('golden')

    worldSuitcase.visible = true
    worldSuitcase.position.set(0.38, 0.0, -1.78); worldSuitcase.rotation.y = -0.32

    phoneProp.visible = true
    phoneProp.position.set(0.24, 0.745, -0.08)
    phoneProp.rotation.set(PI / 2, 0.25, 0); phoneProp.scale.setScalar(1.05)
    drawPhoneScreen('off', 0)

    const gentleLaugh = sin(sec * 2.4) * 0.04
    ibu.actor.root.visible = true
    ibu.actor.root.position.set(-0.64, 0.055, -0.35)
    ibu.actor.root.rotation.y = PI / 2 - 0.15
    ibu.drive({
      drop: 0.21, tilt: 0.06 + gentleLaugh, pitch: 0.02, smile: 0.96,
      blink: blinkAt(f, [sc.start + 38]),
      arms: { L: { raise: -0.16, swing: .96, bend: 0.84 }, R: { raise: -0.16, swing: .96 + sin(sec * 2.0) * 0.08, bend: 0.92 } },
    })

    // Raka looks ONLY at Ibu — never once looks up at "6"!
    raka.actor.root.visible = true
    raka.actor.root.position.set(0.64, 0.055, -0.35)
    raka.actor.root.rotation.y = -PI / 2 + 0.15
    raka.drive({
      drop: 0.215, tilt: 0.07 - gentleLaugh, pitch: -0.03, yaw: 0, smile: 0.92,
      blink: blinkAt(f, [sc.start + 54]),
      arms: { L: { raise: -0.16, swing: .96, bend: 0.82 }, R: { raise: -0.16, swing: .96 + cos(sec * 2.1) * 0.08, bend: 0.90 } },
    })

    badges.ibu.setText('6', true, 0)
    badges.ibu.setOpacity(0.92); badges.ibu.setScale(0.44)
    placeBadgeAbove(badges.ibu, ibu.actor.root, ibu.actor.bones.head, 0.73, sec, 0)

    // Tender pull-back showing both characters, dining table, suitcase by door, calendar, and sunny window -> fade to black!
    camera.fov = 43; camera.updateProjectionMatrix()
    camera.position.set(0.0, lerp(1.48, 1.66, ease(u)), lerp(4.27, 5.12, ease(u)))
    camera.lookAt(0.0, lerp(1.24, 1.30, ease(u)), -0.55)

    fadeMat.color.set('#000000')
    fadeMat.opacity = smooth(u, 0.74, 1)
  }

  // Subtle 4-frame dip between hard location cuts
  if (id > 1 && id !== 5 && id !== 10 && intoScene < 4) {
    fadeMat.color.set('#000000')
    fadeMat.opacity = max(fadeMat.opacity, 1 - intoScene / 4)
  }
  if (id < 10 && id !== 4 && id !== 9 && outOfScene < 4) {
    fadeMat.color.set('#000000')
    fadeMat.opacity = max(fadeMat.opacity, 1 - outOfScene / 4)
  }

  // Slow push toward the display during the two parts of the call.
  if(id===4||id===5){
    const pivot=phoneProp.position.clone().sub(camera.position)
    camera.position.addScaledVector(pivot,.056*(u-.5))
  }
  stand.visible=roomSet.visible&&phoneProp.visible&&phoneProp.position.y>1
  if(stand.visible){
    const bottom=phoneProp.position.y-.09*phoneProp.scale.y
    stand.position.set(phoneProp.position.x-.014,(bottom+.86)/2,phoneProp.position.z-.064)
    stand.scale.y=bottom-.86
  }
  if(busSet.visible){
    for(const s of [-1,1]){
      const target=familyPhotoCard.localToWorld(new T.Vector3(.105*s,-.035,-.018))
      reach(raka.actor,s<0?'L':'R',target,new T.Vector3(s,-1,0))
    }
  }
  if(id===9&&u<.30){
    const close=ease(u/.16)
    const space=.21-.10*close
    raka.actor.root.position.set(-.172,.14,-1.60+space)
    ibu.actor.root.position.set(.172,.14,-1.60-space)
    raka.actor.bones.spine.rotation.z=-.118
    ibu.actor.bones.spine.rotation.z=-.118
    raka.actor.bones.head.rotation.z=-.14
    raka.actor.bones.head.rotation.y=.46*close
    ibu.actor.bones.head.rotation.z=-.14
    ibu.actor.bones.head.rotation.y=.44*close
    for(const s of [-1,1]){
      reach(raka.actor,s>0?'L':'R',new T.Vector3(.166+s*.22,1.151,-1.741-.066*close),new T.Vector3(s,-.6,0))
      reach(ibu.actor,s>0?'R':'L',new T.Vector3(-.166+s*.215,1.03,-1.46+.071*close),new T.Vector3(s,-.8,0))
    }
    placeBadgeAbove(badges.ibu,ibu.actor.root,ibu.actor.bones.head,.78,sec,0)
  }
  if(diningSet.visible){
    for(const person of [raka,ibu]){
      if(!person.actor.root.visible)continue
      const sign=person===raka?1:-1
      for(const s of [-1,1]){
        const motion=.035*sin(sec*2+s)
        reach(person.actor,s===sign?'L':'R',new T.Vector3(sign*(.412+motion),.845,-.35+s*.2),new T.Vector3(sign,-.6,s))
      }
    }
  }
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld()
  for(const [name,{sprite}] of Object.entries(badges)){
    if(!sprite.visible||sprite.material.opacity<.8)continue
    const p=sprite.position.clone().project(camera)
    if(Math.abs(p.x)>.93||Math.abs(p.y)>.94)lastPoseIssues.push('badge '+name+' outside frame')
  }
}

// Film Ibu with the same rig and dining room used in the reunion.
const callCamera=new T.PerspectiveCamera(34,W/H,.06,20)
function videoLink(f){
  hideAll()
  fadeMat.opacity=0
  diningSet.visible=true
  const angle=smooth(f,CUES.reveal_7-12,CUES.reveal_7+14)
  const look=applyMood('golden')
  ibu.actor.root.visible=true
  ibu.actor.root.position.set(-.62,0,.57)
  ibu.drive({smile:.71+.12*sin(f*.07),pitch:.025*sin(f*.12),roll:.07*sin(f*.048),blink:blinkAt(f,[CUES.phone_ring+95,CUES.phone_ring+201,CUES.reveal_7+46])})
  callCamera.position.set(-.62,1.39,2.36)
  callCamera.lookAt(-.62,1.22+angle*.222,.57)
  post.render(scene,callCamera,look)
  callImage=renderer.domElement
}
window.renderFrame = async (f) => {
  const shot=findScene(f).sc.id
  if(shot===4||shot===5)videoLink(f)
  stageFrame(f)
  post.render(scene, camera, currentLook)
}
window.inspectFrame = (f) => {
  stageFrame(f)
  return lastPoseIssues
}
window.ready = true











