import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {human} from '../engine/human.js'
import {travelStep} from '../engine/cloth-motion.js'
const vec=(...a)=>new Vector3(...a)
const actor=()=>human(new Scene(),{x:0,bun:true,side:-1,color:'#ef5950',outfit:'dress',articulated:true,build:1.05})
const rest={grip:0,lookAt:vec(0,1.7,4),pitch:0,yaw:0,lean:0,sway:0,blink:0,accent:0,breath:0,open:0}
for(const run of [false,true])test('planted feet stay fixed under acceleration '+(run?'run':'walk'),()=>{
 let prev,air=false,both=false
 for(let i=0;i<=480;i++){
  const z=4*(i/480)**2, g=travelStep(z,{run,step:run?.632:.403})
  const points=[]
  for(const s of [-1,1]){
   const q=g.steps[s]
   assert.ok(Number.isFinite(q.y)&&q.y>=0)
   if(q.planted){
    assert.equal(q.y,0)
    points[s]=z+q.z
    if(prev?.[s]!=null)assert.ok(Math.abs(prev[s]-points[s])<1e-8)
   }
  }
  air ||= points[-1]==null && points[1]==null
  both ||= points[-1]!=null && points[1]!=null
  prev=points
 }
 assert.equal(air,run);assert.equal(both,!run)
})
test('reject degenerate travel and invalid step lengths',()=>{
 for(const step of [0,-1,NaN,.8])assert.throws(()=>travelStep(1,{step}))
 assert.throws(()=>travelStep(NaN))
})
test('knees and intermediate leg surfaces remain behind the fabric in the seated and travelling poses',()=>{
 const a=actor(), uv=a.dress.cloth.geometry.attributes.uv.array.slice()
 function inspect(opts){
  a.pose({...rest,...opts})
  assert.deepEqual(a.dress.hits(),[])
  assert.ok(a.tucked())
  const p=a.dress.cloth.geometry.attributes.position
  assert.ok(p.array.every(Number.isFinite))
  assert.deepEqual(a.dress.cloth.geometry.attributes.uv.array,uv)
  for(const {joints} of a.legs){
   for(const mesh of [joints.thigh.mesh,joints.shin.mesh,joints.knee]){
    const vertices=mesh.geometry.attributes.position
    if(mesh!==joints.knee)assert.ok(mesh.geometry.parameters.heightSegments>=16)
    // Independent front silhouette check against actual triangle edges.
    for(let i=0;i<vertices.count;i+=5){
     const point=vec().fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrix)
     const r=20*(p.getY(0)-point.y)/(p.getY(0)-p.getY(20*49))
     if(r<0||r>=20||point.z<0)continue
     const row=Math.floor(r),t=r-row
     function at(j,fn){let k=49*row+j;return (1-t)*p[fn](k)+t*p[fn](k+49)}
     let j=12
     while(j<36&&at(j+1,'getX')<point.x)j++
     assert.ok(j<36)
     let u=(point.x-at(j,'getX'))/(at(j+1,'getX')-at(j,'getX'))
     assert.ok(u>=0&&point.z<at(j,'getZ')*(1-u)+u*at(j+1,'getZ'))
    }
   }
  }
 }
 for(let i=0;i<=42;i++)inspect({...travelStep(i*.023),walking:1})
 for(let i=0;i<=12;i++)inspect({dip:.46*i/12})
 inspect({seated:1,dip:.283,steps:{'-1':{z:.459},1:{z:.459}}})
 a.legs[0].joints.knee.position.z+=.41
 assert.ok(a.garmentHits().includes('leg outside dress'))
})
test('both hands retain independent world targets with foot motion',()=>{
 const a=actor(),target=vec(-.353,1.218,.423),second=vec(.353,1.218,.423)
 const arms=a.pose({...rest,...travelStep(.21),walking:1,target,second})
 for(const l of arms)assert.ok(l.wrist.distanceTo(l.side===-1?target:second)<.001)
})
test('free arms oppose the leading foot, partial step coordinates are safe',()=>{
 const a=actor()
 for(const run of [false,true]){
  const g=travelStep(run?.18:.11,{run})
  const arms=a.pose({...rest,...g,walking:1,twist:.32})
  const z=s=>arms.find(l=>l.side===s).wrist.z
  assert.ok((z(1)-z(-1))*(g.steps[1].z-g.steps[-1].z)<0)
 }
 a.pose({...rest,walking:1,steps:{1:{z:.1},'-1':{z:-.1}}})
 assert.ok(a.legs.every(l=>Number.isFinite(l.miss)))
 assert.throws(()=>a.pose({...rest,walking:1,steps:{1:{z:NaN},'-1':{}}}),RangeError)
})
