/** Swing the near and far arms opposite their own feet. Drawing coordinates: +Y down. */
export function walkingArm(root,body,side,separation,profile,reach,grip){
 const mix=(a,b,t)=>a+(b-a)*t;
 const angleMix=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*grip;
 const advance=side*profile*Math.tanh(separation/80)*.61;
 const upperRest=Math.PI/2-advance+mix(-side*.25,.135,profile);
 const lowerRest=Math.PI/2-advance*.88+mix(-side*.075,-.19,profile);
 const upper=angleMix(upperRest,Math.atan2(reach.joint[1]-root[1],reach.joint[0]-root[0]));
 const angle=angleMix(lowerRest,reach.angle);
 const direction=angleMix(lowerRest+profile*(.14+advance*.22)+side*.04,reach.direction);
 const move=(a,theta,len)=>[a[0]+len*Math.cos(theta),a[1]+len*Math.sin(theta)];
 const joint=move(root,upper,body.upper),wrist=move(joint,angle,body.forearm);
 const point=(along,across)=>move(move(wrist,direction,along),direction+Math.PI/2,across);
 return {root,joint,wrist,angle,direction,point,tip:point(body.hand,0),miss:grip===1?reach.miss:0};
}
