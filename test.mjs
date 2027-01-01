import {generate,printMesh} from './geometry.mjs';
// Verify actual downward-facing triangles on the designed spring-seat slope.
function rampArea(part,meta){
 const v=part.vertices,t=part.indices,slope=Math.tan(meta.angle*Math.PI/180);let area=0;
 for(let i=0;i<t.length;i+=3){
  const pts=Array.from({length:3},(_,k)=>Array.from(v.slice(3*t[i+k],3*t[i+k]+3)));
  if(!pts.every(p=>Math.abs(p[0]-meta.x)<=4.001&&p[1]>=meta.innerY-.001&&p[1]<=meta.outerY+.001&&Math.abs(p[2]-(meta.outerZ+(p[1]-meta.outerY)*slope))<.001))continue;
  const [a,b,c]=pts,u=b.map((p,j)=>p-a[j]),w=c.map((p,j)=>p-a[j]);
  const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
  if(n[2]<0)area+=Math.hypot(...n)/2;
 }
 return area;
}

// Exterior down-facing pivot-ear facets only: ignore the small bore and bed.
function pivotRampReport(part,e){
 const v=part.vertices,t=part.indices;let shallowArea=0,rampArea=0,minZ=Infinity;
 for(let j=2;j<v.length;j+=3)minZ=Math.min(minZ,v[j]);
 for(let i=0;i<t.length;i+=3){
  const pts=Array.from({length:3},(_,k)=>Array.from(v.slice(3*t[i+k],3*t[i+k]+3)));
  if(!pts.every(q=>Math.abs(q[0]-e.x)<=e.len/2+.001&&q[1]>e.innerY+.3&&q[1]<=e.y+e.R+.01&&q[2]<e.z-.1&&Math.hypot(q[1]-e.y,q[2]-e.z)>e.R-.2))continue;
  const [a,b,c]=pts,u=b.map((p,j)=>p-a[j]),w=c.map((p,j)=>p-a[j]);
  const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],length=Math.hypot(...n),area=length/2;
  if(n[2]<-.00001&&area>.0001){
   const angle=Math.acos(-n[2]/length)*180/Math.PI;
   if(angle<1&&pts.every(q=>Math.abs(q[2]-minZ)<.001))continue;
   if(angle<44.9)shallowArea+=area;
   if(Math.abs(angle-50)<.05)rampArea+=area;
  }
 }
 return {shallowArea,rampArea};
}
function manifold(mesh){
 const edges=new Map(),t=mesh.indices;for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++){
 const a=t[i+k],b=t[i+(k+1)%3];if(a===b)throw Error('degenerate triangle');let key=a<b?a+','+b:b+','+a;
 const row=edges.get(key)||[0,0];row[0]++;row[1]+=a<b?1:-1;edges.set(key,row);}
 return [...edges.values()].filter(([count,dir])=>count!==2||dir!==0).length;
}
for(const p of [{springType:'pen',baseH:24,insideGrid:false,feet:true},{springType:'pen',baseH:24,insideGrid:false,feet:false},{springType:'metal',fastener:'nyloc',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'metal',fastener:'nyloc',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'metal',fastener:'recessed',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'metal',fastener:'recessed',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'metal',fastener:'insert',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'metal',fastener:'insert',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'nyloc',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'nyloc',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'recessed',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'recessed',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'insert',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'plastic',fastener:'insert',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'nyloc',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'nyloc',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'recessed',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'recessed',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'insert',lowProfile:true,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen',fastener:'insert',lowProfile:false,lockPlay:.03,nx:1,ny:1,fit:.65,pinClearance:.15,rockerClearance:.15,strikerClearance:.05},{springType:'pen'},{springType:'pen',penSpringOD:4,penSpringWire:.4,fastener:'nyloc',lowProfile:true,nx:1,ny:1,baseH:24,lidH:13,fit:.65,lockPlay:.5},{springType:'pen',penSpringOD:4.5,penSpringWire:.5,fastener:'insert',nx:5,ny:4,feet:true,topGrid:true,latches:2,fit:.2,insertPilot:4.0},{springType:'pen',penSpringOD:4.5,penSpringWire:.3,fastener:'recessed',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18},{},{nx:1,ny:1},{nx:2,ny:4,baseH:24,lidH:13,fit:.65,lockPlay:.5},{nx:5,ny:4,baseH:70,lidH:30,wall:5},{mode:'custom',innerX:100,innerY:70,feet:false,insideGrid:false,topGrid:false,divX:2,divY:1,ribs:false,bumper:false},{nx:3,ny:3,hinges:3,latches:3,fit:.2,gridFit:.05,lockPlay:.18},{nx:2,ny:2,feet:false,insideGrid:true,topGrid:false,detent:false,gridFit:.22},{mode:'custom',innerX:111,innerY:113,baseH:38,feet:true,insideGrid:true,topGrid:true,wall:3.6},{nx:1,ny:1,baseH:24,lidH:13,wall:2.8,floor:3,corner:3.5,feet:false,insideGrid:false,topGrid:false,lockPlay:.18},{springType:'plastic'},{springType:'plastic',nx:5,ny:4,feet:true,topGrid:true,latches:2,fit:.65,lockPlay:.5},{springType:'plastic',nx:1,ny:1,baseH:24,feet:false,insideGrid:false,lockPlay:.18},{fastener:'insert'},{fastener:'insert',nx:1,ny:1,baseH:24,lidH:13,fit:.65,insertPilot:4.4},{fastener:'insert',nx:5,ny:4,feet:true,topGrid:true,springType:'plastic',latches:2,fit:.2,insertPilot:4.0},{fastener:'insert',nx:6,ny:1},{fastener:'insert',nx:3,ny:3,hinges:3,latches:3,fit:.2,gridFit:.05,lockPlay:.18},{fastener:'insert',mode:'custom',innerX:43.7,innerY:43.7,baseH:24,lidH:13,wall:2.8,floor:3,corner:3.5,insideGrid:false,fit:.2,lockPlay:.18},{fastener:'nyloc',springType:'metal',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'nyloc',springType:'metal',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'nyloc',springType:'plastic',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'nyloc',springType:'plastic',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'insert',springType:'metal',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'insert',springType:'metal',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'insert',springType:'plastic',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'insert',springType:'plastic',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'recessed',springType:'metal',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'recessed',springType:'metal',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'recessed',springType:'plastic',lowProfile:true,nx:1,ny:1,fit:.65,lockPlay:.5,wall:2.8,baseH:24,lidH:13,insertPilot:4.4},{fastener:'recessed',springType:'plastic',lowProfile:true,nx:6,ny:1,fit:.2,lockPlay:.18,insertPilot:4.0},{fastener:'recessed'},{fastener:'recessed',nx:5,ny:4,topGrid:true,springType:'plastic'},{heightMode:'z',binZ:6},{heightMode:'z',binZ:6,fit:.65,topGrid:true,feet:true},{heightMode:'z',binZ:1,nx:1,ny:1,insideGrid:false},{heightMode:'z',binZ:20,nx:1,ny:1,fastener:'recessed',lowProfile:true},{heightMode:'z',binZ:7,binLip:false,springType:'plastic',fastener:'insert',nx:5,ny:4,fit:.2,lidH:13,wall:2.8},{heightMode:'z',binZ:6,mode:'custom',innerX:43.6,innerY:85.6,wall:2.8,floor:6,topGrid:true}]){
 try{
 const m=generate({...p,latchStyle:"push"},true);if(m.tests.springSupport.length!==m.params.lc||m.tests.springSupport.some(s=>!s.limited&&(Math.abs(s.angle-50)>1e-8||rampArea(m.parts[0],s)<1)))throw Error('Spring-seat support slope assertion failed');if(m.tests.pivotSupport.length!==2*m.params.lc||m.tests.pivotSupport.some(e=>{if(e.limited)return false;const r=pivotRampReport(m.parts[0],e);return r.shallowArea>.01||r.rampArea<10;}))throw Error('Pivot-ear tangent support assertion failed');let bad=[...m.parts,...m.coupons].map(x=>[x.name,manifold(x),printMesh(x).size]);
 if(p.springType==='pen'&&(m.tests.spring.some(x=>x.penGuideOverlap>=.01||x.penGuideVolume<=4.5||x.preload!==null||x.releaseForce!==null)))throw Error('Pen spring guide assertion failed');
 if(m.params.closureLands&&(m.tests.downTravel.front>m.params.landClearance+.025||m.tests.downTravel.vertical>m.params.landClearance+.025)||p.heightMode==='z'&&(!m.tests.binFit||m.tests.binFit.baseOverlap>.05||m.tests.binFit.lidOverlap>.05||m.tests.binFit.clearance<m.params.binClearance-.01)||bad.some(x=>x[1]!==0)||m.tests.closedOverlap>.05||m.tests.gridFitOverlap>.05||m.tests.release.some(x=>x>.05)||m.tests.lidOpen.some(x=>x[1]>.05)||m.tests.lockedLift.some(x=>x<.1)||m.tests.stop.some(x=>x<.1)||m.tests.hookClosed.some(x=>x[0]+x[2]+x[4]>.05)||m.tests.resting.some(x=>x.pinOverlap>.01||x.lidOverlap>.01||x.freeTravel>.7||x.loadContactY<(p.lowProfile?.4:0)||x.travelOut>x.freeTravel+.002||x.travelIn<x.freeTravel-.002)||m.tests.spring.some(x=>x.actualStop<17.5||x.actualStop>22||x.min<(x.type==='plastic'?5.7:5.1)||x.overlap>.1||(x.type==='plastic'&&x.seatContact>1.2))||m.tests.closing.some(x=>x.blocked||x.camOverlap>.05||x.camDirectionViolations||x.maxRequired>15)||m.tests.jigOverlap.some(x=>x>.05)||(p.fastener==='insert'&&(m.tests.insertSeats.length!==m.hardware.length||m.tests.insertSeats.some(x=>x.pilotOverlap>.01||x.couponPilotOverlap>.01||x.shaftOverlap>.01||x.wallMin<1.6||x.receiverWidth<x.depth+1||x.engagement<5||x.headGap<.2||x.sideGap<.2)))||(p.fastener==='recessed'&&(m.tests.insertSeats.length!==m.hardware.length||m.tests.insertSeats.some(x=>x.pilotOverlap>.01||x.couponPilotOverlap>.01||x.shaftOverlap>.01||x.wallMin<1.6||x.shoulder<3||x.tipBeyond<.5||x.antiRotation<.1||x.shoulderContact<.1||x.headGap<.2||x.sideGap<.2))) )throw Error('Geometry or mesh assertion failed');console.log(JSON.stringify({params:p,downTravel:m.tests.downTravel,binFit:m.tests.binFit,parts:bad,closed:m.tests.closedOverlap,release:m.tests.release,open:Math.max(...m.tests.lidOpen.map(x=>x[1])),lift:m.tests.lockedLift,stop:m.tests.stop,hook:m.tests.hookClosed.map(x=>x[0]+x[2]+x[4]),resting:m.tests.resting,spring:m.tests.spring,closing:m.tests.closing.map(x=>({blocked:x.blocked,maxRequired:x.maxRequired,snapAt:x.snapAt,camOverlap:x.camOverlap})),jig:Math.max(...m.tests.jigOverlap),projection:m.tests.projection,inserts:m.tests.insertSeats}));
 }catch(e){console.error(JSON.stringify(p),e.message);process.exitCode=1;}
}

// Identification: every requested face exists, nominal depths are controlled,
// slot insertion and installed plaque sweep are collision-free, and the
// printed parts + dedicated ID fit coupon remain closed oriented solids.
const idCases=[
 {labelFront:true,labelRear:true,labelLeft:true,labelRight:true,labelTop:true,labelSlot:true},
 {labelFront:true,labelRear:true,labelLeft:true,labelRight:true,labelTop:true,nx:1,ny:1},
 {nx:4,ny:2,labelSlot:true,labelFront:true,labelRear:true,labelLeft:true,labelRight:true,topText:true,labelText:'M3×20'},
 {nx:4,ny:2,fastener:'insert',springType:'pen',labelSlot:true,labelFront:true,labelRear:true,labelLeft:true,labelRight:true,topText:true,labelText:'ŐRZŐ ÁG',labelSlotThickness:1.2},
 {topText:true,labelText:'R88.88',labelFit:.05},
 {topText:true,labelText:'BOX 01',labelFit:.35},
 {nx:1,ny:1,floor:3,wall:2.8,topText:true,labelText:'M3'},
 {topText:true,labelTextMode:'deboss',labelText:'ÁRVÍZTŰRŐ TÜKÖRFÚRÓ',labelWidth:140,labelHeight:30},
 {nx:6,ny:1,topText:true,labelText:'M4 × 12',labelWidth:70,labelHeight:22},
 {nx:3,ny:2,labelSlot:true,labelSlotThickness:.2},
];
for(const q of idCases){
 try{
  const m=generate({...q,latchStyle:"push"},true),p=m.params,T=m.tests,keys={labelFront:'front',labelRear:'rear',labelLeft:'left',labelRight:'right',labelTop:'top'};
  for(const [key,face] of Object.entries(keys))if(q[key]&&!m.labels.some(a=>a.face===face&&a.kind==='adhesive'))throw Error('Missing selected adhesive label: '+face);
  for(const a of m.labels){
   if(!(a.width>0&&a.height>0))throw Error('Invalid identification dimensions');
   if(a.kind==='adhesive'&&(Math.abs(a.depth-.2)>1e-8||a.chamfer<.4||a.remainingWall<2.6-1e-8))throw Error('Adhesive depth, chamfer, residual wall');
   if(a.kind==='slot'&&(a.cardOverlap>.02||a.pathOverlap>.02||a.rampAngle<45||a.railTopReveal<1.5))throw Error('Slot clearance or ramp');
   if(a.kind==='press-in'&&(a.bodyOverlap>.01||a.fitOverlap>1.2||a.roofResidual<2-1e-8||a.stroke<.4||a.chamfer<.4))throw Error('Top plaque fit, wall or font');
   if(a.kind==='deboss'&&(a.depth!==.4||a.roofResidual<2.6-1e-8||a.stroke<.4))throw Error('Direct top lettering');
  }
  if(q.labelSlot&&!m.labels.some(a=>a.kind==='slot'))throw Error('Missing front slot');
  if(q.topText&&q.labelTextMode!=='deboss'&&(!m.parts.some(x=>x.pose==='label')||!m.coupons.some(x=>x.name==='Top ID pocket fit coupon')))throw Error('Missing nameplate parts or coupon');
  if(q.labelTextMode==='deboss'&&m.parts.some(x=>x.pose==='label'))throw Error('Unexpected plate in direct deboss');
  if([...m.parts,...m.coupons].some(x=>manifold(x)!==0)||T.closedOverlap>.05||T.release.some(a=>a>.05)||T.lidOpen.some(a=>a[1]>.05)||T.closing.some(x=>x.blocked||x.camOverlap>.05)||T.identification.basePlateOverlap>.05||T.identification.hookPlateOverlap>.05||T.identification.openPlateOverlap>.05||T.jigOverlap.some(a=>a>.05)||T.spring.some(a=>a.actualStop<17.5||a.overlap>.1))throw Error('Identification geometry or motion regression');
  console.log(JSON.stringify({identification:q,labels:m.labels.map(a=>[a.face,a.kind,a.width,a.height,a.depth]),parts:m.parts.length,coupons:m.coupons.length,overlap:T.identification}));
 }catch(e){console.error(JSON.stringify(q),e.message);process.exitCode=1;}
}
for(const p of [{labelTop:true,topGrid:true},{topText:true,topGrid:true},{labelTop:true,topText:true},{topText:true,labelText:'🙂'},{topText:true,labelText:''},{labelSlot:true,nx:1,ny:1},{topText:true,labelText:'THIS TEXT IS TOO LONG FOR A TINY',labelWidth:16,labelHeight:8}]){
 try{generate({...p,latchStyle:"push"},false);throw Error('Invalid identification input accepted: '+JSON.stringify(p));}catch(e){if(e.message.startsWith('Invalid identification input accepted')){console.error(e.message);process.exitCode=1;}else console.log(JSON.stringify({identificationRejected:p,error:e.message}));}
}

// V5 regression matrix (legacy cases above remain unchanged).
await import('./test-pull.mjs');

// Full-height divider regression.
await import("./test-dividers.mjs");

await import("./test-seal.mjs");

await import("./test-snap.mjs");
