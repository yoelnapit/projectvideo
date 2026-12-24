import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {loadActor} from '../engine/glb-actor.js'
import {Scene} from '../engine/lib/three.module.js'
import {dressCast} from '../engine/cast-design.js'
import {inspectMouth} from '../engine/mouth-surface.js'
import {raniDriver} from '../engine/rani-motion.js'
import {actingReview} from './acting-review.mjs'
import {speechShape} from '../engine/acting-studio.js'

test('adjacent vowels blend without a false closure and bilabials seal',()=>{
 const track=['a','o','m','i'].map((sound,i)=>({sound,start:i*6,end:i*6+6}))
 assert.ok(speechShape(track,5)[0]>.85&&speechShape(track,6)[0]>.85)
 assert.equal(speechShape(track,12)[0],0)
})
test('review links to actual speech frames and physical contacts',()=>{
 const html=actingReview({frames:24,shots:[{start:0,end:24}],speech:{A:[{sound:'m',start:4,end:7}]},props:[{start:6,end:10}]},{flags:[]},'draft-eevee',true)
 assert.match(html,/f0005\.jpg\.png/)
 assert.match(html,/Mouth \/m\//)
 assert.match(html,/Contact/)
})
const dir=new URL('../../characters/humans/models/',import.meta.url)
for(const file of await readdir(dir)){
 if(!file.endsWith('.glb')||/^rani/i.test(file))continue
 test(file+' expressions stay ordered and seek-stable',async t=>{
  const actor=await loadActor(new Scene(),new Response(await readFile(new URL(file,dir))))
  t.after(()=>actor.dispose())
  dressCast([{name:file.slice(0,-4)+'-0',actor}])
  const drive=raniDriver(actor),g=actor.meshes.find(m=>m.material.name==='MouthLine').geometry
  const p=g.attributes.position,n=g.index.getX(2)-1
  const gap=()=>p.getY(p.count-n+(n>>1))-p.getY(n>>1)
  drive({})
  const neutral=p.array.slice(),closed=gap()
  for(const emotion of ['sad','surprised','worried','amused']){
   for(const speech of [[0,1],[.89,.69],[1,1.18]]){
    drive({emotion,speech,smile:.8,face:{cornerR:.7,pucker:.3}})
    assert.deepEqual(inspectMouth(actor),[])
    assert.ok(gap()>0&&gap()<.045)
   }
  }
  drive({emotion:'surprised',face:{seal:1}})
  assert.ok(Math.abs(gap()-closed)<.00001)
  drive({speech:[1,1]})
  assert.ok(gap()>closed*5)
  drive({})
  assert.deepEqual(p.array,neutral)
  p.setY(1,p.getY(1)+.1)
  assert.ok(inspectMouth(actor).length)
 })
}
