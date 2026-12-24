import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFoleyOnly} from './foley-only.mjs';
import {spatialFilters} from './studio-run.mjs';
const cue={id:'shutter',file:'camera.mp3',kind:'foley',source:'recorded camera',license:'CC0',start:.5,sourceStart:.14,duration:.18};
const plan={audioMode:'foley-only',frames:30,fps:30,requiredFoley:['shutter'],soundCues:[cue]};
test('valid Foley manifest retains exact source trim and timeline anchor',()=>{
 assert.deepEqual(validateFoleyOnly(plan),[cue]);
 assert.match(spatialFilters(cue,1),/^atrim=start=0.14:duration=0.18,asetpts=PTS-STARTPTS,/);
 assert.match(spatialFilters(cue,1),/adelay=24000S:all=1$/);
});
test('effect requirements are not met by missing or mislabeled ambient track',()=>{
 for(const t of [{...plan,soundCues:[]},{...plan,requiredFoley:['other']},
  {...plan,soundCues:[{...cue,kind:'ambience'}]},{...plan,requiredFoley:['shutter','shutter']}])
  assert.throws(()=>validateFoleyOnly(t),/needs|Missing/);
});
test('no voice, music, dialogue or uncredited file in Foley-only mode',()=>{
 for(const t of [{...plan,narration:'voice.wav'},{...plan,music:'music.mp3'},
  {...plan,speech:{Bento:[{start:0,end:1,sound:'a'}]}},{...plan,soundCues:[{...cue,license:''}]}])
  assert.throws(()=>validateFoleyOnly(t));
});
test('cue intervals stay within the native timeline',()=>{
 for(const c of [{...cue,start:.9},{...cue,duration:.01},{...cue,sourceStart:-.1},{...cue,duration:Infinity}])
  assert.throws(()=>validateFoleyOnly({...plan,soundCues:[c]}),/interval/);
});
