import {MathUtils as M} from './lib/three.module.js'

// Fixed-tick damped hem spring. The rest surface is a unilateral body constraint.
export function garmentTrack(member,timeline,walk){
 const {frames,fps,gravity=9.81}=timeline
 const rate=120,dt=1/rate,n=Math.ceil(frames*rate/fps)+1
 const baked=new Float32Array(n),rain=timeline.weather==='rain'
 const start=(walk?.startFrame??0)/fps,end=(walk?.endFrame??0)/fps
 let y=0,v=0
 for(let i=0;i<n;i++){
  const t=i*dt,wind=(rain?1:.48)*Math.sin(1.65*t+member.name.length)
  const phase=walk?(t-start)/(end-start):0
  const step=phase>0&&phase<1?Math.sin(Math.PI*walk.steps*phase)*M.smootherstep(Math.min(phase,1-phase),0,.14):0
  const external=.64*step+.29*wind
  v+=dt*(external-(rain?19:14)*v-(125+gravity*6)*y)
  y+=dt*v
  if(Math.abs(y)>.006){y=Math.sign(y)*.006;v*=.12}
  baked[i]=y
 }
 return f=>baked[M.clamp(Math.round(f*rate/fps),0,n-1)]
}

// Two damped links per axis. Bake each frame once even when rendering in reverse.
export function followThrough({frames,fps,gravity=9.81,weather},sample){
 const values=[], wet=weather==='rain'
 const chains=Array.from({length:4},()=>[0,0,0,0])
 let previous
 return frame=>{
  while(values.length<=frame){
   const f=values.length,p=sample(f)
   const input=[p.yaw??0,p.pitch??0,p.twist??0,p.travel??0]
   const steps=Math.ceil(120/fps),dt=1/(fps*steps)
   const out=input.map((x,k)=>{
    const speed=previous?M.clamp((x-previous[k])*fps,-5,5):0
    let [a,v,b,w]=chains[k]
    const stiff=(k<2?182:265)+gravity*5,drag=(wet?1.38:1)*Math.sqrt(stiff)
    for(let i=0;i<steps;i++){
     v+=dt*(-stiff*a-drag*v-speed*(k===3?1.4:.52))
     a=M.clamp(a+dt*v,-.012,.012)
     w+=dt*(stiff*(a-b)-drag*w*.83)
     b=M.clamp(b+dt*w,-.016,.016)
    }
    chains[k]=[a,v,b,w]
    return b
   })
   previous=input
   values.push(out)
  }
  return values[frame]
 }
}

// Inertial counterbalance is applied before solving the wrists. Preserve foot targets.
export function carryBalance(p,spec,side,amount){
 const mass=spec.mass??({cup:.32,book:.5,phone:.18,pen:.015})[spec.kind]??0
 const load=M.clamp(mass/5,0,1)*amount
 if(!load)return
 const s=side==='R'?1:-1
 p.leanRoll=(p.leanRoll??0)+s*.062*load
 p.tilt=(p.tilt??0)-.043*load
 p.drop=(p.drop??.014)+.021*load
 p.shift=(p.shift??0)-s*.018*load
}

export function identityMotion(p,dna={},strength=1){
 const {armScale=1,posture=0,headBias=0}=dna
 if(![armScale,posture,headBias].every(Number.isFinite)||armScale<.75||armScale>1.25||Math.abs(posture)>.07||Math.abs(headBias)>.08)throw Error('Unsafe motion profile')
 const arms={...p.arms}
 for(const k of ['L','R'])if(arms[k]&&!arms[k].reach&&!arms[k].gesture)arms[k]={...arms[k],swing:(arms[k].swing??0)*M.lerp(1,armScale,strength)}
 return {...p,arms,tilt:(p.tilt??0)+posture*strength,roll:(p.roll??0)+headBias*strength}
}
