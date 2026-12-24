export const styleVersion = '1.0';

export const palette = Object.freeze({
  ink: '#19232b',
  shadow: '#243641',
  night: '#233c4b',
  teal: '#3c716f',
  fog: '#80a59d',
  limestone: '#d1c4a6',
  parchment: '#f4e5c6',
  terracotta: '#bd634b',
  amber: '#f0b565',
});

export const lens = Object.freeze({
  verticalFov: 36,
  near: 0.06,
  far: 120,
});

export const finishLook = Object.freeze({
  ink: palette.ink,
  inkWidth: 1.35,
  creaseStrength: .22,
  inkStrength: .69,
  sat: 1.02,
  vig: .27,
});
