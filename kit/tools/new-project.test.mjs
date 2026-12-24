import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Scene } from '../engine/lib/three.module.js';
import { loadActor } from '../engine/glb-actor.js';
import { raniDriver, naturalWalkPose, reachWrist, attentionPose } from '../engine/rani-motion.js';
import { animeLight, animeOutline } from '../engine/anime-look.js';

const cli = fileURLToPath(new URL('./new-project.mjs', import.meta.url));

test('new-project stages engine, cast GLBs, and anime-3d starter scene', t => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'projectvideo-new-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));

  execFileSync(process.execPath, [cli, 'demo-anime', '--style', 'anime-3d', '--cast', 'Rani,Miso', '--root', tempRoot], {
    encoding: 'utf8',
    stdio: 'pipe',
  });

  const web = path.join(tempRoot, 'projects', 'demo-anime', 'web');
  for (const file of ['index.html', 'scene.mjs', 'timeline.json', 'anime-look.js', 'Rani-16.2.glb', 'Miso.glb']) {
    assert.ok(existsSync(path.join(web, file)), 'Missing staged file: ' + file);
  }
  const scene = readFileSync(path.join(web, 'scene.mjs'), 'utf8');
  assert.match(scene, /storybookLight/);
  assert.match(scene, /createGhibliWorld/);
  assert.match(scene, /animeOutline/);
});

test('Hana.glb loads with raniDriver, Blink/Smile morphs, animeLight, and animeOutline', async t => {
  const hanaPath = fileURLToPath(new URL('../../characters/humans/models/Hana.glb', import.meta.url));
  const bytes = await readFile(hanaPath);
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));

  const scene = new Scene();
  const actor = await loadActor(scene, 'Hana.glb');
  t.after(() => actor.dispose());

  assert.ok(actor.morphs.has('Blink'));
  assert.ok(actor.morphs.has('Smile'));
  const pose = raniDriver(actor);
  const { finish } = animeLight(scene, { shadowMap: {} }, { mood: 'golden' });
  finish(scene);
  const outline = animeOutline(scene, { thickness: 0.004 });
  assert.ok(outline.count > 0);
  pose({ blink: 0.5, smile: 0.8, pitch: 0.05 });
});

test('Sora.glb loads with raniDriver, naturalWalkPose ankle pitch, Blink/Smile morphs, and animeOutline', async t => {
  const soraPath = fileURLToPath(new URL('../../characters/humans/models/Sora.glb', import.meta.url));
  const bytes = await readFile(soraPath);
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));

  const scene = new Scene();
  const actor = await loadActor(scene, 'Sora.glb');
  t.after(() => actor.dispose());

  assert.ok(actor.morphs.has('Blink'));
  assert.ok(actor.morphs.has('Smile'));
  const pose = raniDriver(actor);
  const { finish } = animeLight(scene, { shadowMap: {} }, { mood: 'golden' });
  finish(scene);
  const outline = animeOutline(scene, { thickness: 0.003 });
  assert.ok(outline.count > 0);

  let sawPitch = false;
  let sawShift = false;
  for (const f of [0, 12, 24, 36, 52, 72, 84]) {
    const wp = naturalWalkPose({ f, startFrame: 0, endFrame: 84, steps: 4, stepLen: 0.24 });
    if (Math.abs(wp.feet.R.pitch) > 0.05 || Math.abs(wp.feet.L.pitch) > 0.05) sawPitch = true;
    if (Math.abs(wp.shift) > 0.01) sawShift = true;
    const issues = pose(wp);
    assert.deepEqual(issues, [], `Unexpected IK issues at frame ${f}: ${issues.join(', ')}`);
  }
  assert.ok(sawPitch, 'naturalWalkPose must produce toe-off/heel-strike ankle pitch');
  assert.ok(sawShift, 'naturalWalkPose must produce lateral weight shift');
});


