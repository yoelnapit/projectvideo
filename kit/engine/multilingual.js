import {lipTrack} from './cinema.js';
import {speechAt} from './performance-library.js';

// Cue actions in frames. Extra recorded time becomes lead-in or recovery.
export function languageClock(timeline,alignment){
 const lips=lipTrack(timeline,alignment);
 return (frame,placement=.5)=>{
  const {shot,lip}=speechAt(timeline,frame);
  const span=shot.end-shot.start,n=shot.storyFrames,local=frame-shot.start;
  if(!(placement>=0&&placement<=1&&n>0&&n<=span))throw RangeError('Invalid story timing');
  const action=Math.min(n-1,Math.max(0,local-Math.round((span-n)*placement)));
  return {shot,lip,language:timeline.language,frame,local,action,
   progress:local/Math.max(1,span-1),storyFrame:shot.storyStart+action,
   viseme:(speaker,visible=true)=>lips(frame,speaker,visible),
   cue:(offset,duration)=>{
    if(offset<0||duration<=0||offset+duration>n)throw RangeError('Physical beat too long for scene '+shot.id);
    return Math.max(0,Math.min(1,(action-offset)/Math.max(1,duration-1)));
   }};
 };
}
export async function loadLanguage(){
 const [timeline,alignment]=await Promise.all(['timeline','lips'].map(async file=>{
  const r=await fetch(file+'.json');
  if(!r.ok)throw Error('Missing '+file);
  return r.json();
 }));
 return {timeline,clock:languageClock(timeline,alignment)};
}
