import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {basename} from 'node:path';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./context.mjs',import.meta.url));
const projectsDir=fileURLToPath(new URL('../../projects',import.meta.url));
const run=(...args)=>execFileSync(process.execPath,[cli,...args],{encoding:'utf8',stdio:'pipe'});
function withTempProject(t,setup){
 mkdirSync(projectsDir,{recursive:true});
 const dir=mkdtempSync(projectsDir+'/_tmp_ctx_');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 setup(dir);
 return basename(dir);
}
test('topics retain distinct phases and skip duplicates',()=>{
 const intake=run('intake');
 assert.match(intake,/direct\.py/);
 assert.doesNotMatch(intake,/produce\.py/);
 assert.equal(run('intake','intake'),intake);
 assert.match(run('delivery'),/produce\.py/);
});
test('shot view retains the action and adjacent cuts',t=>{
 const slug=withTempProject(t,dir=>{
  mkdirSync(dir+'/web');
  writeFileSync(dir+'/web/scene.mjs','export function stage(){}\n');
  writeFileSync(dir+'/web/timeline.json',JSON.stringify({
   frames:180,
   shots:[1,2,3,4,5,6].map(id=>({
    id,start:(id-1)*30,end:id*30,mode:'3d',speaker:id===3?'AYU':'RANI',
    text:id===3?'Ayu menerima bola':'Dialog '+id,direction:{motion:['idle']}
   }))
  }));
 });
 const get=n=>run('--project',slug,'web','--shot',n);
 const s=get('3');
 assert.match(s,/Ayu menerima bola/);
 assert.deepEqual(s.match(/^#\d+/gm),['#2','#3','#4']);
 assert.deepEqual(get('1').match(/^#\d+/gm),['#1','#2']);
 assert.deepEqual(get('6').match(/^#\d+/gm),['#5','#6']);
 for(const n of ['0','2.3','99'])assert.throws(()=>get(n));
 assert.match(run('--project',slug),/scene\.mjs/);
});

test('brief mode preserves dialogue and adjacent cues in less space',t=>{
 const slug=withTempProject(t,dir=>{
  mkdirSync(dir+'/web');
  writeFileSync(dir+'/web/timeline.json',JSON.stringify({
   frames:120,
   shots:[
    {id:1,start:0,end:60,mode:'3d',speaker:'LINA',lip:true,speech:['id','f'],
     text:'Where did all the stars go',direction:{motion:['walk','sit'],camera:['wide'],expression:['calm']}},
    {id:2,start:60,end:120,mode:'3d',speaker:'MIRA',text:'Look up',direction:{motion:['stand']}}
   ]
  }));
 });
 const args=['--project',slug,'--shot','1'];
 const brief=run(...args,'--brief');
 assert.ok(brief.length<run(...args).length);
 assert.match(brief,/LINA.*walk\+sit/);
 assert.match(brief,/Where did all the stars go/);
 assert.match(brief,/#2 .*MIRA/);
 assert.throws(()=>run('--project',slug,'--brief'));
});

test('studio topic is selective and deduplicated',()=>{
 const cue=run('studio')
 assert.match(cue,/studioLight/)
 assert.match(cue,/checkLook/)
 assert.doesNotMatch(cue,/travelStep/)
 assert.equal(run('studio','studio'),cue)
})

test('V16 guidance separates cast and room and stays compact',()=>{
 const cast=run('hybrid'), room=run('room')
 assert.match(cast,/Rani-16\.2\.glb/)
 assert.match(cast,/raniDriver/)
 assert.doesNotMatch(cast,/createRoom/)
 assert.match(room,/room\.inspect/)
 assert.match(room,/checkStage/)
 assert.equal(run('room','hybrid','room'),room+cast)
 assert.ok(cast.length+room.length<run('studio','movement').length)
})

test('every registered topic resolves to a section',()=>{
 const keys=run().split('\n')[0].trim().split(' ').slice(1)
 assert.equal(run(...keys).match(/^## /gm).length,keys.length)
})
