import {generate,printMesh} from './geometry.mjs';
function manifold(mesh){
 const edges=new Map(),t=mesh.indices;for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++){
 const a=t[i+k],b=t[i+(k+1)%3];if(a===b)throw Error('degenerate triangle');let key=a<b?a+','+b:b+','+a;
 const row=edges.get(key)||[0,0];row[0]++;row[1]+=a<b?1:-1;edges.set(key,row);}
 return [...edges.values()].filter(([count,dir])=>count!==2||dir!==0).length;
}
for(const p of [{},{nx:1,ny:1},{nx:2,ny:4,baseH:24,lidH:13,fit:.65,lockPlay:.5},{nx:5,ny:4,baseH:70,lidH:30,wall:5},{mode:'custom',innerX:100,innerY:70,feet:false,insideGrid:false,topGrid:false,divX:2,divY:1,ribs:false,bumper:false},{nx:3,ny:3,hinges:3,latches:3,fit:.2,gridFit:.05,lockPlay:.18},{nx:2,ny:2,feet:false,insideGrid:true,topGrid:false,detent:false,gridFit:.22},{mode:'custom',innerX:111,innerY:113,baseH:38,feet:true,insideGrid:true,topGrid:true,wall:3.6},{nx:1,ny:1,baseH:24,lidH:13,wall:2.8,floor:3,corner:3.5,feet:false,insideGrid:false,topGrid:false,lockPlay:.18},{springType:'plastic'},{springType:'plastic',nx:5,ny:4,feet:true,topGrid:true,latches:2,fit:.65,lockPlay:.5},{springType:'plastic',nx:1,ny:1,baseH:24,feet:false,insideGrid:false,lockPlay:.18}]){
 try{
 const m=generate(p,true);let bad=[...m.parts,...m.coupons].map(x=>[x.name,manifold(x),printMesh(x).size]);
 if(bad.some(x=>x[1]!==0)||m.tests.closedOverlap>.05||m.tests.gridFitOverlap>.05||m.tests.release.some(x=>x>.05)||m.tests.lidOpen.some(x=>x[1]>.05)||m.tests.lockedLift.some(x=>x<.1)||m.tests.stop.some(x=>x<.1)||m.tests.hookClosed.some(x=>x[0]+x[2]+x[4]>.05)||m.tests.resting.some(x=>x.pinOverlap>.01||x.lidOverlap>.01||x.freeTravel>.7||x.loadContactY<=0)||m.tests.spring.some(x=>x.actualStop<17.5||x.actualStop>22||x.min<(x.type==='plastic'?5.7:4.6)||x.overlap>.1||(x.type==='plastic'&&x.seatContact>1.2))||m.tests.closing.some(x=>x.blocked||x.camOverlap>.05||x.camDirectionViolations||x.maxRequired>15)||m.tests.jigOverlap.some(x=>x>.05))throw Error('Geometry or mesh assertion failed');console.log(JSON.stringify({params:p,parts:bad,closed:m.tests.closedOverlap,release:m.tests.release,open:Math.max(...m.tests.lidOpen.map(x=>x[1])),lift:m.tests.lockedLift,stop:m.tests.stop,hook:m.tests.hookClosed.map(x=>x[0]+x[2]+x[4]),resting:m.tests.resting,spring:m.tests.spring,closing:m.tests.closing.map(x=>({blocked:x.blocked,maxRequired:x.maxRequired,snapAt:x.snapAt,camOverlap:x.camOverlap})),jig:Math.max(...m.tests.jigOverlap)}));
 }catch(e){console.error(JSON.stringify(p),e.message);process.exitCode=1;}
}
