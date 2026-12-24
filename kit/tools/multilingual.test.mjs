import test from 'node:test';
import assert from 'node:assert/strict';
import {languageClock} from '../engine/multilingual.js';
const make=(n,lip=true)=>languageClock({fps:30,language:'id',shots:[
 {id:1,start:0,end:n,storyStart:0,storyFrames:30,speech:[1,n-1],lip,speaker:'A'}]},
 {phonemes:[{start:0,end:2,symbol:'a'}]});
test('timed voice, monologue and offscreen gating',()=>{
 const at=make(50);
 assert.equal(at(10).viseme('A').open,1);
 assert.equal(at(10).viseme('A',false),null);
 assert.equal(at(10).viseme('B'),null);
 assert.equal(at(0).viseme('A'),null);
 assert.equal(make(50,false)(10).viseme('A'),null);
});
test('extra speech does not stretch physical motion',()=>{
 const a=make(30),b=make(50);
 for(let f=0;f<30;f++)assert.equal(a(f).cue(4,23),b(f+10).cue(4,23));
 assert.equal(b(49).storyFrame,29);
 assert.throws(()=>b(12).cue(0,31));
});
