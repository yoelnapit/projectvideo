import * as T from './lib/three.module.js';
import { celestialBody, cloudWash } from './celestial.js';
import { paintedVista } from './ghibli-env.js';

export function buildWorkshop(scene) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  let seed = 71024;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  const makeCanvas = (w, h, fn) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    fn(ctx, w, h);
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = 8;
    return tx;
  };

  const grain = (base, dark, light, wood = false, w = 512, h = 320) => makeCanvas(w, h, (k, W, H) => {
    k.fillStyle = base;
    k.fillRect(0, 0, W, H);
    for (let i = 0; i < 4200; i++) {
      k.fillStyle = i % 3 ? dark : light;
      k.fillRect(rand() * W, rand() * H, (wood ? 10 : 2) + rand() * (wood ? 64 : 3.2), 0.3 + rand() * 1.4);
    }
    if (wood) {
      for (let y = 4; y < H; y += 11) {
        k.strokeStyle = dark;
        k.lineWidth = 0.7;
        const z = rand() * 10;
        k.beginPath();
        k.moveTo(-6, y);
        k.bezierCurveTo(W * 0.25, y + 6, W * 0.6, y - z, W + 8, y + 4);
        k.stroke();
      }
    }
  });

  const repeat = (t, u, v) => {
    const b = t.clone();
    b.wrapS = b.wrapT = T.RepeatWrapping;
    b.repeat.set(u, v);
    b.needsUpdate = true;
    return b;
  };

  // Rich tactile textures (zero flat untextured plastic blocks!)
  const oakTex = grain('#b57748', '#42291c48', '#f0c79e44', true);
  const darkOakTex = grain('#7b4d30', '#2b181052', '#d7a87e3a', true);
  const kraftTex = grain('#c8935d', '#5c3c2038', '#f4d3a63b', true);
  const jadeTex = grain('#3e6865', '#1d36353a', '#a8d1c82b', false);
  const concreteTex = grain('#8a837e', '#46413d34', '#d8d2ca36', false);
  const creamTex = grain('#ddd2be', '#665b4c30', '#fffaf045', false);
  const sageTex = grain('#587067', '#26393232', '#d9ebe232', false);

  const M = (color, roughness = 0.76, opts = {}) => new T.MeshStandardMaterial({ color, roughness, ...opts });
  const mats = {
    oak: M('#fff', 0.64, { map: oakTex }),
    darkOak: M('#fff', 0.72, { map: darkOakTex }),
    kraft: M('#fff', 0.84, { map: kraftTex }),
    jade: M('#fff', 0.88, { map: repeat(jadeTex, 2.2, 1.5) }),
    concrete: M('#fff', 0.91, { map: repeat(concreteTex, 4, 4) }),
    cream: M('#fff', 0.78, { map: creamTex }),
    sage: M('#fff', 0.74, { map: sageTex }),
    slate: M('#3c4452', 0.72),
    dark: M('#2c2832', 0.56),
    mint: M('#54948d', 0.58),
    red: M('#be4c37', 0.66),
    gold: M('#e2a54a', 0.58),
    tape: M('#e7c78f', 0.62),
    brass: M('#b89250', 0.36, { metalness: 0.62 }),
    glass: M('#6ea2be', 0.16, { metalness: 0.25 }),
    ivory: M('#f7eed6', 0.68),
    glowWarm: new T.MeshBasicMaterial({ color: '#ffd996' }),
    glowWindow: new T.MeshBasicMaterial({ color: '#ffeaad' }),
  };

  const g = (p = scene, x = 0, y = 0, z = 0) => {
    const o = new T.Group();
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };

  function softbox(w, h, d, r = 0.008) {
    const geom = new T.BoxGeometry(w, h, d, 3, 3, 3);
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const e = [w / 2, h / 2, d / 2];
    const a = Math.min(r, ...e.map(x => x * 0.96));
    const inside = e.map(x => x - a);
    for (let i = 0; i < pos.count; i++) {
      const q = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const b = q.map((x, j) => Math.max(-inside[j], Math.min(inside[j], x)));
      const u = V(...q).sub(V(...b));
      if (u.lengthSq() > 1e-10) {
        u.normalize();
        pos.setXYZ(i, b[0] + a * u.x, b[1] + a * u.y, b[2] + a * u.z);
        norm.setXYZ(i, u.x, u.y, u.z);
      }
    }
    return geom;
  }

  const add = (geom, mat, x, y, z, p = scene, cast = true) => {
    const m = new T.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    p.add(m);
    return m;
  };
  const bx = (w, h, d, mat, x, y, z, p = scene, r = 0.008, cast = true) =>
    add(r ? softbox(w, h, d, r) : new T.BoxGeometry(w, h, d), mat, x, y, z, p, cast);
  const cy = (rt, rb, h, mat, x, y, z, p = scene, seg = 28, cast = true) =>
    add(new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, p, cast);
  const ring = (r, w, mat, x, y, z, p = scene, seg = 40) =>
    add(new T.TorusGeometry(r, w, 8, seg), mat, x, y, z, p, true);
  const ell = (dims, mat, x, y, z, p = scene, seg = 20, cast = true) => {
    const o = add(new T.SphereGeometry(1, seg, 14), mat, x, y, z, p, cast);
    o.scale.set(...dims);
    return o;
  };
  const segment = (a, b, r, mat, p = scene) => {
    const av = V(...a), bv = V(...b), d = bv.clone().sub(av);
    const o = cy(r, r, d.length(), mat, (av.x + bv.x) / 2, (av.y + bv.y) / 2, (av.z + bv.z) / 2, p, 10);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return o;
  };

  // --- Root group ---
  const root = g(scene);

  // --- Exterior Sky Domes (Golden Morning / Afternoon / Sunset / Starry Indigo Night) ---
  const makeSkyTex = (colors, stars = false, dayClouds = true) => makeCanvas(1280, 960, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    colors.forEach(([stop, col]) => gr.addColorStop(stop, col));
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    if (stars) {
      for (let i = 0; i < 650; i++) {
        c.globalAlpha = 0.25 + rand() * 0.72;
        c.fillStyle = '#fff9df';
        c.beginPath();
        c.arc(rand() * w, rand() * h * 0.72, 0.7 + rand() * 1.5, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    cloudWash(c, w, h, dayClouds);
  });

  const skyMorning = add(new T.PlaneGeometry(96, 30), new T.MeshBasicMaterial({ map: makeSkyTex([[0, '#4f8ec7'], [0.45, '#a8d6eb'], [0.76, '#f9dfc0'], [1, '#ffe9c8']], false, true), side: T.DoubleSide }), 0, 5.2, -13.5, root, false);
  skyMorning.userData.sky = true; skyMorning.userData.ndSkip = true;

  const skyDusk = add(new T.PlaneGeometry(96, 30), new T.MeshBasicMaterial({ map: makeSkyTex([[0, '#2c3d72'], [0.42, '#8b5d86'], [0.74, '#e69473'], [1, '#ffc88c']], false, true), side: T.DoubleSide }), 0, 5.2, -13.45, root, false);
  skyDusk.userData.sky = true; skyDusk.userData.ndSkip = true; skyDusk.visible = false;

  const skyNight = add(new T.PlaneGeometry(96, 30), new T.MeshBasicMaterial({ map: makeSkyTex([[0, '#070e29'], [0.48, '#172957'], [0.82, '#3a4b7b'], [1, '#5d6082']], true, false), side: T.DoubleSide }), 0, 5.2, -13.4, root, false);
  skyNight.userData.sky = true; skyNight.userData.ndSkip = true; skyNight.visible = false;

  // Painterly distant hills behind neighborhood houses
  const vistaDay = paintedVista({ mood: 'golden', width: 22, height: 4.5, seed: 421 });
  vistaDay.position.set(0, -0.35, -11.4);
  root.add(vistaDay);
  const vistaNight = paintedVista({ mood: 'night', width: 22, height: 4.5, seed: 421 });
  vistaNight.position.set(0, -0.35, -11.35);
  vistaNight.visible = false;
  root.add(vistaNight);

  // Luminous Moon framed high & clean above the rooflines through the open garage door!
  const moon = celestialBody(root, { position: [0.45, 2.75, -9.2], radius: 0.78 });
  moon.visible = false;

  // --- Exterior Neighborhood & Garden Walkway ---
  bx(20, 0.14, 10, mats.concrete, 0, -0.075, -7.2, root, 0, false);
  // Warm stone stepping walkway
  for (let i = 0; i < 6; i++) {
    bx(1.88, 0.036, 0.72, mats.cream, 0, -0.015, -2.92 - i * 0.80, root, 0.016, false);
  }
  // Low timber garden borders, lush rounded bushes, bollard lamps, neighboring gabled houses
  const bushColors = ['#2d5e50', '#3d7258', '#4f8054'];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = -2.75 - i * 0.56;
      bx(0.09, 0.54, 0.48, mats.darkOak, s * 1.24, 0.27, z, root, 0.02);
      ell([0.46, 0.30 + 0.12 * Math.sin(i * 1.7), 0.44], M(bushColors[i % 3], 0.86), s * 1.62, 0.44, z, root, 16);
      if (i % 2 === 0) {
        ell([0.055, 0.055, 0.055], M(i % 4 ? '#f2a57c' : '#ffe39a', 0.6), s * 1.38, 0.62, z + 0.12, root, 10);
      }
    }
    // Garden bollard lamp
    cy(0.032, 0.038, 0.64, mats.dark, s * 1.12, 0.32, -3.55, root, 14);
    ell([0.075, 0.10, 0.075], mats.glowWarm, s * 1.12, 0.68, -3.55, root, 14, false);
    const gl = new T.PointLight(0xffb566, 0.6, 2.6, 1.8);
    gl.position.set(s * 1.12, 0.68, -3.55);
    root.add(gl);

    // Neighbor house with pitched gable roof & lit windows
    bx(3.2, 1.8, 1.7, M('#3d4e66', 0.86), s * 2.55, 0.9, -8.5, root, 0.03);
    bx(3.45, 0.24, 2.0, M('#5c383d', 0.84), s * 2.55, 1.9, -8.5, root, 0.02);
    for (let k = 0; k < 3; k++) {
      bx(0.24, 0.36, 0.03, mats.glowWindow, s * (1.42 + k * 0.42), 1.08, -7.64, root, 0.005, false);
    }
  }

  // --- Garage Floor, Walls, Framing, Windows, Rolling Door ---
  bx(7.2, 0.12, 7.6, mats.concrete, 0, -0.06, 0.9, root, 0, false);
  // Subtle concrete floor expansion seams
  for (let i = -2; i <= 5; i++) {
    bx(6.4, 0.002, 0.012, mats.dark, 0, 0.001, i * 0.78, root, 0, false);
  }
  for (let i = -3; i <= 3; i++) {
    bx(0.012, 0.002, 6.8, mats.dark, i * 0.92, 0.001, 0.8, root, 0, false);
  }

  // Front facade walls flanking the garage doorway (x in [-1.05, 1.05])
  for (const s of [-1, 1]) {
    bx(2.05, 3.25, 0.18, mats.jade, s * 2.08, 1.62, -2.35, root, 0.01);
    bx(0.14, 2.95, 0.20, mats.oak, s * 1.05, 1.47, -2.32, root, 0.014);
    // Framed mullion window looking out onto the garden/sky
    const wx = s * 1.96;
    bx(1.06, 1.12, 0.04, mats.glowWindow, wx, 1.88, -2.26, root, 0.004, false);
    for (const dx of [-0.53, 0, 0.53]) bx(0.055, 1.20, 0.075, mats.darkOak, wx + dx, 1.88, -2.22, root, 0.008);
    for (const dy of [-0.58, 0, 0.58]) bx(1.12, 0.055, 0.075, mats.darkOak, wx, 1.88 + dy, -2.22, root, 0.008);
    bx(1.26, 0.06, 0.22, mats.oak, wx, 1.27, -2.18, root, 0.01);
    // Potted plant on window sill
    const pPot = g(root, wx - s * 0.26, 1.30, -2.17);
    cy(0.085, 0.068, 0.14, mats.red, 0, 0.07, 0, pPot, 20);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.45;
      const dx = Math.cos(a) * 0.09, dz = Math.sin(a) * 0.09, dy = 0.22 + rand() * 0.12;
      segment([0, 0.12, 0], [dx, dy, dz], 0.003, M('#6d9152'), pPot);
      const leaf = ell([0.028, 0.008, 0.078], M(i % 2 ? '#4d7a47' : '#7ea259', 0.8), dx, dy, dz, pPot, 10);
      leaf.quaternion.setFromUnitVectors(V(0, 0, 1), V(dx, dy - 0.16, dz).normalize());
    }
  }
  bx(5.6, 0.22, 0.22, mats.darkOak, 0, 2.94, -2.32, root, 0.014);

  // Rolling garage door (slides smoothly up at morning reveal)
  const door = g(root, 0, 0, -2.24);
  for (let i = 0; i < 12; i++) {
    bx(2.06, 0.225, 0.085, mats.sage, 0, 0.118 + i * 0.236, 0, door, 0.016);
  }
  bx(0.36, 0.042, 0.06, mats.dark, 0, 0.16, 0.06, door, 0.008);

  // Side walls with oak studs & overhead ceiling rafters
  for (const s of [-1, 1]) {
    bx(0.14, 3.25, 6.6, mats.jade, s * 2.86, 1.62, 0.85, root, 0.01);
    for (let j = 0; j < 6; j++) {
      const z = -2.14 + j * 1.12;
      bx(0.14, 3.05, 0.14, mats.darkOak, s * 2.72, 1.52, z, root, 0.012);
      bx(0.10, 0.24, 1.12, mats.darkOak, s * 2.76, 0.12, z + 0.56, root, 0.008);
      if (s === 1) bx(5.5, 0.18, 0.16, mats.darkOak, 0, 3.02, z, root, 0.012);
    }
  }
  bx(6.0, 0.14, 6.8, mats.darkOak, 0, 3.18, 0.85, root, 0, false);

  // Back wall with framed wainscoting & dual wooden storage shelves with colorful paint jars
  bx(5.9, 3.25, 0.14, mats.jade, 0, 1.62, 4.02, root, 0.01);
  for (let i = 0; i < 13; i++) {
    bx(0.032, 3.0, 0.035, mats.darkOak, -2.55 + i * 0.425, 1.5, 3.94, root, 0.004);
  }
  const jarColors = [mats.mint, mats.red, mats.ivory, mats.gold, mats.sage];
  for (let j = 0; j < 2; j++) {
    const y = 1.42 + j * 0.62;
    bx(4.8, 0.06, 0.44, mats.oak, 0, y, 3.70, root, 0.01);
    for (let i = 0; i < 14; i++) {
      const x = -2.12 + i * 0.325;
      const h = 0.18 + rand() * 0.17;
      cy(0.095, 0.098, h, jarColors[(i + j * 2) % jarColors.length], x, y + 0.03 + h / 2, 3.70, root, 18);
      cy(0.100, 0.100, 0.022, mats.dark, x, y + 0.04 + h, 3.70, root, 18);
      cy(0.098, 0.098, 0.072, mats.cream, x, y + 0.11, 3.70, root, 18);
    }
  }

  // --- Overhead Enamel Workshop Pendant Lamp ---
  const pendant = g(root, -0.84, 2.30, 1.32);
  cy(0.009, 0.009, 0.80, mats.dark, 0, 0.40, 0, pendant, 12);
  add(new T.CylinderGeometry(0.085, 0.30, 0.17, 28), mats.sage, 0, -0.02, 0, pendant, true);
  ell([0.072, 0.068, 0.072], mats.glowWarm, 0, -0.10, 0, pendant, 16, false);
  const workLight = new T.PointLight(0xffcb84, 0, 4.6, 1.5);
  workLight.position.set(0, -0.22, 0);
  pendant.add(workLight);

  // --- Leaning Shoe Rack + Loose Red Shoe (Episode 01 Continuity!) ---
  const rack = g(root, 0.62, 0, 0.22);
  const makeShoe = (parent, x, y, z, color) => {
    const q = g(parent, x, y, z);
    bx(0.145, 0.042, 0.31, mats.ivory, 0, 0.021, 0, q, 0.014);
    bx(0.135, 0.095, 0.295, color, 0, 0.076, 0, q, 0.024);
    bx(0.132, 0.095, 0.16, color, 0, 0.122, -0.058, q, 0.020);
    for (let i = 0; i < 3; i++) bx(0.096, 0.012, 0.014, mats.ivory, 0, 0.136 - i * 0.006, i * 0.032, q, 0.004);
    return q;
  };
  bx(0.046, 0.56, 0.35, mats.darkOak, -0.495, 0.28, 0, rack, 0.01);
  bx(0.046, 0.378, 0.35, mats.darkOak, 0.495, 0.189, 0, rack, 0.01);
  for (const y of [0.165, 0.465]) {
    const shelf = bx(1.12, 0.040, 0.39, mats.oak, 0, y, 0, rack, 0.008);
    shelf.rotation.z = -0.183;
    for (let i = 0; i < 4; i++) {
      const sx = -0.36 + i * 0.19;
      const sh = makeShoe(rack, sx, y + 0.022 - 0.185 * sx, 0, y < 0.3 ? mats.dark : i < 2 ? mats.sage : mats.red);
      sh.rotation.z = -0.183;
    }
  }
  const looseShoe = makeShoe(root, 0.99, 0.415, 0.23, mats.red);
  looseShoe.rotation.z = -0.184;

  // --- Detailed Corrugated Cardboard Carton Helper ---
  const carton = (parent, x, y, z, d) => {
    const q = g(parent, x, y, z);
    bx(d, 0.78 * d, 0.83 * d, mats.kraft, 0, 0, 0, q, 0.012);
    bx(d * 0.18, 0.006, 0.835 * d, mats.tape, 0, 0.392 * d, 0, q, 0.002);
    bx(d * 0.18, 0.28 * d, 0.008, mats.tape, 0, 0.25 * d, 0.418 * d, q, 0.002);
    // Crisp shipping label with barcode lines
    bx(d * 0.32, d * 0.20, 0.006, mats.ivory, -0.21 * d, -0.09 * d, 0.419 * d, q, 0.002);
    for (let i = 0; i < 7; i++) {
      bx(0.008 * d, 0.10 * d, 0.005, mats.dark, (-0.31 + i * 0.032) * d, -0.09 * d, 0.424 * d, q, 0.001);
    }
    return q;
  };

  // Clutter piles across garage (cleared cleanly during Act 2 montage!)
  const clutter = [];
  for (let i = 0; i < 14; i++) {
    const x = (i % 2 ? 1 : -1) * (1.42 + rand() * 0.62);
    const y = 0.23 + Math.floor(i / 6) * 0.46;
    const z = -1.42 + 0.64 * (Math.floor(i / 2) % 3);
    const b = carton(root, x, y, z, 0.56);
    b.rotation.y = (rand() - 0.5) * 0.26;
    clutter.push(b);
  }
  const piles = [];
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) {
        const q = carton(root, s * (1.64 - 0.56 * (j % 2)), 0.225 + i * 0.452, 0.90 + 0.56 * j, 0.58);
        q.rotation.y = 0.10 * Math.sin(i + j);
        piles.push(q);
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const q = carton(root, s * 0.52, 0.235 + i * 0.466, 1.15 + 0.12 * s, 0.59);
      q.rotation.y = 0.20 * s * Math.cos(i + 0.4);
      piles.push(q);
    }
  }

  // Old tires + leaning scrap wood planks for authentic garage detail
  const junkProps = [];
  for (let j = 0; j < 3; j++) {
    const tr = ring(0.28, 0.082, mats.dark, 1.98, 0.08 + j * 0.165, -0.32, root, 28);
    tr.rotation.x = Math.PI / 2;
    junkProps.push(tr);
  }
  for (let i = 0; i < 4; i++) {
    const pl = bx(0.13, 1.72, 0.06, i % 2 ? mats.oak : mats.darkOak, -1.48 + i * 0.11, 0.85, -1.82, root, 0.008);
    pl.rotation.z = 0.16;
    junkProps.push(pl);
  }

  // Sorting island + hero clutter items (small box, vintage broken fan, coiled cable)
  const island = g(root, -0.54, 0, -1.04);
  bx(0.82, 0.68, 0.52, mats.kraft, 0, 0.34, 0, island, 0.012);
  bx(0.76, 0.012, 0.48, mats.darkOak, 0, 0.685, 0, island, 0.004);
  for (const s of [-1, 1]) {
    const flap = bx(0.20, 0.016, 0.52, mats.kraft, s * 0.47, 0.74, 0, island, 0.004);
    flap.rotation.z = s * 0.72;
  }
  const smallBox = carton(island, 0, 0.79, 0, 0.28);
  const bigBox = carton(root, 0, 0.20, -0.62, 0.46);

  const fan = g(island, 0, 0.88, -0.04);
  cy(0.125, 0.135, 0.036, mats.mint, 0, -0.17, 0, fan, 24);
  bx(0.056, 0.16, 0.056, mats.mint, 0, -0.08, 0, fan, 0.010);
  for (let j = 1; j <= 4; j++) ring(j * 0.046, 0.0055, mats.dark, 0, 0, 0.046, fan, 28);
  for (let j = 0; j < 10; j++) {
    const bar = bx(0.007, 0.365, 0.006, mats.dark, 0, 0, 0.05, fan, 0.002);
    bar.rotation.z = j * Math.PI / 10;
  }
  for (let j = 0; j < 3; j++) {
    const bGrp = g(fan);
    bGrp.rotation.z = j * (Math.PI * 2 / 3) + 0.2;
    ell([0.042, 0.086, 0.014], j === 1 ? mats.red : mats.mint, 0, 0.088, 0, bGrp, 14);
  }
  ell([0.038, 0.038, 0.018], mats.brass, 0, 0, 0.056, fan, 14);

  const cable = g(island, 0, 0.82, -0.04);
  for (let j = 0; j < 5; j++) {
    const loop = ring(0.116, 0.011, mats.dark, 0, 0, j * 0.015, cable, 32);
    loop.rotation.y = 0.22 * Math.sin(j * 1.1);
  }
  for (const s of [-1, 1]) {
    bx(0.018, 0.145, 0.018, mats.dark, s * 0.125, 0.068, 0.036, cable, 0.004);
    bx(0.044, 0.050, 0.032, mats.oak, s * 0.125, 0.142, 0.036, cable, 0.008);
    for (const k of [-1, 1]) bx(0.006, 0.028, 0.007, mats.brass, s * 0.125 + k * 0.011, 0.178, 0.036, cable, 0.002);
  }

  // --- Broom & Dustpan + Dust Flecks ---
  const broom = g(root, 0.42, 0, -0.89);
  cy(0.018, 0.020, 1.44, mats.oak, 0, 0.85, 0, broom, 16);
  cy(0.024, 0.024, 0.095, mats.mint, 0, 1.54, 0, broom, 16);
  bx(0.46, 0.064, 0.125, mats.mint, 0, 0.155, 0, broom, 0.016);
  for (let j = 0; j < 26; j++) {
    const br = bx(0.016, 0.132, 0.104, j % 3 ? mats.gold : mats.oak, (j - 12.5) * 0.016, 0.067, 0, broom, 0.003);
    br.rotation.z = -(j - 12.5) * 0.006;
  }

  const dustpan = g(root, 0.58, 0, -0.72);
  bx(0.32, 0.022, 0.28, mats.mint, 0, 0.011, 0, dustpan, 0.006);
  bx(0.030, 0.095, 0.28, mats.mint, 0.145, 0.060, 0, dustpan, 0.006);
  cy(0.018, 0.018, 0.82, mats.darkOak, 0.145, 0.46, 0, dustpan, 14);

  const dust = Array.from({ length: 34 }, () => {
    const d = ell([0.012 + rand() * 0.012, 0.007, 0.014], rand() < 0.5 ? mats.oak : mats.dark, 0, 0.008, 0, root, 8);
    return d;
  });

  // --- Hero Oak Workbench (with ONE short leg + yellow wooden shim!) ---
  const work = g(root, -0.84, 0, 1.32);
  bx(1.56, 0.082, 0.72, mats.oak, 0, 0.764, 0, work, 0.016);
  bx(1.40, 0.115, 0.056, mats.sage, 0, 0.665, 0.26, work, 0.008);
  bx(1.40, 0.115, 0.056, mats.sage, 0, 0.665, -0.26, work, 0.008);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const shortLeg = s === 1 && k === 1;
      const h = shortLeg ? 0.676 : 0.723;
      const legBottom = shortLeg ? 0.047 : 0;
      bx(0.094, h, 0.096, mats.sage, 0.66 * s, legBottom + h / 2, k * 0.26, work, 0.010);
      bx(0.102, 0.014, 0.104, mats.brass, 0.66 * s, legBottom + 0.008, k * 0.26, work, 0.004);
    }
  }
  const shim = bx(0.165, 0.047, 0.165, mats.gold, -0.18, 0.0235, 1.58, root, 0.008);

  // --- Open Sketch Notebook with Crisp Blueprint CanvasTexture ---
  const book = g(work, -0.34, 0.812, 0.02);
  bx(0.54, 0.018, 0.36, mats.red, 0, 0, 0, book, 0.007);
  const bpTex = makeCanvas(1024, 680, (c, w, h) => {
    c.fillStyle = '#fff5dc';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#6da39738';
    c.lineWidth = 2;
    for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#503b31';
    c.fillRect(w / 2 - 3, 0, 6, h);
    c.font = 'bold 40px Georgia';
    c.fillText('PROJECT LUNA', 58, 96);
    c.font = '26px Georgia';
    c.fillStyle = '#316b68';
    c.fillText('DAY 02 — WORKBENCH', 58, 138);
    // Orbital Earth -> Moon diagram
    c.strokeStyle = '#2d5c7c';
    c.lineWidth = 5;
    c.beginPath(); c.arc(178, 405, 86, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#68a4c2'; c.fill();
    c.setLineDash([12, 12]);
    c.strokeStyle = '#bd563c';
    c.beginPath(); c.ellipse(275, 360, 185, 82, -0.45, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(410, 265, 34, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#f5da93'; c.fill();
    // Rocket sketch on right page
    c.save();
    c.translate(765, 315);
    c.rotate(0.18);
    c.strokeStyle = '#3d2d28';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, -195);
    c.quadraticCurveTo(-110, -70, -68, 130);
    c.lineTo(-118, 195);
    c.lineTo(0, 152);
    c.lineTo(118, 195);
    c.lineTo(68, 130);
    c.quadraticCurveTo(110, -70, 0, -195);
    c.closePath();
    c.stroke();
    c.fillStyle = '#be4c37';
    c.fillRect(-70, 68, 140, 26);
    c.beginPath(); c.arc(0, -30, 38, 0, Math.PI * 2); c.fillStyle = '#6fa2be'; c.fill(); c.stroke();
    c.restore();
    c.fillStyle = '#503b31';
    c.font = 'bold 28px Georgia';
    c.fillText('01 / CONCEPT', 620, 622);
  });
  const pages = add(new T.PlaneGeometry(0.51, 0.34), new T.MeshStandardMaterial({ map: bpTex, roughness: 0.78 }), 0, 0.011, 0, book, false);
  pages.rotation.x = -Math.PI / 2;
  const bookLid = g(book, -0.27, 0.014, 0);
  bx(0.54, 0.010, 0.36, mats.red, 0.27, 0, 0, bookLid, 0.005);

  // --- Pencil Cup & Supplies ---
  const supplies = g(work, 0.52, 0.805, -0.17);
  cy(0.068, 0.064, 0.155, mats.mint, 0, 0.077, 0, supplies, 24);
  for (let j = 0; j < 7; j++) {
    const pencil = cy(0.007, 0.007, 0.25 + rand() * 0.09, j % 2 ? mats.gold : mats.red, 0.013 * (j - 3), 0.155, 0.025 * Math.cos(j), supplies, 10);
    pencil.rotation.z = (3 - j) * 0.095;
  }
  const sheet = bx(0.38, 0.006, 0.27, mats.kraft, 0.22, 0.808, 0.01, work, 0.002);

  // --- Crafted Cardboard Rocket Model ---
  const rocket = g(work, 0.19, 0.805, 0);
  const tube = cy(0.074, 0.074, 0.235, mats.kraft, 0, 0.118, 0, rocket, 32);
  const nose = add(new T.ConeGeometry(0.080, 0.125, 32), mats.red, 0, 0.295, 0, rocket, true);
  const fins = [];
  for (let j = 0; j < 3; j++) {
    const fg = g(rocket);
    fg.rotation.y = j * (Math.PI * 2 / 3);
    const sh = new T.Shape();
    sh.moveTo(0.064, 0);
    sh.lineTo(0.132, 0);
    sh.lineTo(0.070, 0.126);
    sh.closePath();
    const fin = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), mats.darkOak);
    fin.castShadow = true;
    fin.receiveShadow = true;
    fg.add(fin);
    fins.push(fin);
  }
  const trim = g(rocket);
  cy(0.076, 0.076, 0.024, mats.red, 0, 0.072, 0, trim, 32);
  ring(0.027, 0.006, mats.ivory, 0, 0.165, 0.075, trim, 28);
  ell([0.025, 0.025, 0.006], mats.glass, 0, 0.165, 0.073, trim, 18);

  // Floating warm sunbeam dust motes
  const motes = Array.from({ length: 48 }, () => {
    const m = ell([0.004, 0.004, 0.004], mats.glowWarm, rand() * 3.8 - 1.9, rand() * 2.2 + 0.3, rand() * 3.2 - 1.4, root, 6, false);
    m.userData.baseY = m.position.y;
    return m;
  });

  return {
    root, skyMorning, skyDusk, skyNight, vistaDay, vistaNight, moon,
    door, rack, looseShoe, clutter, piles, junkProps, island, smallBox, bigBox, fan, cable,
    broom, dustpan, dust, work, shim, book, bookLid, supplies, sheet, rocket, tube, nose, fins, trim,
    workLight, motes,
  };
}
