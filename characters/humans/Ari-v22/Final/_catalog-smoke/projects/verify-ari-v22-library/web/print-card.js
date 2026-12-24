import * as T from './lib/three.module.js';

/** Screen footprint of a mesh-local rectangle, in output pixels.
 * The optional rect is [left, bottom, right, top] in local drawing metres. */
export function cardScreenBounds(mesh, camera, viewport, rect) {
  mesh.updateWorldMatrix(true, false);
  const { width, height } = mesh.geometry.parameters;
  const [left, bottom, right, top] = rect ?? [-width / 2, -height / 2, width / 2, height / 2];
  const corners = [[left, bottom], [right, bottom], [left, top], [right, top]].map(([x, y]) =>
    new T.Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera));
  const xs = corners.map(point => (point.x + 1) * viewport[0] / 2);
  const ys = corners.map(point => (1 - point.y) * viewport[1] / 2);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Compare a posed vector card to its intended final delivery resolution. */
export function inspectCardDensity(name, card, camera, viewport = [1080, 1920]) {
  camera.updateWorldMatrix(true, false);
  const {width, height} = cardScreenBounds(card.mesh, camera, viewport);
  const [x,y] = card.rasterPixels;
  const ratio = Math.max(width/x, height/y);
  if (!Number.isFinite(ratio) || ratio <= 0) return [name + ' invalid screen projection'];
  return ratio <= 1 ? [] : [name + ' needs ' + Math.ceil(width) + 'x' + Math.ceil(height)
    + ' pixels, has ' + x + 'x' + y + '. Multiply rasterScale by ' + Math.ceil(ratio*100)/100];
}

/** Rasterize vector drawings at output density while preserving the author's coordinates. */
export function printCard(finish, pixels, size, draw, { rasterScale = 1 } = {}) {
  if (!Number.isFinite(rasterScale) || rasterScale < 1) throw Error('Expected a raster scale of at least one.');
  const surface = document.createElement('canvas');
  surface.width = Math.ceil(pixels[0] * rasterScale);
  surface.height = Math.ceil(pixels[1] * rasterScale);
  const rasterPixels = [surface.width, surface.height];
  const g = surface.getContext('2d');
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: .04, side: T.DoubleSide });
  const mesh = new T.Mesh(new T.PlaneGeometry(...size), mat);
  mesh.userData.nd = finish.cardNd(map);
  let previous = Symbol();
  function pose(key, state) {
    if (previous === key) return;
    g.clearRect(0, 0, surface.width, surface.height);
    g.save();
    try {
      g.scale(surface.width / pixels[0], surface.height / pixels[1]);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      draw(g, state);
    } finally { g.restore(); }
    previous = key;
    map.needsUpdate = true;
  }
  return { mesh, pose, rasterPixels };
}
