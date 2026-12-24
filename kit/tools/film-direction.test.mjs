import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/lib/three.module.js';
import {planShot} from '../engine/camera-direction.js';
import {storybookLight} from '../engine/anime-look.js';
import {paintedVista,createGhibliWorld} from '../engine/ghibli-env.js';

const anchors = {eyes:{point:[0,1.4,0],face:true},feet:{point:[0,0,0]},hand:{point:[.3,1,.46]}};

test('director avoids a blocked angle, holds side, and reproduces a focus pull after seeking',()=>{
  const camera=new T.PerspectiveCamera(35,9/16,.06,140);
  const column=new T.Mesh(new T.BoxGeometry(.26,4,.1));
  column.position.set(0,1,1);
  const shot=planShot(camera,[anchors],{intent:'dialogue',angles:[0,42,180],side:1,
    blockers:[column],minDistance:3,focusOn:'eyes',rackTo:'hand'});
  assert.equal(shot.yaw,42);
  const start=shot.apply(camera,anchors,0);
  assert.deepEqual(start.issues,[]);
  const initial=camera.position.clone();
  assert.notEqual(shot.apply(camera,anchors,1).focus,start.focus);
  assert.deepEqual(shot.apply(camera,anchors,0),start);
  assert.deepEqual(camera.position,initial);
  assert.throws(()=>planShot(camera,[anchors],{angles:[88],side:1,intent:'reveal'}),/action line/);
});

test('all camera intentions fit portrait and landscape across the move',()=>{
  for(const aspect of [9/16,16/9]){
    const camera=new T.PerspectiveCamera(35,aspect,.06,140);
    for(const intent of ['establish','reaction','reveal','dialogue','insert','farewell']){
      const shot=planShot(camera,[anchors],{intent,lead:.15});
      for(let i=0;i<=30;i++)assert.deepEqual(shot.apply(camera,anchors,i/30).issues,[]);
    }
  }
});

test('vista is repeatable and night lighting has distinct fog and a warm bounce',()=>{
  const a=paintedVista({city:true,mood:'night'}), b=paintedVista({city:true,mood:'night'});
  assert.equal(a.children.length,3);
  assert.deepEqual(a.children[1].geometry.attributes.position.array,b.children[1].geometry.attributes.position.array);
  const scene=new T.Scene();
  const rig=storybookLight(scene,null,{mood:'night'});
  const world=createGhibliWorld(scene,{mood:'night'});
  world.update(1.2);
  assert.ok(rig.bounce.color.r>rig.bounce.color.b);
  assert.equal(scene.fog.color.getHexString(),'354367');
  assert.ok(world.ridges.parent===scene);
});
