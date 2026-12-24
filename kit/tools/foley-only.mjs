import {execFileSync} from 'node:child_process';
const legalId=x=>typeof x==='string'&&/^[\w.-]+$/.test(x);
const finite=Number.isFinite;
const words=x=>typeof x==='string'&&x.trim().length>0;
const hasEntries=x=>Array.isArray(x)?x.length>0:!!x&&(typeof x!=='object'||Object.keys(x).length>0);
export function validateFoleyOnly(t){
 const length=t.frames/t.fps;
 if(t.audioMode!=='foley-only')throw Error('Expected audioMode foley-only');
 if(!finite(length)||length<=0)throw Error('Foley needs a positive timeline duration');
 for(const key of ['narration','voiceover','music','bgm','dialogue'])
  if(hasEntries(t[key]))throw Error('Foley-only prohibits '+key);
 if(Object.values(t.speech??{}).some(hasEntries))throw Error('Foley-only prohibits dialogue/speech tracks');
 if(!Array.isArray(t.soundCues)||!t.soundCues.length||
    !Array.isArray(t.requiredFoley)||!t.requiredFoley.length||
    new Set(t.requiredFoley).size!==t.requiredFoley.length)
  throw Error('Foley-only needs soundCues and named requiredFoley events');
 const events=new Map();
 for(const c of t.soundCues){
  if(!c||!legalId(c.id)||events.has(c.id)||!['foley','ambience'].includes(c.kind)||
    !words(c.source)||!words(c.license)||!words(c.file))
   throw Error('Each Foley-only cue needs a unique id, foley/ambience kind, local file, recorded source and license');
  const start=c.start??0, offset=c.sourceStart??0, span=c.duration??(length-start);
  if(![start,offset,span].every(finite)||start<0||offset<0||span<.04||start+span>length+1e-8)
   throw Error('Invalid Foley cue interval: '+c.id);
  events.set(c.id,{id:c.id,kind:c.kind,start,duration:span,sourceStart:offset,file:c.file,source:c.source,license:c.license});
 }
 return t.requiredFoley.map(key=>{
  const e=events.get(key);
  if(!e||e.kind!=='foley')throw Error('Missing required recorded Foley effect: '+key);
  return e;
 });
}
// Probe only the selected source excerpt for each required effect, before rendering.
export function verifyFoleySources(ff,input,events){
 const rate=12000,channels=2;
 return events.map(event=>{
  const b=execFileSync(ff,['-v','error','-nostdin','-ss',String(event.sourceStart),'-i',input(event.file),
   '-t',String(event.duration),'-map','0:a:0','-ac',String(channels),'-ar',String(rate),'-f','s16le','pipe:1'],
   {maxBuffer:2*channels*rate*Math.ceil(event.duration+.5)});
  let peak=0;
  for(let i=0;i+1<b.length;i+=2)peak=Math.max(peak,Math.abs(b.readInt16LE(i)));
  if(peak<16||b.length<rate*channels*2*.025)throw Error('Missing or silent selected Foley source: '+event.id);
  return {...event,sourcePeakDbfs:+(20*Math.log10(peak/32768)).toFixed(2)};
 });
}
