import assert from 'node:assert/strict';
import {generate} from './geometry.mjs';
import {bundle} from './export.mjs';
import {unzipSync,strFromU8} from 'fflate';
const cases=[{wall:5.2},{wall:5.5,corner:7},{wall:5.5,corner:7,nx:1,ny:1,fit:.65},{wall:5.5,corner:7,nx:4,ny:2,insideGrid:false,divX:3,divY:2},{wall:6,corner:8,sealDiameter:2},{wall:5.5,corner:7,latchStyle:'push',springType:'plastic',fastener:'recessed',lowProfile:true},{wall:5.5,corner:7,topGrid:true,feet:true},{wall:5.5,corner:7,topText:true,labelText:'SEAL',labelFront:true},{wall:4.7,corner:5,sealDiameter:1.5,fit:.2},{wall:6,corner:8,sealDiameter:2.5,fit:.65}];
let failures=0;
for(const q of cases)try{
 const m=generate({...q,sealEnabled:true},true),s=m.tests.seal,t=m.tests;
 assert(s&&Math.abs(s.compression-.2)<1e-8&&s.fill<.85&&s.missing<.05&&s.coverMissing<.05&&s.residual<.05&&s.remainingOuter>=.8-1e-8);
 assert(t.closedOverlap<.05&&t.lidOpen.every(x=>x[1]<.05)&&t.release.every(x=>x<.05)&&t.jigOverlap.every(x=>x<.05),'closed and full opening path');
 if(t.dividers)assert(t.dividers.baseMissing<.05&&t.dividers.lidMissing<.05&&t.dividers.gapOverlap<.05);
 assert(strFromU8(unzipSync(bundle(m))['Assembly.txt']).includes('Experimental perimeter seal'));
 console.log(JSON.stringify({q,seal:s,closed:t.closedOverlap,maxOpen:Math.max(...t.lidOpen.map(x=>x[1]))}));
}catch(e){console.error(JSON.stringify(q),e.message);failures++;}
for(const q of [{sealEnabled:true},{sealEnabled:true,wall:5.5,closureLands:false},{sealEnabled:true,wall:5.5,landClearance:.2}])assert.throws(()=>generate(q),/Seal/);
if(failures)process.exitCode=1;else console.log('Seal: '+cases.length+' configurations and three rejection guards passed.');
