export const knots=[[0, 0], [12, 12], [24, 24], [36, 42], [51, 65], [77, 101], [93, 130], [104, 153], [117, 168], [147, 214], [168, 248], [194, 284], [218, 318], [242, 352], [266, 382], [292, 407], [308, 426], [320, 439], [336, 456], [358, 477], [408, 517], [449, 539]]
const slope=(a,b)=>(b[1]-a[1])/(b[0]-a[0]);
const v=knots.map((p,i)=>{if(!i)return slope(p,knots[1]); if(i===knots.length-1)return slope(knots[i-1],p); const l=slope(knots[i-1],p),r=slope(p,knots[i+1]);return 2*l*r/(l+r);});
export function sourceAt(f){let j=1;while(j<knots.length-1&&f>knots[j][0])j++;const a=knots[j-1],b=knots[j],dx=b[0]-a[0],u=Math.min(1,Math.max(0,(f-a[0])/dx)),u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*a[1]+(u3-2*u2+u)*dx*v[j-1]+(-2*u3+3*u2)*b[1]+(u3-u2)*dx*v[j];}
