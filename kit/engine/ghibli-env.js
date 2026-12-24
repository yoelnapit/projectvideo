import {prairie,hillsideMill} from './meadow-detail.js'
import * as T from './lib/three.module.js'

function seeded(seed = 1337) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function makeCanvas(w, h, draw) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/**
 * Hand-painted Studio Ghibli sky dome texture with luminous gradient, warm sun glow,
 * and towering painterly cumulus clouds (sunlit cream tops + soft lavender-blue bellies).
 */
export function makeGhibliSkyTex(mood = 'golden') {
  const rand = seeded(404)
  const palettes = {
    golden: {
      top: '#326cb8', mid: '#78bce0', low: '#f9d7a8', horiz: '#ffe9c6',
      sun: '#fff9e0', cloudTop: '#fffaf0', cloudMid: '#f6decb', cloudShad: '#9b9db8',
    },
    day: {
      top: '#2569c4', mid: '#6db9ec', low: '#c9ebfa', horiz: '#eef9ff',
      sun: '#ffffff', cloudTop: '#ffffff', cloudMid: '#e6f1fa', cloudShad: '#8da8c9',
    },
    night: {
      top:'#090f2b', mid:'#1d3159', low:'#586893', horiz:'#92829a',
      cloudTop:'#64729b', cloudMid:'#414e73', cloudShad:'#18243f',
    },
    dusk: {
      top: '#24255c', mid: '#7d4f86', low: '#e68c74', horiz: '#ffc594',
      sun: '#ffe0a8', cloudTop: '#ffdcb8', cloudMid: '#d98a88', cloudShad: '#5a4570',
    },
  }
  const p = palettes[mood] || palettes.golden

  return makeCanvas(1024, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0.00, p.top)
    g.addColorStop(0.28, p.mid)
    g.addColorStop(0.47, p.low)
    g.addColorStop(0.56, p.horiz)
    g.addColorStop(1.00, p.horiz)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    if (mood==='night') {
      const stars=seeded(93)
      for (let i=0;i<370;i++) {
        ctx.fillStyle='rgba(232,240,255,'+(.24+stars()*.65)+')'
        ctx.fillRect(stars()*w,stars()*h*.43,.6+stars(),.8)
      }
      ctx.fillStyle='#fff2cd'
      ctx.beginPath()
      ctx.arc(.31*w,.24*h,14,0,Math.PI*2)
      ctx.fill()
    } else {
    const sx = w * 0.34, sy = h * 0.34
    const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, w * 0.24)
    sg.addColorStop(0.0, 'rgba(255,250,224,0.92)')
    sg.addColorStop(0.22, 'rgba(255,235,190,0.45)')
    sg.addColorStop(0.65, 'rgba(255,215,165,0.12)')
    sg.addColorStop(1.0, 'rgba(255,215,165,0.0)')
    ctx.fillStyle = sg
    ctx.fillRect(0, 0, w, h)

    }
    // Towering painterly Ghibli cumulus cloud banks around the horizon
    const drawCloudBank = (cx, cy, bw, bh, puffCount) => {
      // Soft shadow base
      for (let i = 0; i < puffCount; i++) {
        const t = i / (puffCount - 1) - 0.5
        const px = cx + t * bw + (rand() - 0.5) * bw * 0.14
        const py = cy + bh * 0.22 + (rand() - 0.5) * bh * 0.22
        const r = bh * (0.36 + rand() * 0.34) * (1 - Math.abs(t) * 0.7)
        const cg = ctx.createRadialGradient(px, py - r * 0.15, r * 0.1, px, py, r)
        cg.addColorStop(0, p.cloudShad)
        cg.addColorStop(1, 'rgba(155,157,184,0)')
        ctx.globalAlpha = 0.42
        ctx.fillStyle = cg
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // Mid warm cream body
      for (let i = 0; i < puffCount + 4; i++) {
        const t = i / (puffCount + 3) - 0.5
        const arch = Math.cos(t * Math.PI)
        const px = cx + t * bw * 0.92 + (rand() - 0.5) * bw * 0.12
        const py = cy - arch * bh * 0.42 + (rand() - 0.5) * bh * 0.22
        const r = bh * (0.32 + arch * 0.42 + rand() * 0.22)
        ctx.globalAlpha = 0.72
        ctx.fillStyle = p.cloudMid
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // Sunlit billowing crown highlights
      for (let i = 0; i < puffCount + 6; i++) {
        const t = i / (puffCount + 5) - 0.5
        const arch = Math.cos(t * Math.PI)
        const px = cx + t * bw * 0.84 + (rand() - 0.5) * bw * 0.10
        const py = cy - arch * bh * 0.58 - bh * 0.08 + (rand() - 0.5) * bh * 0.18
        const r = bh * (0.24 + arch * 0.36 + rand() * 0.18)
        ctx.globalAlpha = 0.85
        ctx.fillStyle = p.cloudTop
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    drawCloudBank(w * 0.16, h * 0.41, 210, 62, 12)
    drawCloudBank(w * 0.46, h * 0.37, 290, 92, 16)
    drawCloudBank(w * 0.76, h * 0.40, 250, 74, 14)
    drawCloudBank(w * 0.94, h * 0.43, 180, 52, 10)
    // High wispy cirrus streaks
    ctx.strokeStyle = 'rgba(255,250,240,0.28)'
    for (let i = 0; i < 16; i++) {
      ctx.lineWidth = 2 + rand() * 4
      const x0 = rand() * w, y0 = h * (0.12 + rand() * 0.18)
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.quadraticCurveTo(x0 + 55, y0 - 8, x0 + 120 + rand() * 70, y0 + 4)
      ctx.stroke()
    }
  })
}

/**
 * Hand-painted gouache meadow texture with layered grass strokes, sunlit dapple, and clover specks.
 */
export function makeGouacheGrassTex() {
  const rand = seeded(909)
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6da14a'
    ctx.fillRect(0, 0, w, h)

    // Soft sunlit & shaded gouache patches
    const patches = ['#88bc56', '#5c8f42', '#97c962', '#4c7c3d', '#7eb250']
    for (let i = 0; i < 120; i++) {
      const px = rand() * w, py = rand() * h, r = 24 + rand() * 64
      ctx.globalAlpha = 0.24
      ctx.fillStyle = patches[i % patches.length]
      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.fill()
    }
    // Thousands of crisp painterly grass brushstrokes
    const strokes = ['#a4d466', '#7cb34e', '#52833c', '#b7df76', '#467034']
    for (let i = 0; i < 2600; i++) {
      const x = rand() * w, y = rand() * h
      const len = 6 + rand() * 14
      const ang = -Math.PI * 0.5 + (rand() - 0.5) * 0.55
      ctx.globalAlpha = 0.45 + rand() * 0.35
      ctx.strokeStyle = strokes[i % strokes.length]
      ctx.lineWidth = 1.2 + rand() * 1.8
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
      ctx.stroke()
    }
    // Tiny sunlit wildflower & clover dabs
    const dots = ['#fff7d6', '#ffe066', '#f7b2c4', '#cce6ff']
    for (let i = 0; i < 180; i++) {
      ctx.globalAlpha = 0.72
      ctx.fillStyle = dots[i % dots.length]
      ctx.beginPath()
      ctx.arc(rand() * w, rand() * h, 1.4 + rand() * 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  })
  if (tex) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.repeat.set(9, 9)
  }
  return tex
}

