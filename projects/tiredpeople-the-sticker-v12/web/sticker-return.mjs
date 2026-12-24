// Authored second attempt. e is the actual 30fps delivery frame.
// The first pass stays dry; the right hand works laterally and rolls,
// then the left hand approaches its free edge from below the action line.
export function returnBeats(e,{s,pulse,g}){
 const entry=s(e,360,397), grip=pulse(e,386,400,419,439);
 const load=pulse(e,302,316,343,355),scrunch=pulse(e,313,323,334,346),crease=pulse(e,390,407,416,434);
 const shake=-.026*g(e,320,3.8)+.046*g(e,327,4.1)-.022*g(e,334,3.5)+.009*g(e,340,4);
 const torq=.28*g(e,317,5.5)-.63*g(e,326,5.1)+.29*g(e,334,4.1)-.10*g(e,340,4);
 return {entry,grip,load,shake,torq,scrunch,crease,recede:s(e,422,453),leftReveal:s(e,421,453),rightClean:pulse(e,433,451,468,486),
   leftCheck:s(e,472,498),annoy:s(e,486,531),breath:g(e,546,11.2),settle:s(e,533,562)};
}

