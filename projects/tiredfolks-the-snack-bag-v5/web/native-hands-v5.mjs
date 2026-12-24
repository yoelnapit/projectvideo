
import * as T from './lib/three.module.js';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const source={L:{thumb:13996,index:14064,bone:'handR'},R:{thumb:9474,index:9509,bone:'handL'}};
const refs={L:{thumb:[.43666494,.62753707,.05164291],index:[.44182482,.62580127,.04093449]},
 R:{thumb:[-.43669876,.62731844,.05187476],index:[-.44123301,.62537879,.04060919]}};
export function nativeHands(B){
 const skin=B.meshes.find(m=>m.material?.name==='SoftPeach');
 if(!(skin instanceof T.SkinnedMesh))throw Error('Expected intact Bento-V9 skin');
 const {position,normal,skinIndex}=skin.geometry.attributes;
 return Object.fromEntries(Object.entries(source).map(([k,r])=>{
  const ids={},hand=B.bones[r.bone];
  for(const n of ['thumb','index']){
   const idx=r[n],wanted=v(...refs[k][n]),rest=v().fromBufferAttribute(position,idx);
   if(rest.distanceTo(wanted)>1e-6)throw Error('Bento-V9 canonical identifiable '+k+' '+n+' surface mismatch; refusing wrong cast.');
   const q=v(),nn=v().fromBufferAttribute(normal,idx),jj=skinIndex.getX(idx),js=[];
   for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==jj)continue;
    const dx=q.fromBufferAttribute(position,i).distanceToSquared(rest);
    if(dx<.000013&&nn.dot(v().fromBufferAttribute(normal,i))>.73)js.push([i,dx]);
   }
   ids[n]=js.sort((a,b)=>a[1]-b[1]).slice(0,13).map(q=>q[0]);
  }
  function posed(i){return skin.getVertexPosition(i,v()).applyMatrix4(skin.matrixWorld);}
  function point(n){const i=r[n],p=posed(i),m=v().fromBufferAttribute(normal,i),b=position? v().fromBufferAttribute(position,i):v();
   const q=skin.applyBoneTransform(i,b.clone().addScaledVector(m,.003)).applyMatrix4(skin.matrixWorld);
   const q0=skin.applyBoneTransform(i,b).applyMatrix4(skin.matrixWorld);
   return {p,n:q.sub(q0).normalize(),i};}
  return [k,{get:point,posed,ids,skin,mesh:skin,hand,nativeBone:r.bone}];
 }));
}