/**
 * Hand-painted warm sunlit country dirt path with pebble dabs & mossy grassy edges.
 */
export function makeGouachePathTex() {
  const rand = seeded(515)
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0.00, '#6a9b48')
    g.addColorStop(0.11, '#8ea45a')
    g.addColorStop(0.20, '#d8be92')
    g.addColorStop(0.50, '#e5cfa6')
    g.addColorStop(0.80, '#d8be92')
    g.addColorStop(0.89, '#8ea45a')
    g.addColorStop(1.00, '#6a9b48')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Soft ochre/sienna brushstroke mottling along path
    const tones = ['#cfb082', '#edd9b4', '#bfa174', '#f2e2c2']
    for (let i = 0; i < 240; i++) {
      ctx.globalAlpha = 0.25
      ctx.fillStyle = tones[i % tones.length]
      const x = w * (0.16 + rand() * 0.68), y = rand() * h
      ctx.beginPath()
      ctx.ellipse(x, y, 10 + rand() * 28, 18 + rand() * 44, (rand() - 0.5) * 0.4, 0, Math.PI * 2)
      ctx.fill()
    }
    // Small river pebbles & mossy edge dabs
    for (let i = 0; i < 420; i++) {
      ctx.globalAlpha = 0.42
      ctx.fillStyle = i % 3 === 0 ? '#a89476' : '#f4ead2'
      ctx.beginPath()
      ctx.ellipse(w * (0.18 + rand() * 0.64), rand() * h, 2 + rand() * 4, 1.5 + rand() * 3, rand(), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  })
  if (tex) {
    tex.wrapS = T.ClampToEdgeWrapping
    tex.wrapT = T.RepeatWrapping
    tex.repeat.set(1, 6)
  }
  return tex
}

/**
 * Painterly gouache foliage texture (overlapping sunlit-to-shadow leaf dabs for Ghibli trees).
 */
