/**
 * Reusable lighting moods and 47-bone hand-pose presets for Tiredfolks productions.
 * Zero side effects on existing scenes — opt-in import in custom or generated scene.mjs files.
 */
export const TIREDFOLKS_LIGHT_PRESETS = {
  nightDesk: {
    mood: 'night',
    background: '#181e2c',
    exposure: 1.08,
    hemi: { sky: 0x5c729c, ground: 0x241a14, intensity: 0.72 },
    key: { color: 0xffc88a, intensity: 2.35, position: [1.4, 2.2, 1.9] },
    rim: { color: 0x6c9dff, intensity: 1.10, position: [-2.1, 2.0, -2.0] },
    fill: { color: 0x3b4d70, intensity: 0.45, position: [-1.8, 1.2, 1.6] },
    grade: { sat: 1.04, vig: 0.14 },
  },
  overcastMorning: {
    mood: 'day',
    background: '#aeb8be',
    exposure: 1.12,
    hemi: { sky: 0xe6edf2, ground: 0x6f6c66, intensity: 1.45 },
    key: { color: 0xf4f6f8, intensity: 1.75, position: [1.8, 3.4, 2.4] },
    rim: { color: 0xd0e2f0, intensity: 0.75, position: [-2.0, 2.2, -2.2] },
    fill: { color: 0xdce4ea, intensity: 0.95, position: [-2.2, 1.4, 2.0] },
    grade: { sat: 0.96, vig: 0.05 },
  },
  rainyDusk: {
    mood: 'dusk',
    background: '#3d4558',
    exposure: 1.10,
    hemi: { sky: 0x8ea2c4, ground: 0x33302c, intensity: 0.95 },
    key: { color: 0xffd2a8, intensity: 1.95, position: [2.2, 2.5, 2.1] },
    rim: { color: 0x8eb8ff, intensity: 1.25, position: [-2.2, 2.3, -2.0] },
    fill: { color: 0x617394, intensity: 0.55, position: [-1.9, 1.3, 1.7] },
    grade: { sat: 1.02, vig: 0.10 },
  },
  warmCafe: {
    mood: 'golden',
    background: '#6e5c4a',
    exposure: 1.14,
    hemi: { sky: 0xffe4c4, ground: 0x4d3a2c, intensity: 1.18 },
    key: { color: 0xffd49e, intensity: 2.25, position: [1.7, 2.8, 2.3] },
    rim: { color: 0xcfe0ff, intensity: 0.70, position: [-2.1, 2.1, -2.2] },
    fill: { color: 0xe6d4be, intensity: 0.72, position: [-1.8, 1.2, 1.8] },
    grade: { sat: 1.06, vig: 0.08 },
  },
};

/**
 * Hand-pose curl presets `[thumb, index, middle, ring, little]` in `0..1`
 * compatible with raniDriver() `arms.L/R.fingers` on 47-bone rigs (Bento-V15, Reza-V9).
 */
export const HAND_PRESETS = {
  relaxed: [0.16, 0.24, 0.28, 0.32, 0.36],
  holdCup: [0.52, 0.70, 0.74, 0.76, 0.72],
  holdPhone: [0.38, 0.62, 0.68, 0.72, 0.76],
  reachHandle: [0.30, 0.52, 0.56, 0.60, 0.62],
  point: [0.60, 0.04, 0.88, 0.90, 0.92],
  fist: [0.82, 0.96, 0.96, 0.96, 0.96],
  open: [0.02, 0.04, 0.04, 0.06, 0.08],
  pinchGrip: [0.36, 0.08, 0.12, 0.56, 0.64],
};

/** Apply a named Tiredfolks lighting preset to standard hemi/key/rim/fill Three.js lights and optional look grade. */
export function applyTiredfolksPreset(name, { scene, renderer, hemi, key, rim, fill, look }) {
  const preset = TIREDFOLKS_LIGHT_PRESETS[name];
  if (!preset) throw new Error(`Unknown Tiredfolks light preset: ${name}`);
  if (scene?.background?.set) scene.background.set(preset.background);
  if (renderer) renderer.toneMappingExposure = preset.exposure;
  for (const [light, cfg] of [[hemi, preset.hemi], [key, preset.key], [rim, preset.rim], [fill, preset.fill]]) {
    if (!light || !cfg) continue;
    light.intensity = cfg.intensity;
    if (cfg.color != null && light.color?.setHex) light.color.setHex(cfg.color);
    if (cfg.sky != null && light.color?.setHex) light.color.setHex(cfg.sky);
    if (cfg.ground != null && light.groundColor?.setHex) light.groundColor.setHex(cfg.ground);
    if (cfg.position && light.position?.set) light.position.set(...cfg.position);
  }
  if (look && preset.grade) Object.assign(look, preset.grade);
  return preset;
}
