import * as T from './lib/three.module.js';
import { palette as c, lens, finishLook } from './tokens.mjs';
import { createFinish } from './finish.js';
import * as paint from './paint.js';

const width = Number(new URLSearchParams(location.search).get('w') || 1080);
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: false, preserveDrawingBuffer: true });
renderer.setSize(width, Math.round(width * 16 / 9));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const finish = createFinish(renderer, width, Math.round(width * 16 / 9));
const scene = new T.Scene();
scene.fog = new T.Fog(c.fog, 12, 51);
const camera = new T.PerspectiveCamera(lens.verticalFov, 9 / 16, lens.near, lens.far);
scene.add(new T.HemisphereLight('#d7e8ef', '#877c88', 1.48));
const moonlight = new T.DirectionalLight('#c1dadd', 1.7);
moonlight.position.set(-5, 9, -7);
moonlight.castShadow = true;
moonlight.shadow.mapSize.set(1024,1024);
Object.assign(moonlight.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:31});
moonlight.shadow.normalBias=.035;
scene.add(moonlight);
const localLight = new T.PointLight('#ffc77e', 0, 7, 2);
scene.add(localLight);

const root = new T.Group();
scene.add(root);
const block = new T.BoxGeometry(1, 1, 1);
const circle = new T.CircleGeometry(1, 48);
const plane = new T.PlaneGeometry(1, 1);
const edgeMaterial = new T.LineBasicMaterial({ color: c.shadow, opacity: .46, transparent: true });
const edges = new T.EdgesGeometry(block);
const mats = new Map();
function material(color) {
  if (!mats.has(color)) mats.set(color, new T.MeshLambertMaterial({ color, flatShading: true }));
  return mats.get(color);
}
function mesh(g, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = new T.Mesh(geo, typeof mat === 'string' ? material(mat) : mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  g.add(o);
  o.castShadow = o.receiveShadow = o.material.isMeshLambertMaterial;
  return o;
}
function box(g, color, x, y, z, w, h, d, outline = false) {
  const o = mesh(g, block, color, x, y, z, w, h, d);
  if (outline) o.add(new T.LineSegments(edges, edgeMaterial));
  return o;
}
function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const result = new T.CanvasTexture(canvas);
  result.colorSpace = T.SRGBColorSpace;
  result.anisotropy = 4;
  return result;
}
function rand(seed) {
  let n = seed;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function line(g, coords, color, opacity = 1) {
  const points = coords.map(v => new T.Vector3(...v));
  const o = new T.Line(new T.BufferGeometry().setFromPoints(points), new T.LineBasicMaterial({ color, transparent: opacity !== 1, opacity }));
  g.add(o);
  return o;
}
function fill(g, d, color, outline = c.ink, weight = 4) {
  const p = new Path2D(d);
  if (color) { g.fillStyle = color; g.fill(p); }
  if (outline) { g.lineWidth = weight; g.strokeStyle = outline; g.stroke(p); }
}

scene.background = texture(128, 600, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#192738');
  sky.addColorStop(.53, '#476878');
  sky.addColorStop(.82, '#ae9981');
  sky.addColorStop(1, '#8aa29c');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rand(722);
  for (let i = 0; i < 5300; i++) {
    g.fillStyle = i % 2 ? '#f6dabc0c' : '#1127380f';
    g.fillRect(r() * w, r() * h, 1, 1.5);
  }
});

const paleMoon = new T.MeshBasicMaterial({ color: '#f5d5a9', fog: false });
mesh(root, circle, paleMoon, -4.9, 5.85, -24, .91, .91, 1).userData.sky=true;
const hill = new T.IcosahedronGeometry(1, 1);
const hills = rand(144);
for (let layer = 0; layer < 3; layer++) {
  for (let n = 0; n < 8; n++) {
    const piece = mesh(root, hill, ['#386263', '#547983', '#6d8c96'][layer],
      -26 + n * 7.5 + layer * 1.9, -1.5, -21 - layer * 6 - hills() * 2.8,
      5 + hills() * 4.5, 3.1 + hills() * 3.9, 4.2 + hills() * 3);
    piece.rotation.y = hills() * 2.1;
  }
}
const water = mesh(root, plane, '#426b70', 0, -.57, -8, 85, 65);
water.rotation.x = -Math.PI / 2;
const ripples = new T.Group();
root.add(ripples);
for (let n = 0; n < 100; n++) {
  const x = 36 * (hills() - .5), z = -18 + hills() * 22;
  const w = .25 + hills() * 1.8;
  line(ripples, [[x, -.552, z], [x + w, -.552, z]], n % 3 ? '#8db1a7' : '#d6c0a4', .26 + hills() * .32);
}

