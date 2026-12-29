// Planar replaceable TPU bow spring. Curvature/length calculation is a kinematic
// approximation to illustrate clearance, not material FEA or force certification.
export const PLASTIC={free:11,wire:.9,depth:3.2,freeBow:2.2,end:1.0,capX:3.9,minWorking:5.7};
const n=32;
function arcLength(span,bow){let last=[0,0],l=0;for(let i=1;i<=n;i++){let t=i/n,a=[bow*Math.sin(Math.PI*t),span*t];l+=Math.hypot(a[0]-last[0],a[1]-last[1]);last=a;}return l;}
const target=arcLength(PLASTIC.free-2*PLASTIC.end,PLASTIC.freeBow);
export function plasticProfiles(length){
 const span=length-2*PLASTIC.end;
 let lo=0,hi=6;for(let i=0;i<24;i++){let b=(lo+hi)/2;if(arcLength(span,b)>target)hi=b;else lo=b;}
 const bow=(lo+hi)/2,half=PLASTIC.wire/2;
 const beams=[];
 for(const sign of [-1,1]){
  const outer=[],inner=[];
  for(let i=0;i<=n;i++){
   const t=i/n,x=sign*bow*Math.sin(Math.PI*t),y=PLASTIC.end+span*t,dx=sign*bow*Math.PI*Math.cos(Math.PI*t),dy=span,l=Math.hypot(dx,dy),nx=dy/l,ny=-dx/l;
   outer.push([x+nx*half,y+ny*half]);inner.push([x-nx*half,y-ny*half]);
  }beams.push([...outer,...inner.reverse()]);
 }
 const pad=(y)=>[[-PLASTIC.capX/2,y], [PLASTIC.capX/2,y], [PLASTIC.capX/2,y+1.35],[-PLASTIC.capX/2,y+1.35]];
 return {beams,pads:[pad(0),pad(length-1.35)],bow,fullWidth:2*bow+PLASTIC.wire};
}
