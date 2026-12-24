import fs from 'node:fs'
const rate=48000,N=rate*86,L=new Float32Array(N),R=new Float32Array(N)
const {sin,cos,exp,PI}=Math
const read=name=>{const b=fs.readFileSync('work/'+name+'.raw');return new Float32Array(b.buffer,b.byteOffset,b.length/4)}
function note(time,midi,duration,amp,pan,style='felt'){
 const freq=440*2**((midi-69)/12),s=Math.round(time*rate),w=freq*2*PI
 for(let i=0;i<duration*rate&&s+i<N;i++){
 const t=i/rate,tail=Math.min(1,(duration-t)*2.7)
 const phi=w*t+.025*sin(t*21)
 const env=style==='pad'?Math.min(1,t*1.7)*Math.min(1,(duration-t)*1.45):Math.min(1,t*53)*exp(-t*(style==='pluck'?4.3:1.42))*tail
 const wave=style==='pad'?.38*sin(phi)+.32*sin(phi*1.0018)+.30*sin(phi*.9984)+.09*sin(2*phi):sin(phi)+.32*exp(-t*2.5)*sin(2.003*phi)+.11*exp(-t*3)*sin(3.012*phi)+.042*sin(4.012*phi)
 const a=amp*env*wave;L[s+i]+=a*(1-pan);R[s+i]+=a*(1+pan)
 }}
const chords=[[50,57,61,66],[47,54,57,62],[43,50,57,59],[45,52,59,62],[42,49,57,61],[40,47,55,62]]
function play(t,d,i,bright=false){
 const chord=chords[i]
 chord.forEach((n,k)=>note(t+k*.033,n,d+.64,.0042,(k-1.5)*.22,'pad'))
 note(t,chord[0]-12,d,.008,-.05)
 if(bright)for(let j=0;j<6;j++)note(t+j*d/6,chord[[0,1,2,3,1,2][j]]+12,1.5,.0072*(j%3?.7:1),j%2?.3:-.3,'pluck')
}
for(const [t,d,i] of [[.12,4,0],[4.16,3.4,1],[10,3.5,4],[13.58,2.4,0],[16,2,1],[18.6,2.7,2],[21.3,3.4,3],[24.7,3.3,5],[29.6,3,1],[32.6,3.1,2],[35.7,3.7,3]])play(t,d,i)
for(const [t,p] of [[.2,69],[1.2,73],[2.7,76],[4.6,66],[11.6,61],[14,73],[15,76],[16.25,69],[17,66],[18,61],[22,64],[24.8,62],[28.2,59],[30,62],[32.5,69],[34,73],[35.8,76],[37.2,81],[38.2,76]])note(t,p,2.8,.012,.15)
;[0,4,2,3,1,2,3,0].forEach((v,i)=>play(39.5+i*1.95,1.95,v,true))
;[78,76,73,69,74,73,69,66,71,74,76,81,78,76,73,69].forEach((v,i)=>note(39.62+i*.975,v,2,.009,-.13))
;[1,5,3,4].forEach((c,i)=>play(55.34+2.16*i,2.16,c))
;[0,1,2,3,0,4,2].forEach((v,i)=>play(64+i*1.57,1.57,v,true))
;[66,69,73,74,76,78,81].forEach((v,i)=>note(64+i*1.57,v,2,.013,.13))
for(const [t,p] of [[79.82,54],[80.89,61],[81.51,64],[82.4,69],[83.34,73],[84.15,78]])note(t,p,1.85,.015,-.16)
play(82.4,2.7,0)
for(let i=0;i<N;i++){
 if(i>8602)L[i]+=.16*R[i-8602]
 if(i>12771)R[i]+=.15*L[i-12771]
 const fade=Math.min(1,(N-i)/31000);L[i]*=fade;R[i]*=fade
}
function sample(file,start,offset,dur,gain,fade){
 const x=read(file)
 for(let j=0;j<dur*rate;j++){
 const v=x[Math.round(offset*rate)+j]*gain*Math.min(1,j/(fade*rate),(dur*rate-j)/(fade*rate))
 const k=Math.round(start*rate)+j
 L[k]+=v;R[k]+=v*.9
 }}
sample('traffic',7.47,0,2.94,.067,.47)
sample('shoe',78.98,5.41,.98,1.63,.065)
for(const lang of ['id','en','bed']){
 const v=lang==='bed'?null:read(lang+'-sync')
 const y=new Float32Array(N*2)
 for(let i=0;i<N;i++){
 const voice=v?v[i]*.93:0
 y[i*2]=voice+L[i];y[i*2+1]=voice+R[i]
 if(!Number.isFinite(y[i*2])||Math.abs(y[i*2])>=1||Math.abs(y[i*2+1])>=1)throw Error('mix '+i)
 }
 fs.writeFileSync('work/'+lang+'-mix.raw',Buffer.from(y.buffer))
}