const sandstone = texture(512, 512, (g, w, h) => {
  g.fillStyle = '#c9b89c'; g.fillRect(0, 0, w, h);
  const r = rand(244);
  for (let i = 0; i < 3900; i++) {
    g.fillStyle = i % 3 ? '#744f3922' : '#fff0d59e';
    const x = r() * w, y = r() * h;
    g.fillRect(x, y, 1 + r() * 3, .7 + r() * 1.6);
  }
});
const stone = new T.MeshLambertMaterial({ map: sandstone, color: c.limestone });
const towerStone = new T.MeshLambertMaterial({ map: paint.tex(paint.stone(42, 30, 18, 62), 1.6, 2.4), color:c.limestone });
const roofTiles = new T.MeshLambertMaterial({ map: paint.tex(paint.roof(18), 1.8, 1), color:c.terracotta });
const dock = new T.Group();
root.add(dock);
for (let i = 0; i < 18; i++) {
  const row = Math.floor(i / 3), column = i % 3;
  box(dock, i % 4 ? stone : '#b19981', (column - 1) * .84 + (row % 2 ? .02 : -.04), -.16,
    2.14 - row * .69, .827, .31, .659, true);
}
box(dock, '#686e69', 0, -.39, .43, 2.55, .24, 4.2);
const post = new T.CylinderGeometry(.11, .15, 1, 6);
for (const [x,z] of [[-1.38,2.23],[1.38,2.23],[-1.38,.58],[1.38,.58],[-1.38,-1.4],[1.38,-1.4]]) {
  mesh(dock, post, '#775e50', x, .13, z, 1, .94, 1);
  mesh(dock, new T.CylinderGeometry(.145,.145,.12,8), '#ae8e6c', x, .43, z);
}
for (const sign of [-1,1]) {
  const x = sign * 1.39;
  line(dock, [[x,.34,2.24],[x,.19,1.44],[x,.34,.58],[x,.18,-.43],[x,.34,-1.4]], '#a88e72', .82);
}

const tower = new T.Group();
tower.position.set(1.59, -.07, -9.0);
root.add(tower);
mesh(tower, hill, '#67776d', 0, -.13, 0, 2.2, .93, 1.78);
mesh(tower, new T.CylinderGeometry(.59,.86,4.2,8), towerStone, 0, 2.15, 0);
mesh(tower, new T.CylinderGeometry(.64,.70,.34,8), c.terracotta, 0, 2.9, 0);
mesh(tower, new T.CylinderGeometry(.79,.70,.16,8), c.shadow, 0, 4.28, 0);
mesh(tower, new T.CylinderGeometry(.59,.61,.75,8), '#e0af70', 0, 4.69, 0);
mesh(tower, new T.ConeGeometry(.82,.61,8), roofTiles, 0, 5.34, 0);
for (let n = 0; n < 8; n++) {
  const a = n / 8 * Math.PI * 2;
  box(tower, c.shadow, Math.cos(a)*.57, 4.71, Math.sin(a)*.57, .071, .83, .071);
}
for (const [x,y,d] of [[-.18,1.21,.27], [.12,2.21,.18], [-.10,3.42,.20]]) {
  box(tower, c.night, x, y, .69, d, .35, .07, true);
}