test('staged clearance checks moving humans, solid sets, grip separation and hidden cast', async t => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'projectvideo-clearance-'));
  t.after(() => rmSync(tempRoot, {recursive:true, force:true}));
  execFileSync(process.execPath, [cli,'check','--cast','Hana,Sora','--root',tempRoot]);
  const web = path.join(tempRoot,'projects','check','web');
  const {pathToFileURL} = await import('node:url');
  const {inspectBlocking,humanVolumes,inspectLabels,inspectSightlines} = await import(pathToFileURL(path.join(web,'stage-clearance.js')));
  const {Group,PerspectiveCamera,Sprite} = await import('../engine/lib/three.module.js');
  t.mock.method(globalThis,'fetch',async name => new Response(await readFile(path.join(web,name))));
  const scene = new Scene();
  const humans = [];
  for (const name of ['Hana','Sora']) {
    const actor = await loadActor(scene,name+'.glb');
    t.after(() => actor.dispose());
    humans.push({actor,name});
  }
  const [hana,sora] = humans.map(member=>member.actor);
  const collisions = inspectBlocking({humans});
  assert.ok(collisions.some(issue => issue.includes('Hana.head intersects Sora.head')));
  sora.root.position.x = .92;
  const walk = raniDriver(hana);
  for (let f=0; f<85; f++) {
    assert.deepEqual(walk(naturalWalkPose({f})),[]);
    assert.deepEqual(inspectBlocking({humans}),[], 'walking frame '+f);
  }
  const camera = new PerspectiveCamera(60,1,.1,100);
  const sprite = new Sprite();
  sprite.position.set(0,0,-2);
  const labels = [{name:'count',sprite}];
  assert.deepEqual(inspectLabels(camera,labels),[]);
  assert.match(inspectLabels(camera,labels,[{name:'eyes',x:0,y:0,halfWidth:.2,halfHeight:.1}])[0],/overlaps eyes/);
  sprite.position.x=.84;
  assert.match(inspectLabels(camera,labels)[0],/clipped/);
  const eye=hana.bones.head.localToWorld(camera.position.clone().set(0,.19,.16));
  camera.position.copy(eye);
  camera.position.z+=3;
  const wing=new Group();
  wing.position.copy(eye);
  wing.position.z+=.5;
  const props=[{name:'wing',node:wing,radius:.11}];
  assert.match(inspectSightlines(camera,humans,props)[0],/masks Hana/);
  wing.position.z-=1;
  assert.deepEqual(inspectSightlines(camera,humans,props),[]);
  const aim=eye.clone().addScalar(1);
  assert.equal(attentionPose(hana,{},aim,5,{delay:9}).yaw,0);
  assert.ok(attentionPose(hana,{},aim,34).yaw>0);
  const wrist=hana.bones.handR.getWorldPosition(eye.clone());
  const elbow=hana.bones.elbowR.getWorldPosition(eye.clone());
  assert.deepEqual(reachWrist(hana,'R',wrist,elbow),[]);
  assert.match(reachWrist(hana,'R',wrist.addScalar(3),elbow)[0],/miss/);
  walk(naturalWalkPose({f:84}));
  const palm = humanVolumes(hana,'Hana').find(volume=>volume.part==='palmR');
  const desk = new Group();
  desk.rotation.y=.62;
  desk.position.copy(palm.start);
  const blockers = [{node:desk,name:'desk',min:[-.25,-.02,-.2],max:[.25,.02,.2]}];
  assert.ok(inspectBlocking({humans,blockers}).some(issue=>issue.includes('palmR intersects desk')));
  const contacts = [{name:'handle',from:hana.bones.handR,to:desk,maxGap:.01}];
  assert.deepEqual(inspectBlocking({humans,contacts}),[]);
  desk.position.x+=1;
  assert.match(inspectBlocking({humans,contacts})[0], /handle gap/);
  desk.visible=false;
  assert.match(inspectBlocking({humans,contacts})[0], /missing contact/);
  sora.root.position.copy(hana.root.position);
  sora.root.visible=false;
  assert.deepEqual(inspectBlocking({humans,blockers}),[]);
});

