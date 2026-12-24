import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,Scene} from '../engine/lib/three.module.js'
import {createRoom,roomPlan} from '../engine/environment.js'

test('room cache normalizes defaults and keeps instances independent',()=>{
  const a=createRoom(), b=createRoom({width:5,seed:0})
  assert.equal(a.plan,b.plan)
  assert.throws(()=>{a.plan.items[0].x=8})
  a.objects.get('bench0').position.x=9
  assert.deepEqual(b.inspect(),[])
  assert.notEqual(roomPlan({seed:1}).wall,a.plan.wall)
  for(let seed=2;seed<36;seed++) roomPlan({seed})
  assert.notEqual(roomPlan(),a.plan)
  assert.deepEqual(roomPlan(),a.plan)
  new Scene().add(a.root)
  a.dispose()
  assert.equal(a.root.parent,null)
  b.dispose()
})

test('Rani seat and floor anchors follow scale and translation',()=>{
  for (const scale of [.9,1,1.12]) {
    const room=createRoom({scale})
    room.root.position.set(2,.3,-1)
    assert.deepEqual(room.inspect(),[])
    const point=id=>room.anchors.get(id).getWorldPosition(new Vector3())
    assert.deepEqual(point('floor'),room.root.position)
    const seat=point('bench0')
    assert.ok(seat.distanceTo(new Vector3(2,.3+.278*scale,-1-.355*scale))<1e-8)
    const actor=new Box3(seat.clone().addScalar(-.05),seat.clone().addScalar(.05))
    actor.min.y=seat.y
    assert.deepEqual(room.inspect(actor),[])
    actor.min.y-=.002
    assert.deepEqual(room.inspect(actor),['actor overlaps bench0'])
    room.dispose()
  }
})

test('live prop clearance distinguishes touching, hidden and unsupported props',()=>{
  const room=createRoom({width:3,items:[{type:'bench'},{type:'table',x:.72}]})
  const table=room.objects.get('table1')
  assert.deepEqual(room.inspect(),[])
  table.position.x=.71
  assert.deepEqual(room.inspect(),['table1 overlaps bench0'])
  table.visible=false
  assert.deepEqual(room.inspect(),[])
  table.visible=true
  table.position.x=1.2
  assert.deepEqual(room.inspect(),['table1 outside floor'])
  table.position.set(1,.01,0)
  assert.deepEqual(room.inspect(),['table1 outside floor'])
  room.dispose()
})

test('invalid layout inputs fail before scene construction',()=>{
  const item={type:'bench',id:'seat'}
  for(const spec of [{typo:1},{width:NaN},{scale:0},{seed:1.1},{items:[item,item]},
    {items:[{type:'constructor'}]},{items:[{...item,id:'floor'}]},{items:[{...item,z:Infinity}]}])
    assert.throws(()=>createRoom(spec))
})
