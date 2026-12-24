import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {Box3,Scene} from '../engine/lib/three.module.js'
import {createRoom,raniContacts} from '../engine/environment.js'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver,studyPose} from '../engine/rani-motion.js'
import {buildCharacter} from './character.mjs'

const project=new URL('../../characters/humans/',import.meta.url)
for(const id of ['rani','sari']) test(id+' live room contacts',async t=>{
  const file=id==='rani'?new URL('models/Rani-16.2.glb',project):
    (await buildCharacter(JSON.parse(await readFile(new URL('profiles/sari.json',project))),
      fileURLToPath(new URL('models/variants',project)))).file
  const bytes=await readFile(file)
  t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
  const scene=new Scene(), actor=await loadActor(scene,'cast.glb')
  const scale=actor.profile?.scale??1
  const room=createRoom({scale,items:[{type:'bench',id:'seat',z:-.355*scale},{type:'table',id:'desk',x:1.2*scale}]})
  scene.add(room.root)
  t.after(()=>{actor.dispose();room.dispose()})
  const pose=raniDriver(actor), inspect=raniContacts(actor,room,'seat')
  const seat=room.objects.get('seat'), desk=room.objects.get('desk')
  const body=new Box3(), table=new Box3()
  let minTable=Infinity, maxError=0, minSeat=Infinity,maxSeat=-Infinity
  for(let f=0;f<255;f++){
    const p=studyPose(f), seated=f>=130&&f<=145
    seat.visible=f>=97&&f<180
    assert.deepEqual(pose(p),[],String(f))
    const result=inspect({feet:p.feet,seated})
    assert.deepEqual(result.issues,[],f+' '+JSON.stringify(result))
    for(const side of ['L','R']) maxError=Math.max(maxError,Math.abs(result.gaps[side]-p.feet[side].lift*scale))
    // A separating X interval proves clearance for this fixed side table.
    body.setFromObject(actor.root,true)
    table.setFromObject(desk)
    const clearance=table.min.x-body.max.x
    assert.ok(clearance>0, f+" desk clearance "+clearance)
    minTable=Math.min(minTable,clearance)
    if(seated){
      assert.ok(Number.isFinite(result.seatGap))
      minSeat=Math.min(minSeat,result.seatGap)
      maxSeat=Math.max(maxSeat,result.seatGap)
    }
  }
  t.diagnostic('mm max sole error, seated min/max, min table X '+[maxError,minSeat,maxSeat,minTable].map(x=>(1000*x).toFixed(3)).join(' '))
  pose(studyPose(135))
  assert.ok(inspect({seated:true}).issues.includes('seat gap'))
  seat.visible=true
  seat.position.x=-1
  assert.ok(inspect({seated:true}).issues.includes('seat gap'))
  seat.position.x=0
  seat.scale.y*=1.1
  assert.ok(inspect({seated:true}).issues.includes('seat penetration'))
  seat.visible=false
  pose(studyPose(60))
  inspect()
  const bounds=new Box3().setFromObject(actor.root,true)
  assert.deepEqual(room.inspect(bounds),[])
  desk.position.x=0
  assert.ok(room.inspect(bounds).includes('actor overlaps desk'))
  room.root.position.set(4,.01,0)
  const {issues}=inspect()
  for(const side of ['L','R']){
    assert.ok(issues.includes('sole '+side))
    assert.ok(issues.includes('outside floor '+side))
  }
})
