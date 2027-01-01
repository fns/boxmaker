import assert from 'node:assert/strict';
import {generate,printMesh} from './geometry.mjs';
import {make3mf,bundle} from './export.mjs';
import {unzipSync,strFromU8} from 'fflate';
import {planPlates} from './plates.mjs';
const cases=[{divX:1},{divY:1},{divX:2,divY:2},{divX:5,divY:5},{divX:3,divY:4,nx:1,ny:1,baseH:24,lidH:13,fit:.65},{divX:5,divY:5,nx:1,ny:1,baseH:24,lidH:13,fit:.2},{divX:2,divY:1,nx:5,ny:4,topGrid:true,feet:true},{divX:4,divY:2,nx:3,ny:2,topGrid:true},{mode:'custom',innerX:43.7,innerY:85.7,divX:2,divY:4},{mode:'custom',innerX:100,innerY:70,divX:2,divY:1,ribs:false,bumper:false},{divX:1,divY:2,latchStyle:'push',fastener:'recessed',springType:'plastic',lowProfile:true},{divX:5,divY:5,nx:1,ny:1,corner:10,wall:2.8,fit:.65,dividerClearance:.15},{divX:1,divY:3,nx:2,ny:1,topGrid:true},{divX:4,divY:4,nx:4,ny:1,topText:true,labelText:'V5',labelSlot:true},{divX:5,divY:5,nx:5,ny:4,lidH:60,baseH:180,fit:.65,dividerClearance:.8},{divX:1,divY:1,closureLands:false,fit:.2,dividerClearance:.35},{divX:2,divY:2,landClearance:.2,dividerClearance:.35},{divX:1,divY:1,mode:'custom',innerX:43,innerY:43,feet:false,corner:3.5,latchStyle:'push',fastener:'insert'}];
const manifold=p=>{const edges=new Map();for(let i=0;i<p.indices.length;i+=3)for(let k=0;k<3;k++){const a=p.indices[i+k],b=p.indices[i+(k+1)%3];const key=a<b?a+','+b:b+','+a; const [n,dir]=edges.get(key)||[0,0];edges.set(key,[n+1,dir+(a<b?1:-1)]);}return [...edges.values()].every(([n,d])=>n===2&&d===0);};
let fails=0;
for(const q of cases){
 try{
 const m=generate({...q,insideGrid:false},true),p=m.params,t=m.tests,d=t.dividers;
 assert([...m.parts,...m.coupons].every(manifold),'all meshes closed and oriented');
 assert.equal(d.xs.length,p.divX);assert.equal(d.ys.length,p.divY);
 assert.equal(d.thickness,2);assert(Math.abs(d.baseTop-(p.H-.1))<.00001);
 assert(Math.abs(d.lidTip-d.baseTop-p.dividerClearance)<.00001);
 assert(d.baseMissing<.05&&d.lidMissing<.05&&d.gapOverlap<.05&&d.hardwareOverlap<.05,'full partition coverage and gap');
 assert(t.closedOverlap<.05&&t.lidOpen.every(a=>a[1]<.05)&&t.jigOverlap.every(x=>x<.05)&&t.release.every(x=>x<.05),'closed and hinge clearance');
 assert(t.identification.basePlateOverlap<.05&&t.identification.hookPlateOverlap<.05&&t.identification.openPlateOverlap<.05,'ID clearance');
 assert(!p.closureLands||t.downTravel.front<=p.landClearance+.025&&t.downTravel.vertical<=p.landClearance+.025,'closure lands');
 assert(d.locatorPads.length===2&&d.locatorPads.every(t=>d.xs.every(x=>Math.abs(t.x-x)>=t.width/2+1.39999)),'locator-to-lid-rib clearance');
 if(p.topGrid)assert(m.topScrews.every(h=>d.xs.every(x=>Math.abs(x-h.x)>=4.5-1e-8)&&d.ys.every(y=>Math.abs(y-h.y)>=4.5-1e-8)),'top hardware clear');
 const plan=planPlates(m.parts,p),count=plan.plates.reduce((n,x)=>n+x.entries.length,0)+plan.oversized.length;assert.equal(count,m.parts.length);
 const z=unzipSync(bundle(m));assert(strFromU8(z['Assembly.txt']).includes('Nominal vertical seam gap '+p.dividerClearance.toFixed(2)+' mm'));
 console.log(JSON.stringify({divider:q,gap:d.gap,baseMissing:d.baseMissing,lidMissing:d.lidMissing,gapOverlap:d.gapOverlap,hardwareOverlap:d.hardwareOverlap,closed:t.closedOverlap,maxSweep:Math.max(...t.lidOpen.map(x=>x[1])),locators:d.locatorPads,topScrews:m.topScrews.map(x=>[x.x,x.y])}));
 }catch(e){console.error(JSON.stringify(q),e.message);fails++;}
}
assert.throws(()=>generate({insideGrid:false,nx:1,ny:1,divX:5,divY:5,topGrid:true}),/no clearance/);
assert.throws(()=>generate({insideGrid:false,divX:1,landClearance:.3,dividerClearance:.2}),/Divider gap must exceed/);
assert.throws(()=>generate({insideGrid:false,divX:1,closureLands:false,fit:.65,dividerClearance:.3}),/Divider gap must exceed/);
assert.throws(()=>generate({divX:1}),/Gridfinity/);
assert.throws(()=>generate({divX:1,insideGrid:false,heightMode:'z'}),/Z-unit bin sizing/);
if(fails)process.exitCode=1;else console.log('Dividers: '+cases.length+' configurations and five incompatibility guards passed.');
