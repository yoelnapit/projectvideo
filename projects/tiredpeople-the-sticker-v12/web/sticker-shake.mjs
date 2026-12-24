
// Delivery-frame pacing: long pauses are cut; contact timing gets breathing
// room. A monotonic cubic returns the source pose time without hard speed cuts.
const K=[[0,0],[17,27],[64,86],[74,98],[103,138],[113,153],[126,166],[138,191],[155,215],[171,231],[188,249],[207,276],[219,298],[224,305],[288,356],[299,375],[319,396],[347,424],[371,448],[394,486],[413,516],[446,565],[465,588]];
export function storyClock(f){
 let i=0;while(i<K.length-2&&f>K[i+1][0])i++;
 const [a,b]=[K[i],K[i+1]],d=(b[1]-a[1])/(b[0]-a[0]),dt=b[0]-a[0],t=Math.max(0,Math.min(1,(f-a[0])/dt));
 const harmonic=(a,b)=>2*a*b/(a+b), p=K[i-1],q=K[i+2];
 const l=p?harmonic((a[1]-p[1])/(a[0]-p[0]),d):d;
 const r=q?harmonic(d,(q[1]-b[1])/(q[0]-b[0])):d;
 return (2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*l*dt+(-2*t**3+3*t*t)*b[1]+(t**3-t*t)*r*dt;
}
export function editClock(e){let lo=0,hi=465;for(let i=0;i<45;i++){const f=(lo+hi)*.5;if(storyClock(f)<e)lo=f;else hi=f}return (lo+hi)*.5}

// Fixed forearm and neutral deviation. These are local wrist flexion
// key poses in radians, not target offsets. Quick negative snaps followed
// by longer incomplete resets; no forearm roll participates in the shake.
const H=[[217,-.08],[229,-.08],[234,.35],[237,-.52],[240,-.33],[245,.12],[251,.36],[254,-.66],[256,-.50],[260,.13],[265,.30],[267,-.71],[270,-.45],[274,.16],[277,.04],[282,-.11],[286,-.08],[298,-.08]];
function waveAt(f){
 let i=0;while(i<H.length-2&&f>H[i+1][0])i++;
 const [a,b]=[H[i],H[i+1]],dt=b[0]-a[0],d=(b[1]-a[1])/dt,t=Math.max(0,Math.min(1,(f-a[0])/dt));
 const monotone=(a,b)=>a*b<=0?0:2*a*b/(a+b);
 const p=H[i-1],q=H[i+2],l=p?monotone((a[1]-p[1])/(a[0]-p[0]),d):0,r=q?monotone(d,(q[1]-b[1])/(q[0]-b[0])):0;
 return (2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*l*dt+(-2*t**3+3*t*t)*b[1]+(t**3-t*t)*r*dt;
}
export function shakeBeat(f,{s,pulse,g}){
 const stay=pulse(f,215,229,286,296),rise=pulse(f,217,229,282,291);
 const hold=pulse(f,220,230,283,291);
 const wave=waveAt(f),drag=Math.max(-.6,Math.min(.6,-waveAt(f-1.4)));
 const flutter=Math.abs(waveAt(f)-waveAt(f-1.15))*.9*hold;
 const follow=-waveAt(f-2.25),middle=-waveAt(f-1.1),ring=-waveAt(f-1.75),little=-waveAt(f-2.65);
 return {stay,rise,hold,wave,drag,flutter,follow,middle,ring,little,check:pulse(f,279,285,292,298),lock:pulse(f,224,230,283,291)};
}
