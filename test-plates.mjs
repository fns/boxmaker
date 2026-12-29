import {generate,printMesh} from './geometry.mjs?v=2.5';
import {planPlates,plateFileData,polygonsOverlap} from './plates.mjs';
import {make3mf,bundle} from './export.mjs';
import fs from 'node:fs';
for(const opts of [{},{nx:1,ny:1,material:'PETG'},{nx:5,ny:4,bedX:250,bedY:220},{nx:3,ny:2,topGrid:true,material:'PLA'},{nx:7,ny:7,bedX:180,bedY:180},{springType:'plastic'},{nx:6,ny:1}]){
 const m=generate(opts,true);const p=m.params;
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
