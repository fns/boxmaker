import assert from 'node:assert/strict';
import {generate,printMesh} from './geometry.mjs';
import {make3mf,bundle,stl} from './export.mjs';
import {planPlates,plateFileData} from './plates.mjs';
import {unzipSync,strFromU8} from 'fflate';
import fs from 'node:fs';
import path from 'node:path';
const exact={nx:2,ny:1,baseH:38,insideGrid:false,bumper:false,ribs:false,hinges:1,latches:1,springType:'pen',penSpringOD:4.3,penSpringWire:.4};
const cases=[exact,{}, {nx:1,ny:1}, {nx:4,ny:2}, {nx:6,ny:1}, {nx:1,ny:7}, {nx:1,ny:1,baseH:24,lidH:13,fit:.65,lockPlay:.5}, {nx:1,ny:1,baseH:24,lidH:13,fit:.2,feet:true,insideGrid:false,wall:2.8,floor:3}, {nx:5,ny:4,topGrid:true,feet:true}, {nx:3,ny:2,topText:true,labelText:'V5',labelSlot:true,labelFront:true}, {mode:'custom',innerX:100,innerY:70,insideGrid:false,divX:2,divY:1,ribs:false,bumper:false}, {springType:'pen',penSpringOD:4.5,penSpringWire:.3}, {springType:'pen',penSpringOD:4.0,penSpringWire:.4}, {nx:5,ny:5,hinges:4,latches:4,lidH:60,wall:6,floor:6,fit:.65}, {heightMode:'z',binZ:1,nx:1,ny:1,insideGrid:false}, {nx:3,ny:2,fit:.2,lockPlay:.03,pinClearance:.85,strikerClearance:.85,rockerClearance:.85}, {nx:3,ny:2,fit:.65,lockPlay:.13,pinClearance:.15,strikerClearance:.05,rockerClearance:.15}, {nx:4,ny:2,feet:true,labelFront:true,labelRear:true,labelLeft:true,labelRight:true,labelTop:true,labelSlot:true}];
const manifold=p=>{const edges=new Map();for(let i=0;i<p.indices.length;i+=3)for(let k=0;k<3;k++){const a=p.indices[i+k],b=p.indices[i+(k+1)%3];const key=a<b?a+','+b:b+','+a; const [n,dir]=edges.get(key)||[0,0];edges.set(key,[n+1,dir+(a<b?1:-1)]);}return [...edges.values()].every(([n,d])=>n===2&&d===0);};
let fails=0;
for(const q of cases){
 try{
 const m=generate(q,true),p=m.params,t=m.tests;
 assert(p.latchStyle==='pull'&&t.pull&&m.releaseAngle===21);
 assert([...m.parts,...m.coupons].every(manifold),'all meshes closed and oriented');
 assert(m.parts.filter(x=>x.pose==='latch').length===p.lc);
 assert(m.parts.filter(x=>x.pose==='latch').every(x=>x.printPose==='pull-latch'&&Math.abs(printMesh(x).size[0]-12)<1e-5),'front face print orientation');
 assert(t.closedOverlap<.05&&t.gridFitOverlap<.05&&t.release.every(x=>x<.05)&&t.hookClosed.every(a=>a[0]+a[2]+a[4]<.05),'closed and release sweep');
 assert(t.lockedLift.every(x=>x>.1)&&t.stop.every(x=>x>.01)&&t.endStop.every(x=>x.atRelease<.05&&x.at24>.1),'positive capture and stops');
 assert(t.spring.every(x=>x.actualStop>m.releaseAngle&&x.actualStop<24&&x.min>=5.1&&x.overlap<=.1&&(x.type!=='pen'||x.penGuideOverlap<.01&&x.penGuideVolume>4.5)),'spring envelope and travel');
 assert(t.closing.every(x=>!x.blocked&&x.maxRequired<m.releaseAngle&&x.camOverlap<.05&&x.releasePath<.05&&x.returnPath<.05),'auto closing and opening');
 assert(t.resting.every(x=>x.pinOverlap<.01&&x.lidOverlap<.01&&x.freeTravel<.7),'closed play');
 assert(t.lidOpen.every(a=>a[1]<.05)&&t.jigOverlap.every(x=>x<.05),'lid and coupon sweep');
 assert(t.identification.basePlateOverlap<.05&&t.identification.hookPlateOverlap<.05&&t.identification.openPlateOverlap<.05,'ID collision');
 assert(!p.closureLands||t.downTravel.front<=p.landClearance+.025&&t.downTravel.vertical<=p.landClearance+.025,'closure lands');
 assert(p.heightMode!=='z'||t.binFit&&t.binFit.baseOverlap<.05&&t.binFit.lidOverlap<.05&&t.binFit.clearance>=p.binClearance-.01,'bin fit');
 const plan=planPlates(m.parts,p),count=plan.plates.reduce((n,x)=>n+x.entries.length,0)+plan.oversized.length;
 assert.equal(count,m.parts.length,'plate layout contains all parts');
 const zip=unzipSync(bundle(m)),assembly=strFromU8(zip['Assembly.txt']);
 assert(assembly.includes('V5 pull-release')&&assembly.includes('lid pocket above the pivot')&&assembly.includes('striker screw across the base ears')&&zip['Pull-rocker-1.3mf']);
 if(q===exact&&process.env.BOXMAKER_TEST_EXPORT_DIR){
 const rocker=m.parts.find(x=>x.pose==='latch');
 fs.writeFileSync(path.join(process.env.BOXMAKER_TEST_EXPORT_DIR,'pull-rocker.stl'),stl(rocker));
 fs.writeFileSync(path.join(process.env.BOXMAKER_TEST_EXPORT_DIR,'pull-rocker.3mf'),make3mf([rocker]));
 }
 console.log(JSON.stringify({pull:q,locks:p.lc,stop:t.spring[0].actualStop,minimumSpringLength:t.spring[0].min,holdThrough:t.holdThrough,cam:Math.max(...t.closing.map(x=>x.maxRequired)),plates:plan.plates.length}));
 }catch(e){console.error(JSON.stringify(q),e.message);fails++;}
}
for(const q of [{fastener:'insert'},{fastener:'recessed'},{springType:'plastic'},{lowProfile:true}]){assert.throws(()=>generate(q),/legacy push latch/);assert(generate({...q,latchStyle:'push'},false).parts.length);}
if(fails)process.exitCode=1;else console.log('V5: '+cases.length+' configurations plus four explicit legacy compatibility checks passed.');