export function makeGouacheFoliageTex(hi = '#a6d156', mid = '#5e9643', lo = '#335f39') {
  const rand = seeded(717)
  const tex = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = mid
    ctx.fillRect(0, 0, w, h)
    // Deep shadow underside dabs
    for (let i = 0; i < 240; i++) {
      const y = rand() * h
      ctx.globalAlpha = 0.45 * (0.35 + 0.65 * (y / h))
      ctx.fillStyle = lo
      ctx.beginPath()
      ctx.ellipse(rand() * w, y, 8 + rand() * 14, 5 + rand() * 9, rand() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    // Mid lush leaf clusters
    for (let i = 0; i < 320; i++) {
      ctx.globalAlpha = 0.68
      ctx.fillStyle = mid
      ctx.beginPath()
      ctx.ellipse(rand() * w, rand() * h, 6 + rand() * 12, 4 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    // Sunlit golden-lime top leaf dabs
    for (let i = 0; i < 260; i++) {
      const y = rand() * h * 0.72
      ctx.globalAlpha = 0.78 * (1 - y / (h * 0.85))
      ctx.fillStyle = hi
      ctx.beginPath()
      ctx.ellipse(rand() * w, y, 5 + rand() * 10, 3.5 + rand() * 6, rand() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  })
  if (tex) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.repeat.set(2, 2)
  }
  return tex
}

/**
 * Builds a complete, painterly Studio Ghibli countryside meadow world in Three.js.
 * Call BEFORE `finish(scene)` — sky, volumetric sunbeams, and painterly foliage are tagged
 * cleanly so cel-shading and ink outlines enhance characters without muddying the background.
 */
export function createGhibliWorld(scene, { mood = 'golden', pathWidth = 2.25, seed = 0, landmark="cottage", interior=false,weather='clear' } = {}) {
  const rand = seeded(2026+seed)

  // 1) Soft Miyazaki atmospheric perspective fog
  const fogHex = mood === 'night' ? '#354367' : mood === 'day' ? '#d4ecfa' : mood === 'dusk' ? '#e39e8c' : '#f7d8b5'
  scene.fog = new T.FogExp2(fogHex, mood==='golden' ? .024 : .017)

  // 2) Hand-painted Ghibli sky dome with towering cumulus clouds
  const skyTex = makeGhibliSkyTex(mood)
  const skyDome = new T.Mesh(
    new T.SphereGeometry(56, 36, 24),
    new T.MeshBasicMaterial({ map: skyTex, color: skyTex ? '#ffffff' : '#85c5e5', side: T.BackSide, depthWrite: false, fog: false })
  )
  skyDome.userData.sky = true
  skyDome.userData.ndSkip = true
  scene.add(skyDome)

  const ridges=paintedVista({mood,width:86,height:18})
  ridges.position.set(0,-4.1,-36)
  scene.add(ridges)

  const solids=[], blockers=[]
  function register(node,name){
    node.geometry.computeBoundingBox()
    const {min,max}=node.geometry.boundingBox
    blockers.push({node,name:name+'-'+solids.length,min:min.toArray(),max:max.toArray()})
    node.userData.traceSet=true
    solids.push(node)
  }
  // 3) Hand-painted gouache meadow ground & winding country lane
  const grassTex = makeGouacheGrassTex()
  const pathTex = makeGouachePathTex()
  const meadowMat = new T.MeshStandardMaterial({ map: grassTex, color: '#ffffff', roughness: 0.96 })
  const ground = new T.Mesh(new T.PlaneGeometry(90, 90), meadowMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.userData.ndSkip = true
  ground.userData.traceSet=true
  scene.add(ground)

  const pathMesh = new T.Mesh(
    new T.PlaneGeometry(pathWidth, 28, 2, 96),
    new T.MeshStandardMaterial({ map: pathTex, color: '#ffffff', roughness: 0.96 })
  )
  // Bend the distant lane toward the house without shifting the usable stage.
  const lane=x=>3.65*T.MathUtils.smootherstep(-x,3.5,13)
  const road=pathMesh.geometry.attributes?.position
  if(road)for(let i=0;i<road.count;i++)road.setX(i,road.getX(i)+lane(-5-road.getY(i)))
  pathMesh.rotation.x = -Math.PI / 2
  pathMesh.position.set(0, 0.004, -5.0)
  pathMesh.receiveShadow = true
  pathMesh.userData.ndSkip = true
  // Dapple belongs to the ground, independent of camera movement and frame order.
  const breeze={value:0}
  const daylight=mood==='day'||mood==='golden'||mood==='dusk'
  if(daylight)for(const material of [ground.material,pathMesh.material]){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 vMeadow;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n vMeadow=(modelMatrix*vec4(transformed,1.)).xz;')
      shader.uniforms.breeze=breeze
      shader.fragmentShader='uniform float breeze; varying vec2 vMeadow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvM=vMeadow*vec2(2.8,3.9)+vec2(.18*sin(breeze+vMeadow.y),.075*cos(.73*breeze));
        float leaf=sin(uvM.x+sin(uvM.y))+cos(uvM.y-.7*uvM.x)+.42*sin(3.5*uvM.x+uvM.y);
        float shade=smoothstep(-.4,1.55,leaf)*smoothstep(.08,1.95,abs(vMeadow.x+.31*sin(vMeadow.y)));
        diffuseColor.rgb*=mix(vec3(1.0),vec3(.60,.73,.88),shade);
      `)
    }
  }
  scene.add(pathMesh)

  // Warm mossy stepping flagstones embedded gently into the lane
  const stoneMat = new T.MeshStandardMaterial({ color: '#d5c7ab', roughness: 0.92 })
  for (let i = 0; i < 15; i++) {
    const z = -8.0 + i * 0.78
    const x = lane(z)+Math.sin(i * 0.95) * 0.22
    const st = new T.Mesh(new T.CylinderGeometry(0.26 + (i % 3) * 0.04, 0.30, 0.016, 12), stoneMat)
    st.scale.set(1.32, 1, 0.86)
    st.position.set(x, 0.005, z)
    st.receiveShadow = true
    st.userData.ndSkip = true
    if(!interior)scene.add(st)
  }

  // 4) 4-Layer Aerial Perspective Ghibli Rolling Hills & Misty Distant Mountains
  const hillLayers = [
    // Far misty blue-slate mountains
    [-16, -2.5, -42, 22, 11.5, 12, '#6d94a6', false],
    [ 15, -2.2, -44, 24, 12.5, 12, '#658da0', false],
    [  0, -3.0, -48, 28, 13.5, 13, '#7aa0b0', false],
    // Mid-far sage hills
    [-11, -2.0, -26, 15, 6.2, 9, '#558758', false],
    [ 12, -1.8, -28, 16, 6.8, 9, '#4c7e52', false],
    // Sunlit painted emerald foreground hills
    [-6.8, -1.6, -15, 10.5, 4.0, 6.8, '#ffffff', true],
    [ 7.4, -1.5, -17, 11.5, 4.4, 7.2, '#ffffff', true],
    [ 0.5, -2.2, -21, 14.0, 4.8, 7.5, '#6da04d', false],
  ]
  for (const [x, y, z, sx, sy, sz, col, useTex] of hillLayers) {
    const m = new T.MeshStandardMaterial({
      map: useTex ? grassTex : null,
      color: col,
      roughness: 0.95,
    })
    const h = new T.Mesh(new T.SphereGeometry(1, 28, 18), m)
    h.scale.set(sx, sy, sz)
    h.position.set(x, y, z)
    h.userData.ndSkip = true
    scene.add(h)
  }

  // 5) Cozy Ghibli Red-Roofed Hillside Cottage in the sunlit mid-ground!
  const cottage = new T.Group()
  const wallMat = new T.MeshStandardMaterial({ color: '#f4ead4', roughness: 0.92 })
  const roofMat = new T.MeshStandardMaterial({ color: '#c45b43', roughness: 0.88 })
  const timberMat = new T.MeshStandardMaterial({ color: '#6e4c34', roughness: 0.90 })
  const winMat = new T.MeshBasicMaterial({ color: '#ffe5a3' })

  const body = new T.Mesh(new T.BoxGeometry(2.6, 1.7, 2.1), wallMat)
  body.position.y = 0.85
  cottage.add(body)
  const roof = new T.Mesh(new T.ConeGeometry(2.15, 1.25, 4), roofMat)
  roof.rotation.y = Math.PI * 0.25
  roof.scale.set(1.12, 1, 0.95)
  roof.position.y = 2.28
  cottage.add(roof)
  const chimney = new T.Mesh(new T.BoxGeometry(0.32, 0.95, 0.32), wallMat)
  chimney.position.set(0.65, 2.45, -0.25)
  cottage.add(chimney)
  for (const wx of [-0.62, 0.62]) {
    const win = new T.Mesh(new T.PlaneGeometry(0.42, 0.48), winMat)
    win.position.set(wx, 0.95, 1.06)
    cottage.add(win)
  }
  const door = new T.Mesh(new T.BoxGeometry(0.46, 0.88, 0.08), timberMat)
  door.position.set(0, 0.44, 1.05)
  cottage.add(door)
  // Recess the foundation into the hill to avoid a floating house.
  const base=new T.Mesh(new T.BoxGeometry(2.68,1.24,2.18),timberMat)
  base.position.y=-.62
  cottage.add(base)
  for(const side of [-1,1]){
    const pane=new T.Mesh(new T.PlaneGeometry(.7,.67),winMat)
    pane.position.set(side*1.31,.96,0)
    pane.rotation.y=side*Math.PI/2
    cottage.add(pane)
    for(const z of [-.38,0,.38]){
      const post=new T.Mesh(new T.BoxGeometry(.055,.77,.05),timberMat)
      post.position.set(side*1.32,.96,z)
      cottage.add(post)
    }
    for(const y of [.59,1.06,1.33]){
      const sill=new T.Mesh(new T.BoxGeometry(.08,.055,.83),timberMat)
      sill.position.set(side*1.32,y,0)
      cottage.add(sill)
    }
  }
  // Repeated mullions and shutters share a single timber draw call.
  const trim=[]
  for(const x of [-.62,.62]){
    for(const dx of [-.24,0,.24])trim.push([x+dx,.95,1.075,.029,.55,.042])
    for(const dy of [-.26,0,.26])trim.push([x,.95+dy,1.078,.51,.03,.048])
    for(const s of [-1,1])trim.push([x+s*.33,.95,1.07,.115,.52,.048])
  }
  for(const x of [-1.27,1.27])trim.push([x,.86,1.055,.068,1.73,.06])
  trim.push([0,1.65,1.08,2.82,.1,.17],[0,.91,1.16,.68,.055,.35],[.65,2.94,-.25,.41,.09,.41])
  const timber=new T.InstancedMesh(new T.BoxGeometry(),timberMat,trim.length)
  trim.forEach(([x,y,z,w,h,d],i)=>timber.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)))
  cottage.add(timber)
  if(!['cottage','mill','none'].includes(landmark))throw Error('Invalid meadow landmark')
  const mill=landmark==='mill'?hillsideMill(scene,!daylight||mood==='dusk'):null
  if(mill)register(mill.tower,'mill')
  if(landmark==='cottage')register(body,'cottage')
  cottage.visible=landmark==='cottage'
  // A low porch, roof courses and a hedge conceal the hillside cut.
  const courses=new T.InstancedMesh(new T.ConeGeometry(2.15,1.25,4),new T.MeshStandardMaterial({color:'#913e31'}),7)
  for(let i=0;i<7;i++){
    const k=1-i*.126
    courses.setMatrixAt(i,new T.Matrix4().makeRotationY(Math.PI*.25)
      .scale(new T.Vector3(k*1.135,k*.97,k*.964)).setPosition(0,2.905-k*.655,0))
  }
  cottage.add(courses)
  const steps=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:'#b79b7d'}),5)
  for(let i=0;i<5;i++)steps.setMatrixAt(i,new T.Matrix4().makeScale(.84+.06*i,.17,.26).setPosition(0,-.08-.145*i,1.22+.21*i))
  cottage.add(steps)
  if(landmark==='cottage'){
    // A separate seed keeps the established meadow and actor blocking stable.
    const scatter=seeded(839+seed),details=[],garden=[]
    const board=(x,y,z,w,h,d,tint)=>details.push([x,y,z,w,h,d,tint])
    for(const s of [-1,1]){
      board(.62*s,.64,1.16,.64,.125,.22,'#98432d')
      board(.62*s,.71,1.16,.68,.045,.24,'#b76b49')
      board(1.32*s,1.58,0,.16,.14,2.24,'#56332b')
      for(let k=0;k<6;k++)board(s*1.325,.15+k*.24,.91,.075,.16,.22,'#ad8f70')
      for(let i=0;i<68;i++){
        const pot=i<22,r=pot?.048+scatter()*.045:.105+scatter()*.15
        const x=pot?.62+(scatter()-.5)*.62:.63+scatter()*1.32
        const y=pot?.75+scatter()*.1:-.07+scatter()*.32
        const z=pot?1.21+scatter()*.074:1.32+scatter()*.36
        garden.push([s*x,y,z,r,r*.78,r*.84,['#315233','#718338','#819743','#526e35'][i%4]])
        if(i%3===0)garden.push([s*x,y+r*.56,z+r*.63,.045,.053,.044,i%2?'#ffbe78':'#de5848'])
      }
    }
    for(let j=0;j<6;j++)board(-.187+j*.075,.432,1.095,.068,.84,.018,j%2?'#644333':'#815339')
    board(.14,.41,1.126,.051,.052,.053,'#f5b750')
    board(0,1.35,1.12,.46,.21,.055,'#425f59')
    for(let i=0;i<5;i++)board(-.15+i*.075,1.35,1.151,.035,.11,.022,'#f9da94')
    for(let i=0;i<70;i++){
      const x=1.3-scatter()*.22,y=scatter()*1.74
      garden.push([x-.22*Math.sin(4*y),y,1.13,.12,.118,.094,i%4?'#597632':'#8b9b49'])
    }
    for(const [rows,geo] of [[details,new T.BoxGeometry()],[garden,new T.IcosahedronGeometry(1,0)]]){
      const group=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.93}),rows.length)
      rows.forEach(([x,y,z,w,h,d,c],i)=>{
        group.setColorAt(i,new T.Color(c))
        group.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
      })
      cottage.add(group)
    }
  }
  cottage.position.set(4.9, 2.62, -14.8)
  cottage.rotation.y = -0.35
  cottage.traverse(o => { o.userData.ndSkip = true })
  scene.add(cottage)

  // 6) Lush Painterly Multi-Cluster Ghibli Trees (NO ugly bald outline spheres!)
  const barkMat = new T.MeshStandardMaterial({ color: '#6c4d37', roughness: 0.94 })
  const folTexA = makeGouacheFoliageTex('#aed65c', '#5e9643', '#2e5936')
  const folTexB = makeGouacheFoliageTex('#99c754', '#4f883e', '#284f32')
  const folMatA = new T.MeshStandardMaterial({ map: folTexA, color: '#ffffff', roughness: 0.92 })
  const folMatB = new T.MeshStandardMaterial({ map: folTexB, color: '#ffffff', roughness: 0.92 })

  // Break up silhouettes with irregular crowns and a single batch of leaf strokes per tree.
  const crownGeometry = new T.SphereGeometry(1,24,16)
  const crownPositions = crownGeometry.attributes.position
  for(let i=0;i<crownPositions.count;i++){
    const p=new T.Vector3().fromBufferAttribute(crownPositions,i)
    const warp=.078*Math.sin(p.x*13+p.y*6)*Math.cos(p.z*11)+.044*Math.sin(18*p.y-9*p.z)
    p.multiplyScalar(1+warp)
    crownPositions.setXYZ(i,p.x,p.y,p.z)
  }
  crownGeometry.computeVertexNormals()
  const leafGeometry=new T.CircleGeometry(1,6)
  const leafPaint=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1})
  const crowns=[]
  function addPainterlyTree(x, z, scale = 1.0, seedOffset = 0) {
    const g = new T.Group()
    const trunk = new T.Mesh(new T.CylinderGeometry(0.13 * scale, 0.26 * scale, 2.35 * scale, 10), barkMat)
    trunk.position.y = 1.15 * scale
    trunk.rotation.z = (seedOffset % 2 === 0 ? 1 : -1) * 0.04
    trunk.castShadow = true
    g.add(trunk); register(trunk,'trunk')

    // Forking limbs
    for (const [bx, bz, rotZ] of [[-0.36, 0.10, 0.42], [0.38, -0.08, -0.45]]) {
      const limb = new T.Mesh(new T.CylinderGeometry(0.06 * scale, 0.11 * scale, 1.15 * scale, 8), barkMat)
      limb.position.set(bx * scale, 2.05 * scale, bz * scale)
      limb.rotation.z = rotZ
      g.add(limb)
    }

    // 11-cluster organic billowing watercolor canopy
    const clusters = [
      [ 0.00, 2.85,  0.00, 1.05, 0.82, folMatA],
      [-0.78, 2.45,  0.22, 0.84, 0.72, folMatB],
      [ 0.82, 2.52, -0.14, 0.88, 0.74, folMatA],
      [-0.32, 3.35,  0.18, 0.76, 0.66, folMatA],
      [ 0.42, 3.25, -0.18, 0.74, 0.65, folMatA],
      [-0.95, 2.08, -0.26, 0.66, 0.58, folMatB],
      [ 0.98, 2.15,  0.28, 0.68, 0.58, folMatB],
      [ 0.05, 2.25,  0.65, 0.72, 0.62, folMatB],
      [-0.25, 2.68, -0.62, 0.78, 0.66, folMatB],
      [ 0.08, 3.68,  0.04, 0.58, 0.50, folMatA],
      [ 0.55, 2.75,  0.48, 0.62, 0.56, folMatA],
    ]
    const scatter=seeded(83+seedOffset)
    const shape=seeded(730+seedOffset+seed)
    for(const c of clusters){
      c[0]+=(shape()-.5)*.34
      c[1]+=(shape()-.5)*.30
      c[3]*=.88+shape()*.26
      c[4]*=.84+shape()*.32
    }
    const count=112
    const strokes=new T.InstancedMesh(leafGeometry,leafPaint,clusters.length*count)
    const brush=new T.Object3D()
    let index=0
    for (const [px, py, pz, rx, ry, m] of clusters) {
      for(let j=0;j<count;j++){
        const theta=scatter()*Math.PI*2
        const y=scatter()*2-1
        const r=Math.sqrt(1-y*y)*(1.04+.09*scatter())
        brush.position.set(px+rx*r*Math.cos(theta),py+ry*y,pz+rx*r*Math.sin(theta)).multiplyScalar(scale)
        brush.rotation.set(scatter()-.5,theta*.5,scatter()*1.8-.9)
        brush.scale.set(.06+.09*scatter(),.026+.046*scatter(),1).multiplyScalar(scale)
        brush.updateMatrix()
        strokes.setMatrixAt(index,brush.matrix)
        const tint=new T.Color('#315438').lerp(new T.Color('#b9d663'),Math.max(0,.35+.39*y+.22*scatter()))
        strokes.setColorAt(index++,tint)
      }
      const puff = new T.Mesh(crownGeometry, m)
      puff.position.set(px * scale, py * scale, pz * scale)
      puff.scale.set(1.08*rx, ry, 1.02*rx).multiplyScalar(scale)
      puff.castShadow = true
      g.add(puff)
    }
    g.add(strokes)
    crowns.push({strokes,x,z})
    g.position.set(x, 0, z)
    g.traverse(o => { o.userData.ndSkip = true })
    scene.add(g)
  }

  const hedgeRand=seeded(seed+37)
  const hedge=new T.InstancedMesh(new T.SphereGeometry(1,9,6),folMatB,64)
  for(let i=0;i<64;i++){
    const x=(i%2?1:-1)*(.65+hedgeRand()*2.6),z=1.29+hedgeRand()*.76
    const h=.31+.41*hedgeRand()
    hedge.setMatrixAt(i,new T.Matrix4().makeScale(h,h*.89,h*.77).setPosition(x,-.41+.12*x-.18*(z-1.3),z))
    hedge.setColorAt(i,new T.Color().setHSL(.19+hedgeRand()*.067,.53,.47+hedgeRand()*.21))
  }
  hedge.userData.ndSkip=true
  if(mill){
    hedge.position.copy(cottage.position);hedge.rotation.y=cottage.rotation.y;scene.add(hedge)
  }else cottage.add(hedge)
  addPainterlyTree(-3.8, -5.2, 1.25, 1)
  addPainterlyTree( 5.45, -6.4, 1.32, 2)
  addPainterlyTree(-5.6, -11.5, 1.65, 3)
  addPainterlyTree( 8.1, -12.5, 1.55, 4)
  addPainterlyTree(-1.8, -14.2, 1.45, 5)
  if(!interior)addPainterlyTree(-2.4, -1.8, 0.95, 6)

  // Low sunlit flowering hedges lining the wooden fence
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const bush = new T.Mesh(new T.SphereGeometry(0.45 + rand() * 0.25, 12, 10), i % 2 === 0 ? folMatA : folMatB)
      bush.scale.set(1.35, 0.72, 1.15)
      bush.position.set(side * (2.15 + rand() * 0.5), 0.24, -6.5 + i * 1.45)
      bush.userData.ndSkip = true
      if(!interior||bush.position.z<-2.65)scene.add(bush)
    }
  }

  // Rustic weathered timber garden fence
  const fenceMat = new T.MeshStandardMaterial({ color: '#8b6848', roughness: 0.92 })
  for (const side of [-1, 1]) {
    const x = side * 1.92
    for (let i = 0; i < 9; i++) {
      const post = new T.Mesh(new T.BoxGeometry(0.075, 0.74, 0.075), fenceMat)
      post.position.set(x, 0.37, -6.4 + i * 1.15)
      post.rotation.z = (rand() - 0.5) * 0.05
      post.castShadow = true
      post.userData.ndSkip = true
      if(!interior){scene.add(post); register(post,'post')}
    }
    for (const ry of [0.27, 0.56]) {
      const rail = new T.Mesh(new T.BoxGeometry(0.045, 0.055, 9.6), fenceMat)
      rail.position.set(x, ry, -1.8)
      rail.castShadow = true
      rail.userData.ndSkip = true
      if(!interior){scene.add(rail); register(rail,'rail')}
    }
  }

  // 7) Lush Swaying Wildflower & Grass Tufts along the lane
  const flowerCols = ['#fff8dc', '#ffd859', '#f8b4c4', '#9ed4ff', '#ffffff']
  const flowerMats = flowerCols.map(c => new T.MeshStandardMaterial({ color: c, roughness: 0.78 }))
  const stemMat = new T.MeshStandardMaterial({ color: '#4d823a', roughness: 0.90 })
  // A single shared, scalloped flower cup with a folded rim and a shaded centre.
  const blossom = new T.SphereGeometry(1,30,8,0,Math.PI*2,0,Math.PI/2)
  const vertices = blossom.attributes.position
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i), z=vertices.getZ(i)
    const lobe=.91+.18*Math.cos(5*Math.atan2(z,x))
    const radial=Math.hypot(x,z)
    vertices.setXYZ(i,x*lobe,radial*radial*(lobe-.5),z*lobe)
  }
  blossom.computeVertexNormals()
  for (const mat of flowerMats) mat.side=T.DoubleSide
  // Two draw calls for the bands of flowers receding along the lane.
  const meadowFlowers=new T.InstancedMesh(blossom,new T.MeshStandardMaterial({side:T.DoubleSide}),560)
  const meadowStems=new T.InstancedMesh(new T.CylinderGeometry(.002,.004,1,4),new T.MeshStandardMaterial({color:'#628140'}),560)
  const flowerRandom=seeded(393+seed)
  const stalk=new T.Object3D()
  for(let i=0;i<meadowFlowers.count;i++){
    const z=flowerRandom()*11-8
    const side=i%2===0?1:-1
    const edge=pathWidth*.42+.08*Math.sin(z*2)
    stalk.position.set(lane(z)+side*(edge+flowerRandom()*.82),.045+flowerRandom()*.08,z)
    stalk.scale.setScalar(.016+.028*flowerRandom())
    stalk.rotation.set(flowerRandom(),flowerRandom()*6,flowerRandom()-.5)
    stalk.updateMatrix()
    meadowFlowers.setMatrixAt(i,stalk.matrix)
    meadowFlowers.setColorAt(i,new T.Color(flowerCols[i%flowerCols.length]))
    stalk.rotation.set(0,0,0)
    stalk.scale.set(1,stalk.position.y,1)
    stalk.position.y*=.5
    stalk.updateMatrix()
    meadowStems.setMatrixAt(i,stalk.matrix)
  }
  meadowFlowers.userData.ndSkip=true
  meadowStems.userData.ndSkip=true
  if(!interior)scene.add(meadowFlowers,meadowStems)
  const swayingTufts = []
  for (let i = 0; i < 64; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const z = -6.8 + (i / 64) * 9.8
    const x = lane(z)+side * (pathWidth * 0.48 + 0.14 + rand() * 1.35)
    const tuft = new T.Group()
    const h = 0.14 + rand() * 0.14
    const stem = new T.Mesh(new T.CylinderGeometry(0.008, 0.012, h, 5), stemMat)
    stem.position.y = h * 0.5
    tuft.add(stem)
    const bloom = new T.Mesh(blossom, flowerMats[i % flowerMats.length])
    const radius=.036+rand()*.014
    bloom.scale.setScalar(radius)
    bloom.position.y = h + 0.012
    tuft.add(bloom)
    tuft.position.set(x, 0, z)
    tuft.userData = { ph: rand() * Math.PI * 2, ndSkip: true }
    tuft.traverse(o => { o.userData.ndSkip = true })
    if(!interior)scene.add(tuft)
    swayingTufts.push(tuft)
  }

  // 8) Volumetric Golden Sunbeams & Drifting Sunlit Dandelion Petals
  const shaft = makeCanvas(128,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,w,0)
    for(const [x,a] of [[0,0],[.24,.12],[.43,.85],[.53,1],[.8,.14],[1,0]]) {
      gradient.addColorStop(x,'rgba(255,255,255,'+a+')')
    }
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='destination-in'
    const fade=ctx.createLinearGradient(0,0,0,h)
    fade.addColorStop(0,'transparent')
    fade.addColorStop(.38,'white')
    fade.addColorStop(1,'transparent')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,w,h)
  })
  const beamMat = new T.MeshBasicMaterial({
    map:shaft,
    color: mood==='night'?'#98b8ff':'#fff1c7', transparent: true, opacity: mood==='night' ? .035 : .11, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  })
  for (const [bx, bz, rot] of [[-1.6, -4.5, -0.28], [0.8, -6.2, -0.24], [2.4, -3.8, -0.30]]) {
    const beam = new T.Mesh(new T.PlaneGeometry(1.85, 9.5), beamMat)
    beam.position.set(bx, 4.1, bz)
    beam.rotation.set(0, 0.15, rot)
    beam.userData.ndSkip = true
    if(!interior&&weather==='clear')scene.add(beam)
  }

  const petalMat = new T.MeshBasicMaterial({ color: '#fff8de', transparent: true, opacity: 0.80 })
  const grassWind=interior?()=>{}:prairie(scene,seeded(seed+183),lane,pathWidth,mood)
  const petals = []
  const petalGeometry = new T.SphereGeometry(1,6,6)
  for (let i = 0; i < 24; i++) {
    const p = new T.Mesh(petalGeometry, petalMat)
    const side = i % 2 === 0 ? -1 : 1
    const bx = side * (0.95 + rand() * 2.1)
    const by = 0.70 + rand() * 2.1
    const bz = -5.0 + rand() * 6.5
    p.scale.set(1.4, 0.5, 1.0).multiplyScalar(.01+(i%3)*.004)
    p.position.set(bx, by, bz)
    p.userData = { bx, by, bz, ph: rand() * Math.PI * 2, ndSkip: true }
    if(weather==='clear'&&(!interior||bz<-3))petals.push(p)
  }
  const pollen=new T.InstancedMesh(petalGeometry,petalMat,petals.length)
  pollen.userData.ndSkip=true
  pollen.frustumCulled=false
  if(petals.length)scene.add(pollen)

  return {
    solids, blockers, skyDome, ridges, cottage, ground, pathMesh,
    update(sec) {
      grassWind(sec);mill?.update(sec)
      breeze.value=sec*1.65
      const gust=(x,z)=>Math.sin(sec*1.65+x*.81+z*.48)*(.62+.32*Math.sin(sec*.73))
      skyDome.rotation.y=.002*sec
      for(const {strokes,x,z} of crowns)strokes.rotation.z=.019*gust(x,z)
      for (const t of swayingTufts) {
        t.rotation.z = gust(t.position.x,t.position.z)*.18+Math.sin(sec*2.1+t.userData.ph)*.042
      }
      let index=0
      for (const p of petals) {
        const { bx, by, bz, ph } = p.userData
        p.position.set(
          bx + Math.sin(sec * 0.85 + ph) * 0.28,
          by + Math.sin(sec * 0.65 + ph * 1.4) * 0.16,
          bz + Math.cos(sec * 0.55 + ph) * 0.20
        )
        p.rotation.z = sec * 1.1 + ph
        p.updateMatrix()
        pollen.setMatrixAt(index++,p.matrix)
      }
      if(index)pollen.instanceMatrix.needsUpdate=true
    },
  }
}

// Separate silhouettes give real parallax through windows and behind exterior sets.
export function paintedVista({mood='golden',city=false,seed=87,width=24,height=7}={}) {
  const random=seeded(seed)
  const group=new T.Group()
  const tones={
    golden:['#b6b6a7','#809d91','#476f62','#ffdda0'],
    day:['#a8c9d7','#76a3ad','#437775','#fff1cc'],
    dusk:['#ad8092','#736382','#413956','#ffbe71'],
    night:['#41527e','#293655','#16243e','#ffce80']
  }[mood] || ['#a8c9d7','#76a3ad','#437775','#fff1cc']
  for(let layer=0;layer<3;layer++){
    const vertices=[], colors=[]
    const base=new T.Color(tones[layer])
    const light=new T.Color(tones[3])
    function quad(x,y,w,h,top,bottom=top,rightHeight=h){
      for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        vertices.push(x+dx*w,y+dy*(dx?rightHeight:h),y===0?0:.002)
        colors.push(...(dy?top:bottom).toArray())
      }
    }
    const count=city?54:480
    const step=width/count
    let previousHeight
    for(let i=0;i<count;i++){
      const x=i*step-width/2
      const skyLine=.72-layer*.17+.09*Math.sin(i/count*15+layer*3)
      const y=height*(skyLine+random()*(city ? .26 : .013)+.04*Math.sin(x*1.9+layer))
      const tint=base.clone().multiplyScalar(city ? .95+random()*.1 : 1)
      quad(x,0,step,city ? y : previousHeight ?? y,tint,base.clone().multiplyScalar(.48),y)
      previousHeight=y
      if(city){
        for(let row=.13;row<y-.12;row+=.24){
          if(random()>.42)continue
          const color=mood==='night'||mood==='dusk' ? light:tint.clone().multiplyScalar(.7)
          quad(x+.16*step,row,.23*step,.09,color)
          quad(x+.58*step,row,.23*step,.09,color)
        }
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}))
    mesh.position.z=layer*width*.055
    mesh.userData.ndSkip=true
    group.add(mesh)
  }
  return group
}
