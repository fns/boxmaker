import assert from 'node:assert/strict';import {defaults,SNAP_TESTED_ENGAGEMENT,snapCouponTested} from './model-config.mjs';
assert.equal(defaults.snapEngagement,SNAP_TESTED_ENGAGEMENT);assert.equal(SNAP_TESTED_ENGAGEMENT,.45);assert(snapCouponTested(.45));assert(!snapCouponTested(.25)&&!snapCouponTested(.65));import {generate} from './geometry.mjs';import {bundle,make3mf} from './export.mjs';import {unzipSync,strFromU8} from 'fflate';import fs from 'node:fs';
const cases=[{}, {nx:1,ny:1,baseH:24,lidH:13,fit:.65},{nx:1,ny:1,baseH:24,lidH:13,fit:.2,feet:true,insideGrid:false,wall:2.8,floor:3},{nx:4,ny:2},{nx:6,ny:1},{nx:1,ny:7},{nx:5,ny:5,hinges:4,latches:4,lidH:60,wall:6,floor:6,fit:.65},{nx:3,ny:2,fit:.2,snapEngagement:.25},{nx:3,ny:2,fit:.65,snapEngagement:.65},{nx:4,ny:2,insideGrid:false,divX:2,divY:2,sealEnabled:true,wall:5.2},{nx:3,ny:2,topText:true,labelText:'SNAP',labelSlot:true},{nx:5,ny:4,topGrid:true,feet:true},{heightMode:'z',binZ:1,nx:1,ny:1,insideGrid:false},{mode:'custom',innerX:43,innerY:43,insideGrid:false,wall:2.8,corner:3.5},{nx:3,ny:2,fit:.65,pinClearance:.85,strikerClearance:.85,rockerClearance:.85}];
const manifold=p=>{const edges=new Map();for(let i=0;i<p.indices.length;i+=3)for(let k=0;k<3;k++){const a=p.indices[i+k],b=p.indices[i+(k+1)%3];const key=a<b?a+','+b:b+','+a; const [n,dir]=edges.get(key)||[0,0];edges.set(key,[n+1,dir+(a<b?1:-1)]);}return [...edges.values()].every(([n,d])=>n===2&&d===0);};
let failures=0;
for(const q of cases)try{
 const m=generate({...q,latchStyle:'snap'},true),t=m.tests;
 assert([...m.parts,...m.coupons].every(manifold));assert.equal(t.snap.length,m.params.lc);assert.equal(m.springs.length,0);
 assert(t.snap.every(x=>x.rigidOverlap<.05&&!x.blocked&&x.flexDeflection<.9&&x.sweep<.05&&x.minZ>=0&&x.latchLift>.1&&x.stop>.05&&x.contactBias>.1&&x.projection<=10&&x.penetration<.05&&x.open<.05),'snap action');
 assert(t.closedOverlap<.05&&t.lidOpen.every(x=>x[1]<.05)&&t.jigOverlap.every(x=>x<.05),'lid and coupon');
 assert(!m.params.closureLands||t.downTravel.front<=m.params.landClearance+.025&&t.downTravel.vertical<=m.params.landClearance+.025,'closure lands');
 assert(m.params.heightMode!=='z'||t.binFit.baseOverlap<.05&&t.binFit.lidOverlap<.05);
 const z=unzipSync(bundle(m)),c=unzipSync(bundle(m,true));assert(z['Snap-lever-1.3mf']);assert(strFromU8(z['Assembly.txt']).includes('No spring'));assert(strFromU8(z['Assembly.txt']).includes(snapCouponTested(m.params.snapEngagement)?'middle coupon was physically accepted':'engagement has not been physically accepted'));assert(strFromU8(c['Assembly.txt']).includes('FLAT LID SNAP COUPON'));
 console.log(JSON.stringify({q,snap:t.snap,closed:t.closedOverlap,maxOpen:Math.max(...t.lidOpen.map(x=>x[1]))}));
 if(!Object.keys(q).length&&process.env.BOXMAKER_TEST_EXPORT_DIR){fs.writeFileSync(process.env.BOXMAKER_TEST_EXPORT_DIR+'/live-snap.3mf',make3mf([m.parts.find(x=>x.pose==='latch')]));}
}catch(e){console.error(JSON.stringify(q),e.message);failures++;}
for(const q of [{fastener:'insert'},{fastener:'recessed'},{lowProfile:true}])assert.throws(()=>generate({...q,latchStyle:'snap'}),/Flat snap/);
if(failures)process.exitCode=1;else console.log('Snap: '+cases.length+' configurations and three rejection guards passed.');
