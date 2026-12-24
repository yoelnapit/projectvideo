/**
 * Reusable procedural, zero-history GLSL atmospheric VFX for ProjectVideo.
 * All meshes tag `userData.sky = true` & `userData.vfx = true` so `finish.js`
 * and `animeOutline` skip them cleanly.
 *
 * Exports:
 *  - createRain(options): single-draw slanted rain streaks + optional ground ripples
 *  - createDustMotes(options): single-draw drifting dust motes for lamp/window light
 *  - createLightShaft(options): soft additive volumetric light cone/beam
 */
import * as T from './lib/three.module.js';

function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Single-draw batched rain streaks wrapping deterministically around an anchor center,
 * plus optional expanding concentric splash rings on `floorY`.
 */
export function createRain(options = {}) {
  const {
    count = 260,
    area = [8, 6, 8],
    floorY = 0,
    speed = 7.8,
    streakLength = 0.34,
    streakWidth = 0.0048,
    wind = [0.65, 0, 0.25],
    color = 0xbcd0e8,
    opacity = 0.36,
    ripples = true,
    rippleCount = 48,
    rippleRadius = 0.16,
    seed = 3.1,
  } = options;

  const group = new T.Group();
  group.name = 'vfxRain';
  group.userData.sky = true;
  group.userData.vfx = true;

  // Batched quads oriented laterally toward camera around streak direction
  const verts = count * 4;
  const basePos = new Float32Array(verts * 3);
  const dirs = new Float32Array(verts * 3);
  const sides = new Float32Array(verts);
  const ends = new Float32Array(verts);
  const speeds = new Float32Array(verts);
  const phases = new Float32Array(verts);
  const indices = new Uint16Array(count * 6);

  const [ax, ay, az] = area;
  const wLen = Math.hypot(wind[0], -speed, wind[2]) || 1;
  const dx = wind[0] / wLen;
  const dy = -speed / wLen;
  const dz = wind[2] / wLen;

  for (let i = 0; i < count; i++) {
    const s = seed + i * 2.317;
    const x = (hash1(s) - 0.5) * ax;
    const y = hash1(s + 1.7) * ay;
    const z = (hash1(s + 3.9) - 0.5) * az;
    const sp = speed * (0.82 + hash1(s + 5.1) * 0.42);
    const ph = hash1(s + 7.3);

    const cDef = [[-1, 0], [1, 0], [1, 1], [-1, 1]];
    for (let c = 0; c < 4; c++) {
      const k = i * 4 + c;
      basePos[k * 3] = x;
      basePos[k * 3 + 1] = y;
      basePos[k * 3 + 2] = z;
      dirs[k * 3] = dx;
      dirs[k * 3 + 1] = dy;
      dirs[k * 3 + 2] = dz;
      sides[k] = cDef[c][0];
      ends[k] = cDef[c][1];
      speeds[k] = sp;
      phases[k] = ph;
    }
    const v0 = i * 4;
    const idx = i * 6;
    indices[idx] = v0;
    indices[idx + 1] = v0 + 1;
    indices[idx + 2] = v0 + 2;
    indices[idx + 3] = v0;
    indices[idx + 4] = v0 + 2;
    indices[idx + 5] = v0 + 3;
  }

  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.BufferAttribute(basePos, 3));
  rainGeo.setAttribute('aDir', new T.BufferAttribute(dirs, 3));
  rainGeo.setAttribute('aSide', new T.BufferAttribute(sides, 1));
  rainGeo.setAttribute('aEnd', new T.BufferAttribute(ends, 1));
  rainGeo.setAttribute('aSpeed', new T.BufferAttribute(speeds, 1));
  rainGeo.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
  rainGeo.setIndex(new T.BufferAttribute(indices, 1));

  const rainMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new T.Vector3(0, 0, 0) },
      uArea: { value: new T.Vector3(ax, ay, az) },
      uFloorY: { value: floorY },
      uLength: { value: streakLength },
      uWidth: { value: streakWidth },
      uWind: { value: new T.Vector3(wind[0], wind[1], wind[2]) },
      uColor: { value: new T.Color(color) },
      uOpacity: { value: opacity },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute float aSide;
      attribute float aEnd;
      attribute float aSpeed;
      attribute float aPhase;
      uniform float uTime, uFloorY, uLength, uWidth;
      uniform vec3 uCenter, uArea, uWind;
      varying float vEnd;
      varying float vAlpha;
      void main() {
        float yLocal = mod(position.y - uTime * aSpeed + aPhase * uArea.y, uArea.y);
        float driftT = (uArea.y - yLocal) / max(aSpeed, 0.1);
        float xLocal = mod(position.x + uWind.x * driftT + uArea.x * 0.5, uArea.x) - uArea.x * 0.5;
        float zLocal = mod(position.z + uWind.z * driftT + uArea.z * 0.5, uArea.z) - uArea.z * 0.5;
        vec3 p = vec3(uCenter.x + xLocal, uFloorY + yLocal, uCenter.z + zLocal);
        vec3 streakPos = p + aDir * (aEnd * uLength);
        vec3 toCam = normalize(cameraPosition - streakPos);
        vec3 sideVec = cross(aDir, toCam);
        float sl = length(sideVec);
        sideVec = sl > 1e-4 ? sideVec / sl : vec3(1.0, 0.0, 0.0);
        streakPos += sideVec * (aSide * uWidth);
        vEnd = aEnd;
        float hFade = smoothstep(0.0, 0.35, yLocal) * smoothstep(uArea.y, uArea.y - 0.65, yLocal);
        vAlpha = hFade;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(streakPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity, uIntensity;
      varying float vEnd;
      varying float vAlpha;
      void main() {
        float taper = smoothstep(0.0, 0.25, vEnd) * (1.0 - smoothstep(0.55, 1.0, vEnd));
        float a = taper * vAlpha * uOpacity * uIntensity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const rainMesh = new T.Mesh(rainGeo, rainMat);
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 11;
  rainMesh.userData.sky = true;
  rainMesh.userData.vfx = true;
  group.add(rainMesh);

  let rippleGeo = null;
  let rippleMat = null;
  if (ripples && rippleCount > 0) {
    const rVerts = rippleCount * 4;
    const rPos = new Float32Array(rVerts * 3);
    const rUv = new Float32Array(rVerts * 2);
    const rPhase = new Float32Array(rVerts);
    const rIdx = new Uint16Array(rippleCount * 6);
    const qUv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < rippleCount; i++) {
      const s = seed + 41.3 + i * 3.17;
      const rx = (hash1(s) - 0.5) * ax * 0.72;
      const rz = (hash1(s + 2.3) - 0.5) * az * 0.72;
      const ph = hash1(s + 5.7);
      for (let c = 0; c < 4; c++) {
        const k = i * 4 + c;
        rPos[k * 3] = rx;
        rPos[k * 3 + 1] = floorY + 0.004;
        rPos[k * 3 + 2] = rz;
        rUv[k * 2] = qUv[c][0];
        rUv[k * 2 + 1] = qUv[c][1];
        rPhase[k] = ph;
      }
      const v0 = i * 4;
      const j = i * 6;
      rIdx[j] = v0; rIdx[j + 1] = v0 + 1; rIdx[j + 2] = v0 + 2;
      rIdx[j + 3] = v0; rIdx[j + 4] = v0 + 2; rIdx[j + 5] = v0 + 3;
    }
    rippleGeo = new T.BufferGeometry();
    rippleGeo.setAttribute('position', new T.BufferAttribute(rPos, 3));
    rippleGeo.setAttribute('uv', new T.BufferAttribute(rUv, 2));
    rippleGeo.setAttribute('aPhase', new T.BufferAttribute(rPhase, 1));
    rippleGeo.setIndex(new T.BufferAttribute(rIdx, 1));

    rippleMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new T.Vector3(0, 0, 0) },
        uFloorY: { value: floorY },
        uRadius: { value: rippleRadius },
        uColor: { value: new T.Color(color) },
        uOpacity: { value: opacity * 0.85 },
        uIntensity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime, uFloorY, uRadius;
        uniform vec3 uCenter;
        varying vec2 vUv;
        varying float vAge;
        void main() {
          float age = fract(uTime * 1.15 + aPhase);
          vAge = age;
          vUv = uv;
          vec2 local = (uv - 0.5) * 2.0 * uRadius * (0.2 + age * 0.9);
          vec3 wp = vec3(uCenter.x + position.x + local.x, uFloorY + 0.004, uCenter.z + position.z + local.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity, uIntensity;
        varying vec2 vUv;
        varying float vAge;
        void main() {
          float d = length(vUv * 2.0 - 1.0);
          float ring = smoothstep(0.58, 0.72, d) * (1.0 - smoothstep(0.78, 0.96, d));
          float fade = (1.0 - vAge) * smoothstep(0.0, 0.08, vAge);
          float a = ring * fade * uOpacity * uIntensity;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    const rMesh = new T.Mesh(rippleGeo, rippleMat);
    rMesh.frustumCulled = false;
    rMesh.renderOrder = 8;
    rMesh.userData.sky = true;
    rMesh.userData.vfx = true;
    group.add(rMesh);
  }

  return {
    group,
    count,
    update(seconds, opts = {}) {
      const intensity = opts.intensity ?? 1;
      const active = opts.active !== false && intensity > 0.002;
      group.visible = active;
      if (!active) return;
      rainMat.uniforms.uTime.value = seconds;
      rainMat.uniforms.uIntensity.value = intensity;
      if (opts.center) {
        rainMat.uniforms.uCenter.value.set(opts.center.x ?? opts.center[0] ?? 0, 0, opts.center.z ?? opts.center[2] ?? 0);
      }
      if (rippleMat) {
        rippleMat.uniforms.uTime.value = seconds;
        rippleMat.uniforms.uIntensity.value = intensity;
        if (opts.center) {
          rippleMat.uniforms.uCenter.value.set(opts.center.x ?? opts.center[0] ?? 0, 0, opts.center.z ?? opts.center[2] ?? 0);
        }
      }
    },
    dispose() {
      rainGeo.dispose();
      rainMat.dispose();
      if (rippleGeo) rippleGeo.dispose();
      if (rippleMat) rippleMat.dispose();
    },
  };
}

/**
 * Soft drifting dust motes for desk lamps, cafe windows, hallways, or moonlight.
 * Pure function of `seconds`, zero frame-order history.
 */
export function createDustMotes(options = {}) {
  const {
    count = 64,
    center = [0, 1.4, 0],
    radius = [2.4, 1.6, 2.4],
    size = 0.018,
    color = 0xffe4b8,
    opacity = 0.48,
    speed = 0.25,
    seed = 5.5,
  } = options;

  const verts = count * 4;
  const pos = new Float32Array(verts * 3);
  const corners = new Float32Array(verts * 2);
  const uvs = new Float32Array(verts * 2);
  const seeds = new Float32Array(verts);
  const sizes = new Float32Array(verts);
  const idx = new Uint16Array(count * 6);

  const cDef = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const uvDef = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const cx = center.x ?? center[0] ?? 0;
  const cy = center.y ?? center[1] ?? 1.4;
  const cz = center.z ?? center[2] ?? 0;

  for (let i = 0; i < count; i++) {
    const s = seed + i * 1.91;
    const x = cx + (hash1(s) - 0.5) * radius[0] * 2;
    const y = cy + (hash1(s + 1.3) - 0.5) * radius[1] * 2;
    const z = cz + (hash1(s + 2.7) - 0.5) * radius[2] * 2;
    const sz = size * (0.55 + hash1(s + 4.1) * 0.95);
    const pSeed = hash1(s + 6.3) * 6.28318;
    for (let c = 0; c < 4; c++) {
      const k = i * 4 + c;
      pos[k * 3] = x;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = z;
      corners[k * 2] = cDef[c][0];
      corners[k * 2 + 1] = cDef[c][1];
      uvs[k * 2] = uvDef[c][0];
      uvs[k * 2 + 1] = uvDef[c][1];
      seeds[k] = pSeed;
      sizes[k] = sz;
    }
    const v0 = i * 4;
    const j = i * 6;
    idx[j] = v0; idx[j + 1] = v0 + 1; idx[j + 2] = v0 + 2;
    idx[j + 3] = v0; idx[j + 4] = v0 + 2; idx[j + 5] = v0 + 3;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new T.BufferAttribute(corners, 2));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setIndex(new T.BufferAttribute(idx, 1));

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uColor: { value: new T.Color(color) },
      uOpacity: { value: opacity },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime, uSpeed;
      varying vec2 vUv;
      varying float vTwinkle;
      void main() {
        vUv = uv;
        float t = uTime * uSpeed;
        vec3 drift = vec3(
          sin(t * 1.3 + aSeed) * 0.14,
          sin(t * 0.85 + aSeed * 1.7) * 0.11 + cos(t * 0.4 + aSeed) * 0.05,
          cos(t * 1.1 + aSeed * 0.9) * 0.14
        );
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = position + drift + right * (aCorner.x * aSize) + up * (aCorner.y * aSize);
        vTwinkle = 0.45 + 0.55 * sin(t * 2.4 + aSeed * 3.1);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity, uIntensity;
      varying vec2 vUv;
      varying float vTwinkle;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float glow = pow(clamp(1.0 - d, 0.0, 1.0), 2.4);
        float a = glow * vTwinkle * uOpacity * uIntensity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'vfxDustMotes';
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  return {
    mesh,
    count,
    update(seconds, opts = {}) {
      const intensity = opts.intensity ?? 1;
      mesh.visible = opts.active !== false && intensity > 0.002;
      mat.uniforms.uTime.value = seconds;
      mat.uniforms.uIntensity.value = intensity;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Soft additive volumetric light cone for streetlamps, windows, or moonbeams.
 * Uses view-angle Fresnel edge fade so cone borders never look sharp.
 */
export function createLightShaft(options = {}) {
  const {
    topRadius = 0.14,
    bottomRadius = 1.65,
    height = 3.6,
    color = 0xffdca8,
    opacity = 0.16,
  } = options;

  const geo = new T.CylinderGeometry(topRadius, bottomRadius, height, 32, 1, true);
  // Shift geometry so origin sits right at the top apex of the beam.
  geo.translate(0, -height / 2, 0);

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uOpacity: { value: opacity },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity, uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
        float vFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        float a = edge * vFade * uOpacity * uIntensity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'vfxLightShaft';
  mesh.renderOrder = 9;
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  return {
    mesh,
    setIntensity(v) {
      mat.uniforms.uIntensity.value = v;
      mesh.visible = v > 0.002;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Single-draw zero-history glowing 50mm bokeh discs for rainy night streets,
 * cafe windows, rooftops, or distant cityscapes.
 */
export function createBokehLights(options = {}) {
  const {
    count = 34,
    positions = null,
    center = [0, 1.5, -5.0],
    spread = [7.0, 2.6, 3.0],
    minRadius = 0.08,
    maxRadius = 0.34,
    palette = [0xffca7c, 0xffe2a8, 0xff9b5e, 0x7cb8ff],
    opacity = 0.42,
    seed = 9.4,
  } = options;

  const total = positions ? positions.length : count;
  const verts = total * 4;
  const pos = new Float32Array(verts * 3);
  const corners = new Float32Array(verts * 2);
  const uvs = new Float32Array(verts * 2);
  const colors = new Float32Array(verts * 3);
  const sizes = new Float32Array(verts);
  const seeds = new Float32Array(verts);
  const idx = new Uint16Array(total * 6);

  const cDef = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const uvDef = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const tmpColor = new T.Color();

  for (let i = 0; i < total; i++) {
    const s = seed + i * 2.713;
    const p = positions
      ? positions[i]
      : [
        center[0] + (hash1(s) - 0.5) * spread[0] * 2,
        center[1] + (hash1(s + 1.3) - 0.5) * spread[1] * 2,
        center[2] + (hash1(s + 2.9) - 0.5) * spread[2] * 2,
      ];
    const sz = (minRadius + hash1(s + 4.7) * (maxRadius - minRadius)) * 2.0;
    tmpColor.setHex(palette[Math.floor(hash1(s + 6.1) * palette.length) % palette.length]);
    const ph = hash1(s + 8.3) * 6.28318;
    for (let c = 0; c < 4; c++) {
      const k = i * 4 + c;
      pos[k * 3] = p[0];
      pos[k * 3 + 1] = p[1];
      pos[k * 3 + 2] = p[2];
      corners[k * 2] = cDef[c][0];
      corners[k * 2 + 1] = cDef[c][1];
      uvs[k * 2] = uvDef[c][0];
      uvs[k * 2 + 1] = uvDef[c][1];
      colors[k * 3] = tmpColor.r;
      colors[k * 3 + 1] = tmpColor.g;
      colors[k * 3 + 2] = tmpColor.b;
      sizes[k] = sz;
      seeds[k] = ph;
    }
    const v0 = i * 4;
    const j = i * 6;
    idx[j] = v0; idx[j + 1] = v0 + 1; idx[j + 2] = v0 + 2;
    idx[j + 3] = v0; idx[j + 4] = v0 + 2; idx[j + 5] = v0 + 3;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new T.BufferAttribute(corners, 2));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setAttribute('aColor', new T.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
  geo.setIndex(new T.BufferAttribute(idx, 1));

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPulse;
      uniform float uTime;
      void main() {
        vUv = uv;
        vColor = aColor;
        vPulse = 0.86 + 0.14 * sin(uTime * 0.9 + aSeed);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = position + right * (aCorner.x * aSize) + up * (aCorner.y * aSize);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uIntensity;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        if (d > 1.0) discard;
        // Classic 50mm lens aperture disc with slight soft bright rim ring
        float disc = 1.0 - smoothstep(0.68, 0.98, d);
        float rim = smoothstep(0.45, 0.78, d) * (1.0 - smoothstep(0.82, 0.98, d)) * 0.35;
        float a = (disc * 0.72 + rim) * vPulse * uOpacity * uIntensity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vColor * a, a);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'vfxBokehLights';
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  return {
    mesh,
    count: total,
    update(seconds, opts = {}) {
      const intensity = opts.intensity ?? 1;
      mesh.visible = opts.active !== false && intensity > 0.002;
      mat.uniforms.uTime.value = seconds;
      mat.uniforms.uIntensity.value = intensity;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
