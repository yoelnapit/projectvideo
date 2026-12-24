import * as T from './lib/three.module.js';

/**
 * Universal, story-agnostic CC0 PBR material library backed by Poly Haven photo-scans
 * staged under `./pbr/<id>/` (or custom `baseUrl`). Use for ANY location — lobbies,
 * restrooms, offices, cafes, bedrooms, rooftops, and night streets — instead of flat
 * untextured `MeshStandardMaterial({ color })` plastic.
 *
 * Strictly enforces sRGB for albedo and linear (`NoColorSpace`) for roughness & OpenGL normals.
 */
export const PBR_PRESETS = Object.freeze({
  concrete: Object.freeze({ id: 'concrete_floor_worn_001', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.0, normalScale: 0.85, tileMeters: 1.6 }),
  tile: Object.freeze({ id: 'floor_tiles_08', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.0, normalScale: 0.75, tileMeters: 1.2 }),
  plaster: Object.freeze({ id: 'painted_plaster_wall', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.0, normalScale: 0.65, tileMeters: 1.8 }),
  asphalt: Object.freeze({ id: 'asphalt_02', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.0, normalScale: 0.90, tileMeters: 2.2 }),
  wood: Object.freeze({ id: 'wood_table_worn', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.0, normalScale: 0.80, tileMeters: 1.1 }),
  metal: Object.freeze({ id: 'metal_plate', ext: { albedo: 'jpg', rough: 'jpg', normal: 'png' }, roughness: 1.0, metalness: 0.85, normalScale: 0.55, tileMeters: 1.0 }),
});

const texLoader = new T.TextureLoader();
const texCache = new Map();

function loadMap(url, isColor, repeat) {
  const key = `${url}|${isColor}|${repeat[0]}x${repeat[1]}`;
  if (texCache.has(key)) return texCache.get(key);
  const p = texLoader.loadAsync(url).then((tex) => {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  });
  texCache.set(key, p);
  return p;
}

/**
 * Loads a cached CC0 Poly Haven PBR material preset by name (`concrete`, `tile`, `plaster`,
 * `asphalt`, `wood`, `metal`, or `glass` frosted dielectric).
 */
export async function loadPbrMaterial(name, {
  repeat = [1, 1],
  color = 0xffffff,
  roughness,
  metalness,
  normalScale,
  baseUrl = './pbr/',
} = {}) {
  if (name === 'glass') {
    return new T.MeshPhysicalMaterial({
      color,
      roughness: roughness ?? 0.14,
      metalness: 0.0,
      transmission: 0.72,
      thickness: 0.04,
      ior: 1.48,
      transparent: true,
      opacity: 0.92,
    });
  }
  const preset = PBR_PRESETS[name];
  if (!preset) throw Error(`Unknown PBR preset '${name}'. Available: ${Object.keys(PBR_PRESETS).join(', ')}, glass`);
  const dir = `${baseUrl}${preset.id}/`;
  const [map, roughnessMap, normalMap] = await Promise.all([
    loadMap(`${dir}albedo.${preset.ext.albedo}`, true, repeat),
    loadMap(`${dir}rough.${preset.ext.rough}`, false, repeat),
    loadMap(`${dir}normal.${preset.ext.normal}`, false, repeat),
  ]);
  const ns = normalScale ?? preset.normalScale;
  return new T.MeshStandardMaterial({
    color,
    map,
    roughnessMap,
    normalMap,
    normalScale: new T.Vector2(ns, ns),
    roughness: roughness ?? preset.roughness,
    metalness: metalness ?? preset.metalness,
  });
}

/**
 * Re-projects planar box UVs of a BufferGeometry using real-world meters per tile
 * so PBR textures never stretch on walls, floors, counters, or benches of any size.
 */
export function applyWorldScaleUv(geometry, tileMeters = 1.5) {
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  if (!pos || !nrm) return geometry;
  const uv = new Float32Array(pos.count * 2);
  const inv = 1 / Math.max(0.05, tileMeters);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const az = Math.abs(nrm.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ay >= ax && ay >= az) {
      uv[i * 2] = x * inv; uv[i * 2 + 1] = z * inv;
    } else if (ax >= az) {
      uv[i * 2] = z * inv; uv[i * 2 + 1] = y * inv;
    } else {
      uv[i * 2] = x * inv; uv[i * 2 + 1] = y * inv;
    }
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return geometry;
}