const foliage = new T.Group();
root.add(foliage);
for (const side of [-1, 1]) {
  for (let n = 0; n < 12; n++) {
    const x = side * (1.6 + hills() * 2.1), z = 2.4 - hills() * 4.2;
    const blades = [];
    for (let i = 0; i < 3; i++) {
      const height = .16 + hills() * .55;
      blades.push([x,-.1,z],[x + (hills()-.5)*.22, height*.36,z-.04],
        [x + (hills()-.5)*.40,height,z-.13]);
    }
    const geo = new T.BufferGeometry().setFromPoints(blades.map(v => new T.Vector3(...v)));
    foliage.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: n % 3 ? '#678d78' : '#d9a47c', opacity: .7, transparent: true })));
  }
}

function painting(w,h,draw) {
  return new T.MeshBasicMaterial({ map: texture(w,h,(g) => {
    g.lineJoin = 'round'; g.lineCap = 'round'; draw(g);
  }), transparent:true, alphaTest:.03, depthWrite:true, side:T.DoubleSide });
}
const figure = new T.Group();
scene.add(figure);
mesh(figure, plane, painting(256,300,(g) => {
  fill(g, 'M106 166l-20 87-33 23q-9 13 18 14h52l10-92m18-25 26 84q22 2 35 18q9 15-15 15h-54l-18-107', '#3e3e47', c.ink, 6);
  fill(g, 'M97 56 79 82q-9 33-9 69l-22 70q22 18 69 8l19-30 11 30q41 4 70-15l-33-98-7-57Z', c.teal, c.ink, 6);
  fill(g, 'M126 83 129 187l-12 20m31-31 30-7 5 6-31 12m-68-24-11 16', null, '#94a49a', 3);
  fill(g, 'M95 52q18-29 47-26l24 25-4 26-33 19-49-25Z', c.terracotta, c.ink, 5);
  fill(g, 'M148 69q35 14 62 53l-12 17q-39-40-58-48Z', '#a85748', c.ink, 4);
}),0,.67,0,1.25,1.45,1);

const headShape = new T.Group();
headShape.position.set(0,1.43,.045);
figure.add(headShape);
function head(closed) {
  return painting(300,300, g => {
    const skin = g.createLinearGradient(80,45,230,248);
    skin.addColorStop(0,'#e7b68a'); skin.addColorStop(1,'#a86555');
    fill(g,'M65 136 84 86 151 60 213 88 235 124l-8 58-37 42-34 16-45-16-28-36Z',skin,c.ink,7);
    fill(g,'M72 149q-35-24-32 9q4 22 35 25m148-33q22-18 26 5q2 17-26 26',skin,c.ink,5);
    fill(g,'M65 137Q48 75 102 52q59-27 107 15l31 42-67-17-26 16-38-9-35 56Z','#36313d',c.ink,7);
    fill(g,'M62 103Q62 57 103 31q51-26 98 15l22 26q-61-6-97 13Z',c.terracotta,c.ink,7);
    fill(g,'M59 106q61-23 147-38l51 13q9 7 3 17l-43 11-59 1-97 11Z','#da8a69',c.ink,5);
    fill(g,'M102 125q18-8 35-2m43-8q19-7 32 1',null,'#54404b',4);
    fill(g,closed?'M107 144q11 5 22 0m55-5q11 6 21 0':'M116 140v8m76-12v8',null,c.ink,5);
    fill(g,'M163 141l-5 25 13 3m-36 17q14 9 35 2',null,'#754c49',3.4);
    fill(g,'M90 172l12 2m100-10l12-3m-103 36 13 7',null,'#e1a37c',3.1);
  });
}
const face = mesh(headShape, plane, head(false), .01,.07,0,1.43,1.43,1);
const closedFace = head(true);
const openFace = face.material;

