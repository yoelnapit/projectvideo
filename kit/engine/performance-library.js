import {M,clamp} from './motion.js';
import {walkSegment,runningStride} from './actor.js';

export const styles={
 mint:{hero:'#38d9c2',partner:'#ff5966',sky:'#352669',light:'#ffd566',floor:'#75416a'},
 honey:{hero:'#ffb438',partner:'#4795ac',sky:'#693452',light:'#fff0ab',floor:'#994938'},
 indigo:{hero:'#8e91ff',partner:'#e26fae',sky:'#141b47',light:'#81ffe1',floor:'#36336e'}
};
export const gestures=['observe','talk','joy','surprise','sad','type','phone','pick','carry','pass','receive','place','sit','stand','turn','walk','run'];
export function performance(kind,u,{energy=1,side=1}={}){
 if(!gestures.includes(kind)||!Number.isFinite(u)||!Number.isFinite(energy)||Math.abs(side)!==1)throw Error('Invalid gesture');
 u=clamp(u);
 const v=M.smooth(u),pulse=Math.sin(u*Math.PI)**2, beat=Math.sin(u*Math.PI*4);
 const amplitude=clamp(energy,.25,1.5);
 const p={lean:0,look:0,grip:0,reach:0,drop:0,accent:0};
 switch(kind){
  case 'walk':case 'run':{
   const stride=kind==='walk'?walkSegment(u*48,{start:0,end:48,from:0,to:240,steps:4}):runningStride(32*u);
   p.stride=stride;p.accent=stride.bob/10;break;
  }
  case 'sit':case 'stand':p.drop=kind==='sit'?v:1-v;p.lean=pulse*.28;break;
  case 'turn':p.look=side*v;p.lean=.08*side*pulse;break;
  case 'joy':p.accent=pulse;p.lean=-.12*pulse;break;
  case 'surprise':p.accent=M.smooth(u*3)*(1-.55*v);p.lean=-.22*p.accent;break;
  case 'sad':p.lean=.22*v;p.drop=.08*v;break;
  case 'type':p.reach=.7;p.accent=beat*pulse;p.lean=.1;break;
  case 'phone':p.reach=.58*v;p.grip=v;p.look=.3*side*v;break;
  case 'talk':p.accent=beat*pulse;p.reach=.38*pulse;break;
  case 'pick':case 'receive':p.grip=M.smooth((u-.65)/.35);p.reach=v;p.lean=.12*v;break;
  case 'carry':p.grip=p.reach=1;break;
  case 'pass':case 'place':p.reach=1-v;p.grip=1-M.smooth(u/.35);p.lean=.12*(1-v);break;
 }
 p.accent*=amplitude;p.lean*=amplitude;
 return p;
}
export function handoff(frame,{approach,contact,release,rest}){
 if(!(approach<contact&&contact<release&&release<rest))throw Error('Invalid handoff order');
 const receive=M.smooth((frame-approach)/(contact-approach));
 const pass=M.smooth((frame-release)/(rest-release));
 return {giver:1-pass,receiver:receive,owner:frame<contact?'giver':frame<=release?'both':'receiver'};
}
export function speechAt(timeline,frame){
 const shot=timeline.shots.find(s=>s.start<=frame&&frame<s.end);
 if(!shot)throw Error('Missing cue');
 const audible=shot.speech&&frame>=shot.speech[0]&&frame<shot.speech[1];
 return {shot,lip:shot.lip&&audible?shot.speaker:null};
}
