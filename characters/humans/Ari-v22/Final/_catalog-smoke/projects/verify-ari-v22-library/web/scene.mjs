import * as T from './lib/three.module.js';
import { loadActor } from './glb-actor.js';
import { animeLight, animeSky, animeOutline } from './anime-look.js';
import { createFinish } from './finish.js';

const width = 1080, height = 1920;
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, width / height, 0.1, 100);
camera.position.set(0, 1.35, 3.6);
camera.lookAt(0, 1.0, 0);

animeSky(scene, { mood: 'golden' });
const { finish, look } = animeLight(scene, renderer, { mood: 'golden' });

const floor = new T.Mesh(
  new T.PlaneGeometry(16, 16),
  new T.MeshStandardMaterial({ color: '#c8b49a', roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const actor0 = await loadActor(scene, './Ari.glb');
finish(scene);
animeOutline(scene, { thickness: 0.004, color: look.ink });
const post = createFinish(renderer, width, height);

window.renderFrame = async () => {
  post.render(scene, camera, look);
};
window.inspectFrame = async () => ({ ok: true });
window.ready = true;
