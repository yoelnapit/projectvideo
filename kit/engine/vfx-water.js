/**
 * Reusable zero-history GLSL water & wet-puddle shaders for ProjectVideo.
 * Automatically tagged `userData.sky = true` so `finish.js` never paints a thick
 * dark ink band along far ocean/horizon edges.
 *
 * Exports:
 *  - createWaterSurface(options): animated ocean/lake/river plane with Fresnel + shimmer
 *  - createPuddle(options): organic reflective rain puddle with optional concentric ripples
 */
import * as T from './lib/three.module.js';

/**
 * Animated reflective water surface (ocean, lake, harbor, river).
 */
export function createWaterSurface(options = {}) {
  const {
    width = 160,
    depth = 120,
    segments = [80, 60],
    y = -0.78,
    position = [0, y, 36],
    deepColor = 0x091526,
    shallowColor = 0x19304d,
    shimmerColor = 0xd2e4ff,
    horizonColor = 0x101c30,
    lightDir = new T.Vector3(-1.6, 12.2, 58).normalize(),
    waveHeight = 1.0,
    mistRange = [20.0, 68.0],
  } = options;

  const geo = new T.PlaneGeometry(width, depth, segments[0], segments[1]);
  geo.rotateX(-Math.PI / 2);

  const lDir = lightDir instanceof T.Vector3
    ? lightDir.clone().normalize()
    : new T.Vector3(lightDir[0], lightDir[1], lightDir[2]).normalize();

  const mat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaveAmp: { value: waveHeight },
      uDeep: { value: new T.Color(deepColor) },
      uShallow: { value: new T.Color(shallowColor) },
      uShimmer: { value: new T.Color(shimmerColor) },
      uHorizon: { value: new T.Color(horizonColor) },
      uLightDir: { value: lDir },
      uMistNear: { value: mistRange[0] },
      uMistFar: { value: mistRange[1] },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uWaveAmp;
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.42 + uTime * 1.15) * 0.08 * uWaveAmp;
        float w2 = cos(p.z * 0.58 - uTime * 0.88 + p.x * 0.14) * 0.06 * uWaveAmp;
        float w3 = sin((p.x - p.z) * 0.95 + uTime * 1.65) * 0.025 * uWaveAmp;
        p.y += w1 + w2 + w3;
        float dx = (cos(p.x * 0.42 + uTime * 1.15) * 0.034 + cos((p.x - p.z) * 0.95 + uTime * 1.65) * 0.024) * uWaveAmp;
        float dz = (-sin(p.z * 0.58 - uTime * 0.88 + p.x * 0.14) * 0.035 - cos((p.x - p.z) * 0.95 + uTime * 1.65) * 0.024) * uWaveAmp;
        vNorm = normalize(vec3(-dx, 1.0, -dz));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDeep, uShallow, uShimmer, uHorizon, uLightDir;
      uniform float uMistNear, uMistFar;
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 N = normalize(vNorm);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 col = mix(uDeep, uShallow, fresnel);
        vec3 H = normalize(uLightDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * 1.45;
        float glow = pow(max(dot(N, H), 0.0), 16.0) * 0.24;
        col += uShimmer * (spec + glow);
        float dist = length(vWorld.xz);
        col = mix(col, uHorizon, smoothstep(uMistNear, uMistFar, dist));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'vfxWaterSurface';
  mesh.position.set(position[0], position[1], position[2]);
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  return {
    mesh,
    update(seconds) {
      mat.uniforms.uTime.value = seconds;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Organic ground puddle with smooth Fresnel tint and optional animated raindrop ripples.
 */
export function createPuddle(options = {}) {
  const {
    radius = 1.25,
    y = 0.004,
    position = [0, y, 0],
    baseColor = 0x162232,
    skyColor = 0x5c7aa2,
    opacity = 0.72,
    rainIntensity = 0.65,
    seed = 2.4,
  } = options;

  const geo = new T.PlaneGeometry(radius * 2, radius * 2, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new T.Color(baseColor) },
      uSky: { value: new T.Color(skyColor) },
      uOpacity: { value: opacity },
      uRain: { value: rainIntensity },
      uSeed: { value: seed },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uRain, uSeed;
      uniform vec3 uBase, uSky;
      varying vec2 vUv;
      varying vec3 vWorld;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float a = atan(p.y, p.x);
        float wobble = 0.14 * sin(a * 3.0 + uSeed) + 0.08 * cos(a * 5.0 - uSeed * 1.4);
        float d = length(p) + wobble;
        float mask = 1.0 - smoothstep(0.68, 0.94, d);
        if (mask < 0.005) discard;

        // Animated concentric rain ripples across the puddle surface.
        float ripple = 0.0;
        if (uRain > 0.01) {
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float t = fract(uTime * 0.72 + fi * 0.37 + uSeed * 0.1);
            vec2 c = vec2(hash2(vec2(fi, uSeed)) - 0.5, hash2(vec2(uSeed, fi + 4.1)) - 0.5) * 0.85;
            float rd = length(p - c);
            float ring = smoothstep(t * 0.52 - 0.04, t * 0.52, rd) * (1.0 - smoothstep(t * 0.52, t * 0.52 + 0.045, rd));
            ripple += ring * (1.0 - t) * uRain;
          }
        }

        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(V.y, 0.0), 2.5);
        vec3 col = mix(uBase, uSky, 0.25 + 0.55 * fres) + vec3(0.42, 0.52, 0.65) * ripple * 0.45;
        gl_FragColor = vec4(col, mask * uOpacity);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'vfxPuddle';
  mesh.position.set(position[0], position[1], position[2]);
  mesh.userData.sky = true;
  mesh.userData.vfx = true;

  return {
    mesh,
    update(seconds, opts = {}) {
      mat.uniforms.uTime.value = seconds;
      if (opts.rainIntensity != null) mat.uniforms.uRain.value = opts.rainIntensity;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
