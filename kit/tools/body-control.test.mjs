import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from '../engine/lib/three.module.js'
import {loadActor} from '../engine/glb-actor.js'
import {raniDriver} from '../engine/rani-motion.js'
import {stageLanes,solveBody,capturePose} from '../engine/body-control.js'
import {importBVH} from './import-bvh.mjs'

test('BVH neutral calibration and sample interpolation',()=>{
 const tree=['Spine','Head','LeftArm','RightArm'].map(n=>'JOINT '+n+' { CHANNELS 3 Zrotation Xrotation Yrotation }').join('\n')
 const data=[5,15,25,35,45].map(x=>[0,x,...Array(10).fill(0)].join(' ')).join('\n')
 const clip=importBVH(tree+'\nMOTION\nFrames: 5\nFrame Time: 0.1\n'+data)
 assert.equal(clip.samples[0][1],0)
 assert.ok(Math.abs(capturePose({},clip,3,20).tilt-.2618)<.001)
 assert.throws(()=>importBVH(tree+'\nMOTION\nFrames: 5\nFrame Time: 0.1\n0'))
})
test('walk lane clears box and other actor',()=>{
 const actor={root:new Scene()},other={root:new Scene()}
 other.root.position.x=.8
 stageLanes([{name:'A',actor},{name:'B',actor:other}],{walks:{A:{distance:2}}},[{node:new Scene(),min:[-.1,0,1],max:[.1,1,1.3]}])
 assert.ok(actor.root.position.x<-.42)
})
for(const name of ['Bento-V7','Hana'])test(name+' extended reach keeps planted feet and reports impossible goals',async t=>{
 const actor=await loadActor(new Scene(),new Response(await readFile(new URL('../../characters/humans/models/'+name+'.glb',import.meta.url))))
 t.after(()=>actor.dispose())
 const drive=raniDriver(actor),pos=n=>actor.bones[n].getWorldPosition(new Vector3())
 drive({})
 const feet=['footL','footR'].map(pos),a=pos('armR'),b=pos('elbowR')
 const target=a.clone().add(new Vector3(0,0,a.distanceTo(b)+b.distanceTo(pos('handR'))+.034))
 const p={frame:5,arms:{R:{reach:{target,pole:a.clone().add(new Vector3(.4,-.4,0)),start:0,contact:3,release:6,end:9}}}}
 assert.ok(drive(p).some(e=>e.startsWith('wrist')))
 assert.deepEqual(solveBody(actor,drive,p),[])
 for(const [i,k] of ['footL','footR'].entries())assert.ok(pos(k).distanceTo(feet[i])<.001)
 target.z+=3
 assert.ok(solveBody(actor,drive,p).some(e=>e.startsWith('wrist')))
})
