import {printMesh} from './model-config.mjs?v=2.5';
// Estimate bed adhesion from real print-oriented bottom faces, not an arbitrary part name.
// A brim is a material/geometry recommendation only; no slicer profile is overwritten.
export function brimAdvice(part,p){
 const m=printMesh(part),v=m.vertices,t=m.indices,[w,d,h]=m.size;
 let area=0;
 for(let i=0;i<t.length;i+=3){let a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;if(Math.max(v[a+2],v[b+2],v[c+2])<=.025)area+=Math.abs((v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]))/2;}
 const contact=area/Math.max(1,w*d),long=Math.max(w,d),short=Math.min(w,d);
 const feet=p.feet&&part.pose==='base'&&!part.name.toLowerCase().includes('coupon');
 const abs=p.material==='ABS/ASA'&&part.pose!=='spring';
 let width=0,reason='Broad bed contact; normally no brim.';
 if(abs&&long>=170){width=8;reason='Long ABS/ASA footprint: warping risk.';}
 else if(abs&&long>=100){width=5;reason='Large ABS/ASA footprint or long edge: warping risk.';}
 else if(feet&&abs){width=5;reason='Separate Gridfinity feet; brim helps hold each island.';}
 else if(feet){width=3;reason='Separate Gridfinity feet; use if first-layer grip is marginal.';}
 else if(contact<.22||h>short*2.7&&short<30){width=5;reason='Small bed contact or tall, narrow part.';}
 else if(abs&&contact<.45){width=3;reason='Reduced first-layer contact in ABS/ASA.';}
 else if(p.material==='PETG'&&long>=180){width=3;reason='Long PETG edge; brim is prudent if adhesion is marginal.';}
 return {width,reason,area,contact,size:m.size};
}
const within=(a,b)=>a.x>=b.x-1e-6&&a.y>=b.y-1e-6&&a.x+a.w<=b.x+b.w+1e-6&&a.y+a.d<=b.y+b.d+1e-6;
function splitFree(free,used){
 const res=[];
 for(const a of free){if(used.x>=a.x+a.w||used.x+used.w<=a.x||used.y>=a.y+a.d||used.y+used.d<=a.y){res.push(a);continue;}
  if(used.x>a.x)res.push({x:a.x,y:a.y,w:used.x-a.x,d:a.d});
  if(used.x+used.w<a.x+a.w)res.push({x:used.x+used.w,y:a.y,w:a.x+a.w-used.x-used.w,d:a.d});
  if(used.y>a.y)res.push({x:a.x,y:a.y,w:a.w,d:used.y-a.y});
  if(used.y+used.d<a.y+a.d)res.push({x:a.x,y:used.y+used.d,w:a.w,d:a.y+a.d-used.y-used.d});
 }
 return res.filter((a,i)=>a.w>1e-6&&a.d>1e-6&&!res.some((b,j)=>j!==i&&within(a,b)&&(!within(b,a)||j<i)));
}
// Convex projection of the real mesh, not a rotated bounding rectangle.
export function hull2(points){
 const pts=[...new Map(points.map(t=>[t[0].toFixed(4)+','+t[1].toFixed(4),t])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let lo=[],hi=[];
 for(const a of pts){while(lo.length>=2&&cross(lo.at(-2),lo.at(-1),a)<=1e-8)lo.pop();lo.push(a);}for(const a of [...pts].reverse()){while(hi.length>=2&&cross(hi.at(-2),hi.at(-1),a)<=1e-8)hi.pop();hi.push(a);}lo.pop();hi.pop();return lo.concat(hi);
}
export function footprint(part){
 const q=printMesh(part),pts=[];
 for(let i=0;i<q.vertices.length;i+=3)pts.push([q.vertices[i],q.vertices[i+1]]);
 return hull2(pts);
}
function rotated(hull,angle){
 const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
 const points=hull.map(([x,y])=>[x*c-y*s,x*s+y*c]);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const [x,y] of points){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 return {angle,minX,minY,w:maxX-minX,d:maxY-minY,hull:points.map(([x,y])=>[x-minX,y-minY])};
}
function angleOptions(part,arbitrary){
 const hull=footprint(part),base=[0,90,180,270],angles=arbitrary?[...base,...Array.from({length:360},(_,i)=>i*.5).filter(i=>i%90!==0)]:base;
 const all=angles.map(a=>rotated(hull,a));
 // Opposite orientations have equal bounds, but differ in real contour. The 180°/270°
 // alternatives are retained for polygon-clearance placement.
 return all;
}
function paddedHull(hull,margin){return hull2(hull.flatMap(([x,y])=>[[-margin,-margin],[-margin,margin],[margin,-margin],[margin,margin]].map(([u,v])=>[x+u,y+v])));}
function moved(poly,x,y){return poly.map(([a,b])=>[a+x,b+y]);}
export function polygonsOverlap(a,b){
 // SAT on convex, conservatively brim-padded contours; contact of safety envelopes is allowed.
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],nx=q[1]-p[1],ny=p[0]-q[0],norm=Math.hypot(nx,ny);
  if(norm<1e-9)continue;
  let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
  for(const [x,y] of a){const v=(nx*x+ny*y)/norm;amin=Math.min(amin,v);amax=Math.max(amax,v);}
  for(const [x,y] of b){const v=(nx*x+ny*y)/norm;bmin=Math.min(bmin,v);bmax=Math.max(bmax,v);}
  if(amax<=bmin+1e-5||bmax<=amin+1e-5)return false;
 }return true;
}
function packedCandidate(rot,x,y,margin,brim,score=[]){
 const poly=moved(paddedHull(rot.hull,margin),x,y);
 return {score,used:{x:x-margin,y:y-margin,w:rot.w+2*margin,d:rot.d+2*margin},x,y,angle:rot.angle,minX:rot.minX,minY:rot.minY,w:rot.w,d:rot.d,margin,brim,poly,hull:rot.hull};
}
function candidate(plate,part,brim){
 let best=null,margin=brim+2;
 for(const f of plate.free)for(const rot of part.rotations){
  const {w,d,angle}=rot,pw=w+2*margin,pd=d+2*margin;
  if(pw>f.w+1e-6||pd>f.d+1e-6)continue;
  // Prefer low contour envelope area first (usually orthogonal). Then best short-side fit.
  const score=[pw*pd,Math.min(f.w-pw,f.d-pd),Math.max(f.w-pw,f.d-pd),f.y,f.x,angle%90===0?0:1,angle];
  const better=!best||score.some((v,i)=>score.slice(0,i).every((x,j)=>Math.abs(x-best.score[j])<1e-6)&&v<best.score[i]-1e-6);
  if(better)best={score,rot,x:f.x+margin,y:f.y+margin};
 }
 return best?packedCandidate(best.rot,best.x,best.y,margin,brim,best.score):null;
}
function polygonCandidate(plate,part,brim,p){
 if(!plate.entries.length)return null;
 const margin=brim+2;
 // Rectangular free-space pass is fast; this extra pass fits parts into unused corners
 // of diagonal outlines. Deterministic bounded search plus exact convex SAT.
 const options=[...part.rotations.filter(q=>q.angle%90===0),...part.rotations.filter(q=>q.angle%15===0&&q.angle%90!==0)];
 for(const rot of options){
  const maxX=p.bedX-rot.w-margin,maxY=p.bedY-rot.d-margin;
  if(maxX<margin-1e-6||maxY<margin-1e-6)continue;
  const h=paddedHull(rot.hull,margin),xx=new Set([margin,maxX]),yy=new Set([margin,maxY]);
  for(let x=margin;x<=maxX;x+=6)xx.add(x);for(let y=margin;y<=maxY;y+=6)yy.add(y);
  for(const e of plate.entries){for(const x of [e.x+e.w+e.brim+2+margin,e.x-(rot.w+margin+e.brim+2),e.x])if(x>=margin&&x<=maxX)xx.add(x);for(const y of [e.y+e.d+e.brim+2+margin,e.y-(rot.d+margin+e.brim+2),e.y])if(y>=margin&&y<=maxY)yy.add(y);}
  const xs=[...xx].sort((a,b)=>a-b),ys=[...yy].sort((a,b)=>a-b);
  for(const y of ys)for(const x of xs){const poly=moved(h,x,y);if(plate.entries.every(e=>!polygonsOverlap(poly,e.poly)))return packedCandidate(rot,x,y,margin,brim);}
 }
 return null;
}
export function planPlates(parts,p,{reserveBrim=true,arbitrary=true}={}){
 const descriptors=parts.map((part,index)=>{let br=brimAdvice(part,p);return {index,part,size:br.size,advice:br,rotations:angleOptions(part,arbitrary)};}).sort((a,b)=>Math.max(...b.size.slice(0,2))-Math.max(...a.size.slice(0,2))||b.size[0]*b.size[1]-a.size[0]*a.size[1]||a.index-b.index);
 const plates=[],oversized=[],desiredWidth=reserveBrim?Math.max(0,...descriptors.map(d=>d.advice.width)):0;
 for(const d of descriptors){
  if(d.size[2]>p.bedZ+1e-6){oversized.push({...d,reason:'Exceeds printer Z height'});continue;}
  let found=null,target=null;const material=d.part.pose==='spring'?'TPU 95A':p.material,partDesired=d.part.pose==='spring'? (reserveBrim?d.advice.width:0):desiredWidth;
  for(const plate of plates){if(plate.material!==material)continue;found=candidate(plate,d,plate.reservedWidth)||polygonCandidate(plate,d,plate.reservedWidth,p);if(found){target=plate;break;}}
  if(!found){
   // Try a separate plate, progressively reducing only the reservation when a large
   // part would otherwise vanish; preserve the original brim recommendation.
   for(let b=partDesired;b>=0;b--){
    const trial={entries:[],free:[{x:0,y:0,w:p.bedX,d:p.bedY}],reservedWidth:b,desiredWidth:partDesired,material};
    found=candidate(trial,d,b);if(found){target=trial;plates.push(target);break;}
   }
   if(!found){oversized.push({...d,reason:'Exceeds usable bed incl. 2 mm edge clearance'});continue;}
  }
  target.entries.push({index:d.index,x:found.x,y:found.y,w:found.w,d:found.d,angle:found.angle,minX:found.minX,minY:found.minY,brim:found.brim,advice:d.advice,poly:found.poly,hull:found.hull});
  target.free=splitFree(target.free,found.used);
 }
 for(let i=0;i<plates.length;i++){delete plates[i].free;plates[i].number=i+1;}
 return {plates,oversized,reserveBrim,arbitrary,reservedWidth:desiredWidth,reduced:plates.filter(q=>q.reservedWidth<q.desiredWidth).map(q=>({number:q.number,width:q.reservedWidth,desired:q.desiredWidth}))};
}
export function plateFileData(model,plate,parts=model.parts){
 const selected=plate.entries.map(e=>parts[e.index]);
 const positions=plate.entries.map((e,i)=>({i,x:e.x,y:e.y,w:e.w,d:e.d,angle:e.angle,minX:e.minX,minY:e.minY}));
 return {parts:selected,positions};
}
