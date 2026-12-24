import * as T from './lib/three.module.js';

function plankTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c48f62';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 91;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const plankCount = 8;
  const pw = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const x = i * pw;
    const tone = (rand() - 0.5) * 14;
    ctx.fillStyle = `rgb(${Math.round(196 + tone)}, ${Math.round(142 + tone * 0.7)}, ${Math.round(98 + tone * 0.5)})`;
    ctx.fillRect(x + 2, 0, pw - 3, 512);
    ctx.fillStyle = '#734a31';
    ctx.fillRect(x, 0, 2, 512);
    for (let g = 0; g < 14; g++) {
      ctx.strokeStyle = 'rgba(110, 65, 36, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const gx = x + 6 + rand() * (pw - 12);
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 3, 170, gx - 3, 340, gx, 512);
      ctx.stroke();
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3.5, 2.5);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Build an original 3D golden-hour coastal veranda set styled for anime cel shading.
 * Returns `{ group, update(t) }` for subtle drifting pollen motes and swaying foliage.
 */
export function buildVerandaSet(scene) {
  const group = new T.Group();
  scene.add(group);

  const woodTex = plankTexture();
  const deckMat = new T.MeshStandardMaterial({
    color: '#ffffff',
    map: woodTex,
    roughness: 0.78,
  });
  const stoneMat = new T.MeshStandardMaterial({ color: '#9f9b98', roughness: 0.85 });
  const railMat = new T.MeshStandardMaterial({ color: '#6b4735', roughness: 0.74 });
  const bushMat = new T.MeshStandardMaterial({ color: '#4f8f54', roughness: 0.82 });
  const blossomPink = new T.MeshStandardMaterial({ color: '#f2b8cf', roughness: 0.72 });
  const blossomLilac = new T.MeshStandardMaterial({ color: '#c4b8f2', roughness: 0.72 });
  const seaMat = new T.MeshBasicMaterial({ color: '#649ec2' });

  // 1. Sunlit wooden veranda deck at exact y = 0
  const deck = new T.Mesh(new T.BoxGeometry(10, 0.24, 5.2), deckMat);
  deck.position.set(0, -0.12, 0.15);
  deck.receiveShadow = true;
  group.add(deck);

  // 2. Distant shimmering sunset ocean plane (never cel-outlined)
  const sea = new T.Mesh(new T.PlaneGeometry(46, 22), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.65, -14);
  sea.userData.ndSkip = true;
  group.add(sea);

  // 3. Low garden stone wall & wooden veranda railing along back edge (z = -1.75)
  const stoneWall = new T.Mesh(new T.BoxGeometry(10, 0.56, 0.34), stoneMat);
  stoneWall.position.set(0, 0.28, -1.85);
  stoneWall.castShadow = stoneWall.receiveShadow = true;
  group.add(stoneWall);

  const railTop = new T.Mesh(new T.BoxGeometry(8.6, 0.08, 0.12), railMat);
  railTop.position.set(0, 1.06, -1.72);
  railTop.castShadow = railTop.receiveShadow = true;
  group.add(railTop);

  const railMid = new T.Mesh(new T.BoxGeometry(8.6, 0.05, 0.08), railMat);
  railMid.position.set(0, 0.72, -1.72);
  group.add(railMid);

  for (let px = -3.6; px <= 3.61; px += 1.2) {
    const post = new T.Mesh(new T.BoxGeometry(0.10, 1.10, 0.10), railMat);
    post.position.set(px, 0.55, -1.72);
    post.castShadow = post.receiveShadow = true;
    group.add(post);
  }

  // 4. Warm terrace post lantern on the right edge
  const lanternGroup = new T.Group();
  lanternGroup.position.set(1.68, 0, -1.55);
  group.add(lanternGroup);
  const pole = new T.Mesh(new T.CylinderGeometry(0.045, 0.055, 2.05, 10), railMat);
  pole.position.y = 1.025;
  pole.castShadow = true;
  lanternGroup.add(pole);
  const cap = new T.Mesh(new T.ConeGeometry(0.18, 0.12, 6), railMat);
  cap.position.y = 2.12;
  lanternGroup.add(cap);
  const glowMat = new T.MeshBasicMaterial({ color: '#ffe5a3' });
  const glass = new T.Mesh(new T.BoxGeometry(0.16, 0.20, 0.16), glowMat);
  glass.position.y = 1.98;
  glass.userData.ndSkip = true;
  lanternGroup.add(glass);

  // 5. Lush coastal bushes & hydrangea clusters behind the wall
  const bushes = [];
  const sphere = new T.SphereGeometry(1, 20, 14);
  const clusters = [
    [-2.1, 0.45, -2.55, 0.95, 0.65, 0.75, bushMat],
    [-1.25, 0.38, -2.35, 0.70, 0.50, 0.65, bushMat],
    [1.8, 0.48, -2.45, 0.92, 0.68, 0.78, bushMat],
    [0.95, 0.35, -2.25, 0.62, 0.46, 0.58, bushMat],
    [-1.55, 0.65, -2.18, 0.22, 0.20, 0.22, blossomLilac],
    [-1.85, 0.58, -2.28, 0.24, 0.22, 0.24, blossomPink],
    [1.22, 0.62, -2.16, 0.22, 0.20, 0.22, blossomPink],
    [1.52, 0.72, -2.32, 0.24, 0.21, 0.24, blossomLilac],
  ];
  for (const [bx, by, bz, sx, sy, sz, mat] of clusters) {
    const b = new T.Mesh(sphere, mat);
    b.position.set(bx, by, bz);
    b.scale.set(sx, sy, sz);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
    bushes.push({ mesh: b, baseX: bx, phase: bx * 1.3 });
  }

  // 6. Floating sunlit golden pollen motes (MeshBasicMaterial + ndSkip = never outlined)
  const motes = [];
  const moteGeo = new T.SphereGeometry(0.016, 8, 6);
  const moteMat = new T.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.78 });
  for (let i = 0; i < 20; i++) {
    const m = new T.Mesh(moteGeo, moteMat);
    m.userData.ndSkip = true;
    const x0 = -1.8 + ((i * 73) % 100) * 0.036;
    const y0 = 0.55 + ((i * 37) % 100) * 0.019;
    const z0 = -1.6 + ((i * 53) % 100) * 0.024;
    m.position.set(x0, y0, z0);
    group.add(m);
    motes.push({ mesh: m, x0, y0, z0, phase: i * 0.9 });
  }

  function update(t) {
    for (const b of bushes) {
      b.mesh.position.x = b.baseX + Math.sin(t * 1.2 + b.phase) * 0.018;
    }
    for (const p of motes) {
      p.mesh.position.x = p.x0 + Math.sin(t * 0.7 + p.phase) * 0.14;
      p.mesh.position.y = p.y0 + Math.cos(t * 0.9 + p.phase) * 0.11;
    }
  }

  return { group, update };
}
