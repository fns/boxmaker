import {generate,printMesh} from './geometry.mjs?v=2.5';
import {planPlates,plateFileData,polygonsOverlap} from './plates.mjs';
import {make3mf,bundle} from './export.mjs';
import {unzipSync,strFromU8} from 'fflate';
for(const opts of [{},{nx:1,ny:1,material:'PETG'},{nx:5,ny:4,bedX:250,bedY:220},{nx:3,ny:2,topGrid:true,material:'PLA'},{nx:7,ny:7,bedX:180,bedY:180},{springType:'plastic'},{nx:6,ny:1}]){
 const m=generate(opts,true);const p=m.params;
 for(const reserveBrim of [true,false]){
 const result=planPlates(m.parts,p,{reserveBrim});const used=new Set();
 if(opts.nx===6){const ortho=planPlates(m.parts,p,{reserveBrim,arbitrary:false});if(ortho.oversized.length<2||result.oversized.length||!result.plates.some(q=>q.entries.some(e=>e.angle%90!==0)))throw Error('Diagonal regression');}
 for(const plate of result.plates)for(const e of plate.entries){
  const b=e.brim+2; if(e.x-b<-.00001||e.y-b<-.00001||e.x+e.w+b>p.bedX+.00001||e.y+e.d+b>p.bedY+.00001)throw Error('Bed edge collision');if(used.has(e.index))throw Error('Duplicate');used.add(e.index);
  for(const f of plate.entries.filter(x=>x.index!==e.index))if(polygonsOverlap(e.poly,f.poly))throw Error('Reserved brim collision');
 }
 if(used.size+result.oversized.length!==m.parts.length)throw Error('Lost part');if(opts.springType==='plastic'&&result.plates.some(q=>q.entries.some(e=>m.parts[e.index].pose==='spring')&&q.entries.some(e=>m.parts[e.index].pose!=='spring')))throw Error('Mixed TPU and rigid plates');
 console.log(JSON.stringify({opts,reserveBrim,plates:result.plates.map(q=>q.entries.map(e=>m.parts[e.index].name)),oversized:result.oversized.map(q=>q.part.name),reserved:result.reservedWidth}));
 if(!Object.keys(opts).length&&reserveBrim){const d=plateFileData(m,result.plates[0]);const packed=unzipSync(make3mf(d.parts,d.positions));if(!packed['3D/3dmodel.model']||!strFromU8(packed['3D/3dmodel.model']).includes('<build>'))throw Error('Missing 3MF build');const zip=unzipSync(bundle(m));if(!zip['Hardware BOM.txt']||!Object.keys(zip).some(k=>k.startsWith('Hardware drawings/')&&k.endsWith('.svg')))throw Error('Missing hardware BOM or drawings');}
 }
}