const shoulder = new T.Group();
shoulder.position.set(.36,1.12,.12);
figure.add(shoulder);
mesh(shoulder, plane, painting(100,156,(g) => {
  fill(g,'M32 9q24-17 45 10l-4 75 11 21-10 29-28 2-11-18Z','#638a7d',c.ink,5);
  fill(g,'M40 113q23-11 37-3l-1 25q-19 14-35-6Z','#dbab80',c.ink,4);
  fill(g,'M49 122l17 1',null,'#a66b5a',2);
}),0,-.29,0,.59,.82,1);
const grip = new T.Group();
grip.position.set(.064,-.515,.08);
shoulder.add(grip);
const lantern = new T.Group();
lantern.position.set(.014,-.335,.047);
grip.add(lantern);
box(lantern, '#63433e', 0,-.26,0,.4,.065,.3,true);
box(lantern, '#604340', 0,.245,0,.4,.07,.3,true);
mesh(lantern, new T.TorusGeometry(.13,.013,7,24,Math.PI), '#af825a',0,.25,0);
for (const x of [-.17,.17]) for (const z of [-.12,.12]) box(lantern, '#765a4b', x,0,z,.04,.48,.04);
const flameMaterial = new T.MeshBasicMaterial({ color: c.amber, transparent: true, opacity: .15 });
mesh(lantern, new T.SphereGeometry(.13,12,9), flameMaterial, 0,-.06,.015,.72,1.18,.65);
const halo = texture(256,256,(g,w,h) => {
  const gradient = g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  gradient.addColorStop(0,'#ffc27091'); gradient.addColorStop(.28,'#e7944b48'); gradient.addColorStop(1,'#ec9c4e00');
  g.fillStyle=gradient; g.fillRect(0,0,w,h);
});
const glow = mesh(lantern, plane, new T.MeshBasicMaterial({ map:halo, transparent:true, depthWrite:false }),0,-.03,.24,2.15,2.15,1);
glow.userData.ndSkip=true;
const shadow = mesh(scene, plane, new T.MeshBasicMaterial({
  map: texture(128,128,(g,w,h)=> {
    const d=g.createRadialGradient(w/2,h/2,3,w/2,h/2,w/2);
    d.addColorStop(0,'#30202a88');d.addColorStop(1,'#30202a00');g.fillStyle=d;g.fillRect(0,0,w,h);
  }), transparent:true, depthWrite:false
}),-.28,.018,.29,1.83,1.08,1);
shadow.rotation.x=-Math.PI/2;
shadow.userData.ndSkip=true;
figure.traverse(o=>{
  if (o.isMesh && o.material.map && o.material.alphaTest > 0) o.userData.nd=finish.cardNd(o.material.map);
});

function ease(t) { const x=Math.min(1,Math.max(0,t)); return x*x*(3-2*x); }
const point = new T.Vector3();
const facePoint = new T.Vector3();
window.renderFrame = frame => {
  const t = frame / 30;
  const cameraMove = ease(t / 4.35);
  camera.position.set(.86 - .36 * cameraMove,2.25 - .23 * cameraMove,7.18 - .76 * cameraMove);
  camera.lookAt(.20,1.47,-.20);
  figure.position.set(-.21,.012,.25);
  figure.rotation.y=Math.atan2(camera.position.x+.21,camera.position.z-.25)-.105;
  const prepare=ease((t-.32)/.52), lift=ease((t-.83)/1.06);
  const settle=ease((t-1.89)/.37);
  headShape.rotation.z=.09*prepare-.22*lift+.075*settle;
  shoulder.rotation.z=.03-.15*prepare+1.30*lift-.10*settle;
  grip.rotation.z=-shoulder.rotation.z;
  lantern.rotation.z=.12*lift-.11*settle;
  face.material=t>2.53 && t<2.66 ? closedFace : openFace;
  face.userData.nd.uniforms.map.value=face.material.map;
  const ignition=ease((t-1.98)/.29);
  flameMaterial.opacity=.19+.78*ignition;
  glow.material.opacity=.77*ignition;
  glow.scale.setScalar(2.15 + Math.sin(t*23)*.08);
  grip.getWorldPosition(point);
  localLight.position.copy(point).add(new T.Vector3(.20,.00,.23));
  localLight.intensity=ignition*(4.4+.34*Math.sin(t*21));
  ripples.position.x=.11*t;
  camera.updateMatrixWorld();
  face.getWorldPosition(facePoint).applyMatrix4(camera.matrixWorldInverse);
  finish.render(scene,camera,{
    ...finishLook, focus:-facePoint.z, cinf:5.2, near:.72,
    debug:location.hash==='#ink'?'ink':undefined,
  });
};
window.ready = true;
