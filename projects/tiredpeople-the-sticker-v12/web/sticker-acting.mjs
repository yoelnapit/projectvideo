import * as T from './lib/three.module.js';
const s=T.MathUtils.smootherstep, c=T.MathUtils.clamp;
export function stickerAct(actor){
 return (f,st,e=f,d=f,states={})=>{
  const {checkRight=0,discover=0,annoy=0,settledAnnoy=0,exhale=0}=states;
  const range=(a,b,p,q)=>s(d,a,b)*(1-s(d,p,q));
  const curiosity=.77*range(68,84,93,105)+.57*range(221,230,276,293)+.40*range(313,328,346,355)+.30*checkRight;
  const effort=.12*range(77,90,138,161)+.06*range(222,234,276,294);
  const relieved=.56*range(190,205,211,219)+.32*checkRight,surprise=.74*discover;
  const blink=c(st.blink+.065*effort-.115*curiosity-.07*surprise+.135*annoy-.055*relieved,0,.94);
  const browL=.0038*curiosity+.010*surprise+.004*relieved-.009*annoy;
  const browR=.0084*curiosity+.012*surprise+.004*relieved-.012*annoy;
  // All lip and cheek deformation now runs through raniDriver -> the current native mouth surface.
  // Same silent performance intent; no direct vertex changes or duplicated mouth shape.
  st.face={browLiftL:browL/.009,browLiftR:browR/.009,
    browTiltL:.19*effort-.23*relieved+.66*annoy+.084*curiosity,
    browTiltR:.19*effort-.23*relieved+.91*annoy+.197*curiosity,
    width:-.24*annoy+.11*relieved,pucker:.13*annoy-.07*surprise,
    jaw:.11*surprise+.144*exhale, cornerL:-.69*annoy+.29*relieved,cornerR:-.48*annoy+.23*relieved,
    cheekL:.095*relieved,cheekR:.11*relieved};
  st.blink=blink;st.asymmetry=.31*annoy-.15*relieved;
  return {blink,curiosity,effort,relieved,surprise,annoy,settledAnnoy,exhale,brows:[browL,browR]};
 };
}
