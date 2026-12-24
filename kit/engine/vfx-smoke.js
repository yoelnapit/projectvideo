/**
 * Reusable procedural, zero-history GLSL smoke & vapor VFX for ProjectVideo.
 * Designed to eliminate dotted radial sprites and straight flashlight cones.
 *
 * Exports:
 *  - createSmokeRibbon(options): continuous camera-billboarded laminar-to-turbulent
 *    dual-strand ribbon (cigarette ember, incense, candle, kettle spout, warm exhaust).
 *  - createSmokePlume(options): single-draw batched FBM-eroded volumetric plume
 *    (exhale smoke, cold night breath, hot coffee steam, vent mist).
 */
import * as T from './lib/three.module.js';

const GLSL_NOISE = /* glsl */ `
float pvHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float pvNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(pvHash21(i + vec2(0.0, 0.0)), pvHash21(i + vec2(1.0, 0.0)), u.x),
    mix(pvHash21(i + vec2(0.0, 1.0)), pvHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float pvFbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * pvNoise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.50;
  }
  return v;
}
`;

function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function buildRibbonMesh(segments, opts) {
  const count = segments + 1;
  const positions = new Float32Array(count * 2 * 3);
  const tangents = new Float32Array(count * 2 * 3);
  const sides = new Float32Array(count * 2);
  const uvs = new Float32Array(count * 2 * 2);
  const widths = new Float32Array(count * 2);
  const indices = new Uint16Array(segments * 6);

  for (let i = 0; i < count; i++) {
    const v = i / segments;
    for (let s = 0; s < 2; s++) {
      const k = i * 2 + s;
      sides[k] = s === 0 ? -1 : 1;
      uvs[k * 2] = s;
      uvs[k * 2 + 1] = v;
    }
    if (i < segments) {
      const a = i * 2;
      const idx = i * 6;
      indices[idx] = a;
      indices[idx + 1] = a + 1;
      indices[idx + 2] = a + 2;
      indices[idx + 3] = a + 1;
      indices[idx + 4] = a + 3;
      indices[idx + 5] = a + 2;
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('aTangent', new T.BufferAttribute(tangents, 3));
  geo.setAttribute('aSide', new T.BufferAttribute(sides, 1));
  geo.setAttribute('aWidth', new T.BufferAttribute(widths, 1));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(new T.BufferAttribute(indices, 1));

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: true,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opts.opacity },
      uColor: { value: new T.Color(opts.color) },
      uTipTint: { value: new T.Color(opts.tipTint) },
      uTipStrength: { value: opts.tipStrength },
      uFlowSpeed: { value: opts.flowSpeed },
      uSeed: { value: opts.seed },
      uIntensity: { value: 1 },
      ...T.UniformsLib.fog,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTangent;
      attribute float aSide;
      attribute float aWidth;
      varying vec2 vUv;
      varying float vAlong;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vAlong = uv.y;
        vec3 toCam = normalize(cameraPosition - position);
        vec3 tanDir = normalize(aTangent);
        vec3 camRight = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
        vec3 sideVec = cross(tanDir, toCam);
        float len = length(sideVec);
        // Stabilize billboard twist when ribbon curls near the camera axis to prevent radial spoke fans.
        sideVec = len > 0.12 ? sideVec / len : camRight;
        if (dot(sideVec, camRight) < 0.0) sideVec = -sideVec;
        float twistBlend = smoothstep(0.08, 0.38, len);
        sideVec = normalize(mix(camRight, sideVec, twistBlend));
        vec3 worldPos = position + sideVec * (aSide * aWidth);
        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uFlowSpeed, uSeed, uIntensity, uTipStrength;
      uniform vec3 uColor, uTipTint;
      varying vec2 vUv;
      varying float vAlong;
      #include <fog_pars_fragment>
      ${GLSL_NOISE}
      void main() {
        float v = vAlong;
        // Domain-warped FBM breaks the ribbon into delicate curling silk filaments.
        vec2 p = vec2((vUv.x - 0.5) * 2.2, v * 4.4 - uTime * uFlowSpeed + uSeed);
        vec2 warp = vec2(
          pvFbm(p * 1.15 + vec2(3.1, uSeed * 0.7)),
          pvFbm(p * 1.15 + vec2(9.4, -uTime * uFlowSpeed * 0.35))
        );
        float n = pvFbm(p * vec2(1.45, 1.35) + (warp - 0.5) * 1.35);

        // Soft laminar core near origin that loosens and tears into wisps aloft.
        float centered = abs(vUv.x * 2.0 - 1.0);
        float lateralOffset = (warp.x - 0.5) * mix(0.08, 0.58, smoothstep(0.12, 0.9, v));
        float dist = abs((vUv.x * 2.0 - 1.0) + lateralOffset);
        float coreWidth = mix(0.28, 0.95, smoothstep(0.0, 0.85, v));
        float profile = pow(clamp(1.0 - dist / max(coreWidth, 0.08), 0.0, 1.0), mix(1.35, 1.9, v));
        float edgeSafe = smoothstep(1.0, 0.72, centered);

        // Filament erosion grows with height so smoke thins out organically rather than stopping abruptly.
        float laminar = smoothstep(0.10, 0.55, n);
        float wispy = smoothstep(mix(0.22, 0.56, v), 0.90, n + profile * 0.32);
        float body = mix(laminar, wispy, smoothstep(0.10, 0.65, v));

        float fadeIn = smoothstep(0.0, 0.045, v);
        float fadeOut = pow(1.0 - smoothstep(0.45, 1.0, v), 1.35);
        float alpha = profile * edgeSafe * body * fadeIn * fadeOut * uOpacity * uIntensity;
        if (alpha < 0.004) discard;

        // Subtle warm bounce right off a hot ember tip, cooling rapidly into ambient smoke.
        float tipMix = (1.0 - smoothstep(0.0, 0.14, v)) * uTipStrength;
        vec3 col = mix(uColor, uTipTint, tipMix);
        // Gentle sheen along bright curling ridges.
        col *= 0.88 + 0.24 * n;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        #include <fog_fragment>
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.userData.sky = true;
  mesh.userData.vfx = true;
  return { mesh, geo, mat, positions, tangents, widths };
}

/**
 * Create a continuous dual-strand smoke ribbon (e.g. cigarette ember, incense, candle).
 * Pure function of `(origin, seconds, options)` — safe for arbitrary frame seeking.
 */
export function createSmokeRibbon(options = {}) {
  const {
    segments = 56,
    height = 0.64,
    baseWidth = 0.0055,
    endWidth = 0.095,
    curlAmp = 0.068,
    color = 0xcfdced,
    tipTint = 0xffcfa3,
    tipStrength = 0.28,
    opacity = 0.58,
    flowSpeed = 0.85,
    wind = new T.Vector3(0.24, 0, 0.14),
    dualStrand = true,
    seed = 1.7,
  } = options;

  const group = new T.Group();
  group.name = 'smokeRibbon';
  group.userData.sky = true;
  group.userData.vfx = true;

  const primary = buildRibbonMesh(segments, {
    color, tipTint, tipStrength, opacity, flowSpeed, seed,
  });
  group.add(primary.mesh);

  const secondary = dualStrand ? buildRibbonMesh(segments, {
    color,
    tipTint,
    tipStrength: tipStrength * 0.55,
    opacity: opacity * 0.48,
    flowSpeed: flowSpeed * 1.16,
    seed: seed + 13.7,
  }) : null;
  if (secondary) group.add(secondary.mesh);

  const spinePts = Array.from({ length: segments + 1 }, () => new T.Vector3());
  const _tan = new T.Vector3();
  const _wind = wind instanceof T.Vector3 ? wind.clone() : new T.Vector3(wind[0] ?? 0, wind[1] ?? 0, wind[2] ?? 0);

  function fillRibbon(r, origin, seconds, opts, phaseOffset, ampScale, widthScale) {
    const h = opts.height ?? height;
    const wVec = opts.wind ?? _wind;
    const wX = wVec.x ?? wVec[0] ?? 0;
    const wY = wVec.y ?? wVec[1] ?? 0;
    const wZ = wVec.z ?? wVec[2] ?? 0;
    const cAmp = (opts.curlAmp ?? curlAmp) * ampScale;
    const intensity = opts.intensity ?? 1;
    const active = opts.active !== false && intensity > 0.002;
    r.mesh.visible = active;
    if (!active) return;

    r.mat.uniforms.uTime.value = seconds;
    r.mat.uniforms.uIntensity.value = intensity;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      // Smooth laminar start (t^1.8) curling organically into sinusoidal eddies aloft.
      const envCurl = Math.pow(t, 1.55);
      const wave1 = Math.sin(t * 7.8 - seconds * 2.15 + phaseOffset);
      const wave2 = Math.sin(t * 14.3 - seconds * 3.10 + phaseOffset * 1.7 + 1.2) * 0.42;
      const swayX = (wave1 + wave2) * cAmp * envCurl;
      const swayZ = (Math.cos(t * 6.4 - seconds * 1.85 + phaseOffset * 0.9) * 0.85
        + Math.sin(t * 12.1 - seconds * 2.6 + phaseOffset) * 0.32) * cAmp * envCurl;

      // Buoyant upward bend eased softly into wind drift.
      const driftPow = Math.pow(t, 1.38);
      spinePts[i].set(
        origin.x + wX * driftPow + swayX,
        origin.y + h * Math.pow(t, 0.86) + wY * driftPow,
        origin.z + wZ * driftPow + swayZ,
      );
    }

    const bW = (opts.baseWidth ?? baseWidth) * widthScale;
    const eW = (opts.endWidth ?? endWidth) * widthScale;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      if (i === 0) _tan.subVectors(spinePts[1], spinePts[0]);
      else if (i === segments) _tan.subVectors(spinePts[segments], spinePts[segments - 1]);
      else _tan.subVectors(spinePts[i + 1], spinePts[i - 1]);
      if (_tan.lengthSq() < 1e-10) _tan.set(0, 1, 0);
      else _tan.normalize();

      const width = bW + (eW - bW) * Math.pow(t, 1.18);
      const p = spinePts[i];
      for (let s = 0; s < 2; s++) {
        const k = i * 2 + s;
        r.positions[k * 3] = p.x;
        r.positions[k * 3 + 1] = p.y;
        r.positions[k * 3 + 2] = p.z;
        r.tangents[k * 3] = _tan.x;
        r.tangents[k * 3 + 1] = _tan.y;
        r.tangents[k * 3 + 2] = _tan.z;
        r.widths[k] = width;
      }
    }

    r.geo.attributes.position.needsUpdate = true;
    r.geo.attributes.aTangent.needsUpdate = true;
    r.geo.attributes.aWidth.needsUpdate = true;
  }

  return {
    group,
    update(origin, seconds, opts = {}) {
      fillRibbon(primary, origin, seconds, opts, seed, 1.0, 1.0);
      if (secondary) fillRibbon(secondary, origin, seconds, opts, seed + 2.35, 1.28, 1.45);
    },
    dispose() {
      primary.geo.dispose();
      primary.mat.dispose();
      if (secondary) {
        secondary.geo.dispose();
        secondary.mat.dispose();
      }
    },
  };
}

