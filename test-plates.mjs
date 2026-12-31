import {generate,printMesh} from './geometry.mjs?v=2.5';
import {planPlates,plateFileData,polygonsOverlap} from './plates.mjs';
import {make3mf,bundle,bom} from './export.mjs';
import {hardwareBOM} from './bom.mjs';
import {drawings} from './hardware-drawings.mjs';
import {unzipSync,strFromU8} from 'fflate';
import fs from 'node:fs';
for(const opts of [{},{nx:1,ny:1,material:'PETG'},{nx:5,ny:4,bedX:250,bedY:220},{nx:3,ny:2,topGrid:true,material:'PLA'},{nx:7,ny:7,bedX:180,bedY:180},{springType:'plastic'},{nx:6,ny:1},{fastener:'insert'},{fastener:'insert',nx:6,ny:1},{fastener:'insert',nx:5,ny:4,topGrid:true,springType:'plastic'},{fastener:'recessed'},{fastener:'recessed',nx:6,ny:1,lowProfile:true},{fastener:'recessed',springType:'plastic',lowProfile:true},{fastener:'insert',lowProfile:true},{lowProfile:true},{nx:3,ny:2,topText:true,labelText:'M3×20',labelSlot:true,labelFront:true}]){
 const m=generate({...opts,latchStyle:"push"},true);const p=m.params;
 if(p.topText){
  const z=unzipSync(bundle(m)),c=unzipSync(bundle(m,true));
  if(!z['Top-identification-plate.3mf']||!z['Identification.txt']||!c['Top-ID-pocket-fit-coupon.3mf']||!c['Top-ID-plaque-fit-coupon.3mf']||!strFromU8(z['Identification.txt']).includes('M3×20'))throw Error('Identification 3MF/ZIP export regression');
 }
 if(p.fastener==='insert'){
  const items=hardwareBOM(m),d=drawings(m),b=bom(m);
  if(!items.some(x=>x.qty===m.hardware.length&&x.label.includes('heat-set insert')&&x.url?.includes('cnckitchen.store'))||items.some(x=>x.label.includes('self-locking nut'))||!d.some(x=>x.id==='m3insert'&&x.svg.includes('5.7 mm'))||!b.includes('head clearance'))throw Error('Insert BOM or diagram regression');
  const z=unzipSync(bundle(m,true));if(!z['Hardware drawings/m3insert.svg']||!strFromU8(z['Assembly.txt']).includes('three CNC Kitchen M3 × 5.7 inserts'))throw Error('Insert coupon export regression');
 }
 if(p.fastener==='recessed'){
  const items=hardwareBOM(m),d=drawings(m),b=bom(m);if(!items.some(x=>x.qty===m.hardware.length&&x.label.includes('recessed hex seat'))||!d.some(x=>x.id==='m3hexseat'&&x.svg.includes('5.75 AF'))||!b.includes('nylon ring outward'))throw Error('Recessed BOM regression');
  const z=unzipSync(bundle(m,true));if(!z['Hardware drawings/m3hexseat.svg']||!strFromU8(z['Assembly.txt']).includes('three M3 DIN 985 Nyloc nuts (recessed)'))throw Error('Recessed coupon regression');
 }
 for(const reserveBrim of [true,false]){
 const result=planPlates(m.parts,p,{reserveBrim});const old=planPlates(m.parts,p,{reserveBrim,center:false});const used=new Set();
 if(result.plates.length!==old.plates.length||result.oversized.length!==old.oversized.length)throw Error('Centering changed packing count');
 for(const [i,plate] of result.plates.entries()){
   const baseline=old.plates[i];
   if(plate.edgeClearance<baseline.edgeClearance-1e-5)throw Error('Centering reduced bed-edge clearance');
   if(plate.entries.some((e,j)=>e.index!==baseline.entries[j].index||e.angle!==baseline.entries[j].angle||e.brim!==baseline.entries[j].brim))throw Error('Centering changed original packing');
   if(plate.entries.length===1){const e=plate.entries[0];if(Math.abs(e.x+e.w/2-p.bedX/2)>.1||Math.abs(e.y+e.d/2-p.bedY/2)>.1)throw Error('Single item not centered');}
 }
 if(opts.nx===6&&reserveBrim){const dist=e=>Math.hypot(e.x+e.w/2-p.bedX/2,e.y+e.d/2-p.bedY/2);for(let i=1;i<result.plates[0].entries.length;i++)if(dist(result.plates[0].entries[i])>=dist(old.plates[0].entries[i]))throw Error('6×1 lock did not move inward');}
 if(opts.nx===6){const ortho=planPlates(m.parts,p,{reserveBrim,arbitrary:false});if(ortho.oversized.length<2||result.oversized.length||!result.plates.some(q=>q.entries.some(e=>e.angle%90!==0)))throw Error('Diagonal regression');}
 for(const plate of result.plates)for(const e of plate.entries){
  const b=e.brim+2; if(e.x-b<-.00001||e.y-b<-.00001||e.x+e.w+b>p.bedX+.00001||e.y+e.d+b>p.bedY+.00001)throw Error('Bed edge collision');if(used.has(e.index))throw Error('Duplicate');used.add(e.index);
  for(const f of plate.entries.filter(x=>x.index!==e.index))if(polygonsOverlap(e.poly,f.poly))throw Error('Reserved brim collision');
 }
 if(used.size+result.oversized.length!==m.parts.length)throw Error('Lost part');if(opts.springType==='plastic'&&result.plates.some(q=>q.entries.some(e=>m.parts[e.index].pose==='spring')&&q.entries.some(e=>m.parts[e.index].pose!=='spring')))throw Error('Mixed TPU and rigid plates');
 console.log(JSON.stringify({opts,reserveBrim,plates:result.plates.map(q=>q.entries.map(e=>m.parts[e.index].name)),oversized:result.oversized.map(q=>q.part.name),reserved:result.reservedWidth}));
 if(!Object.keys(opts).length&&reserveBrim){const d=plateFileData(m,result.plates[0]);fs.writeFileSync('/tmp/boxmaker-plate-v21.3mf',make3mf(d.parts,d.positions));fs.writeFileSync('/tmp/boxmaker-v21-test.zip',bundle(m));}
 }
}