/**
 * Create a single-draw batched FBM-eroded volumetric smoke/breath/steam plume.
 * Supports continuous loops (`continuous: true`) or deterministic exhale/burst windows
 * (`startTime`, `emitDuration`, `life`). Zero frame-order history!
 */
export function createSmokePlume(options = {}) {
  const {
    count = 36,
    color = 0xcad8ea,
    maxOpacity = 0.28,
    baseSize = 0.032,
    endSize = 0.30,
    spread = 0.22,
    life = 2.6,
    drag = 1.6,
    buoyancy = 0.14,
    emitDuration = 1.15,
    startTime = 0,
    continuous = false,
    seed = 7.3,
  } = options;

  const verts = count * 4;
  const positions = new Float32Array(verts * 3);
  const corners = new Float32Array(verts * 2);
  const uvs = new Float32Array(verts * 2);
  const sizes = new Float32Array(verts);
  const ages = new Float32Array(verts);
  const rots = new Float32Array(verts);
  const seeds = new Float32Array(verts);
  const indices = new Uint16Array(count * 6);

  const traits = Array.from({ length: count }, (_, i) => {
    const s = seed + i * 1.6180339;
    return {
      spawnFrac: (i + hash1(s) * 0.55) / count,
      rotInit: hash1(s + 2.1) * Math.PI * 2,
      rotSpeed: (hash1(s + 4.3) - 0.5) * 0.95,
      sizeMul: 0.78 + hash1(s + 7.9) * 0.62,
      curlPhase: hash1(s + 11.3) * Math.PI * 2,
      curlFreq: 1.1 + hash1(s + 13.7) * 1.4,
      latDir: [
        (hash1(s + 17.1) - 0.5) * 2.0,
        (hash1(s + 19.3) - 0.35) * 1.4,
        (hash1(s + 23.7) - 0.5) * 2.0,
      ],
      pSeed: hash1(s + 29.1) * 50.0,
    };
  });

  const cornerDef = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const uvDef = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 4; c++) {
      const k = i * 4 + c;
      corners[k * 2] = cornerDef[c][0];
      corners[k * 2 + 1] = cornerDef[c][1];
      uvs[k * 2] = uvDef[c][0];
      uvs[k * 2 + 1] = uvDef[c][1];
      seeds[k] = traits[i].pSeed;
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

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('aCorner', new T.BufferAttribute(corners, 2));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setAttribute('aAge', new T.BufferAttribute(ages, 1));
  geo.setAttribute('aRot', new T.BufferAttribute(rots, 1));
  geo.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
  geo.setIndex(new T.BufferAttribute(indices, 1));

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new T.Color(color) },
      uMaxOpacity: { value: maxOpacity },
      uIntensity: { value: 1 },
      ...T.UniformsLib.fog,
    },
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      attribute float aSize;
      attribute float aAge;
      attribute float aRot;
      attribute float aSeed;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vAge = aAge;
        vSeed = aSeed;
        float c = cos(aRot);
        float s = sin(aRot);
        vec2 r = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c) * aSize;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = position + right * r.x + up * r.y;
        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uMaxOpacity, uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      #include <fog_pars_fragment>
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;

        float rad = pow(clamp(1.0 - d, 0.0, 1.0), 1.45);
        vec2 np = p * 1.45 + vec2(vSeed, vSeed * 0.61) + vec2(0.0, -uTime * 0.14);
        vec2 warp = vec2(pvFbm(np + vec2(2.7, 5.1)), pvFbm(np + vec2(8.3, 1.9)));
        float f = pvFbm(np * 1.25 + (warp - 0.5) * 1.4);

        // Progressive FBM alpha erosion: puffs shred into wispy tendrils instead of fading dots.
        float threshold = mix(0.16, 0.56, smoothstep(0.08, 0.92, vAge));
        float wisp = smoothstep(threshold, 0.92, f * (0.45 + 0.85 * rad));

        float fadeIn = smoothstep(0.0, 0.13, vAge);
        float fadeOut = pow(1.0 - smoothstep(0.45, 1.0, vAge), 1.25);
        float alpha = wisp * rad * fadeIn * fadeOut * uMaxOpacity * uIntensity;
        if (alpha < 0.004) discard;

        vec3 col = uColor * (0.86 + 0.28 * f);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
        #include <fog_fragment>
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'smokePlume';
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  const _vel = new T.Vector3();
  const _wind = new T.Vector3();

  return {
    mesh,
    count,
    update(origin, seconds, opts = {}) {
      const intensity = opts.intensity ?? 1;
      const dir = opts.velocity ?? opts.direction ?? _vel.set(-0.42, 0.14, 0.45);
      const wVec = opts.wind ?? _wind.set(-0.12, 0.06, 0.08);
      const pLife = opts.life ?? life;
      const pDrag = opts.drag ?? drag;
      const pBuoy = opts.buoyancy ?? buoyancy;
      const pSpread = opts.spread ?? spread;
      const pStart = opts.startTime ?? startTime;
      const pEmitDur = opts.emitDuration ?? emitDuration;
      const isCont = opts.continuous ?? continuous;

      const vx = dir.x ?? dir[0] ?? 0;
      const vy = dir.y ?? dir[1] ?? 0;
      const vz = dir.z ?? dir[2] ?? 0;
      const wx = wVec.x ?? wVec[0] ?? 0;
      const wy = wVec.y ?? wVec[1] ?? 0;
      const wz = wVec.z ?? wVec[2] ?? 0;

      mat.uniforms.uTime.value = seconds;
      mat.uniforms.uIntensity.value = intensity;

      let anyVisible = false;
      for (let i = 0; i < count; i++) {
        const tr = traits[i];
        let elapsed;
        if (isCont) {
          elapsed = (((seconds - pStart) / pLife + tr.spawnFrac) % 1 + 1) % 1 * pLife;
        } else {
          elapsed = seconds - (pStart + tr.spawnFrac * pEmitDur);
        }
        const ageNorm = elapsed / pLife;
        const alive = intensity > 0.002 && ageNorm > 0 && ageNorm < 1;
        if (alive) anyVisible = true;

        // Exponential velocity decay models breath/exhale jet slowing into ambient curling air.
        const t = alive ? elapsed : 0;
        const jet = (1 - Math.exp(-pDrag * t)) / Math.max(pDrag, 0.001);
        const dispLat = Math.pow(Math.max(ageNorm, 0), 1.3) * pSpread;
        const swirlX = Math.sin(t * tr.curlFreq + tr.curlPhase) * 0.045 * Math.max(ageNorm, 0);
        const swirlY = Math.cos(t * tr.curlFreq * 0.85 + tr.curlPhase) * 0.032 * Math.max(ageNorm, 0);
        const swirlZ = Math.sin(t * tr.curlFreq * 1.12 + tr.curlPhase + 1.5) * 0.042 * Math.max(ageNorm, 0);

        const px = origin.x + vx * jet + wx * t + tr.latDir[0] * dispLat + swirlX;
        const py = origin.y + vy * jet + wy * t + pBuoy * t * t * 0.55 + tr.latDir[1] * dispLat + swirlY;
        const pz = origin.z + vz * jet + wz * t + tr.latDir[2] * dispLat + swirlZ;

        const size = alive
          ? (baseSize + (endSize - baseSize) * Math.pow(ageNorm, 0.72)) * tr.sizeMul
          : 0;
        const rot = tr.rotInit + t * tr.rotSpeed;

        for (let c = 0; c < 4; c++) {
          const k = i * 4 + c;
          positions[k * 3] = px;
          positions[k * 3 + 1] = py;
          positions[k * 3 + 2] = pz;
          sizes[k] = size;
          ages[k] = alive ? ageNorm : -1;
          rots[k] = rot;
        }
      }

      mesh.visible = anyVisible;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAge.needsUpdate = true;
      geo.attributes.aRot.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
