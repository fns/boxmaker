import {drawings} from './hardware-drawings.mjs?v=2.9';
import {bomText} from './bom.mjs?v=2.9';
import {planPlates,plateFileData,brimAdvice} from './plates.mjs?v=2.9';
import {zipSync,strToU8} from './node_modules/fflate/esm/browser.js';
import {printMesh} from './model-config.mjs?v=2.9';
const safe=s=>s.replace(/[^\p{L}\p{N}_. -]/gu,'_').replace(/\s+/g,'-').slice(0,80)||'BoxMaker';
const xml=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[x]));
export function stl(part){
 const p=printMesh(part),v=p.vertices,t=p.indices,buffer=new ArrayBuffer(84+t.length/3*50),dv=new DataView(buffer);
 new Uint8Array(buffer).set(strToU8('BoxMaker (AI-assisted) / '+part.name).slice(0,80));dv.setUint32(80,t.length/3,true);let o=84;
 for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3, u=[v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]],w=[v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;
  for(let f of [...n.map(x=>x/l),...v.subarray(a,a+3),...v.subarray(b,b+3),...v.subarray(c,c+3)]){dv.setFloat32(o,f,true);o+=4;}dv.setUint16(o,0,true);o+=2;
 }return new Uint8Array(buffer);
}
export function layout(parts,bx,by){
 const m=parts.map(printMesh).map((p,i)=>({...p,i})).sort((a,b)=>b.size[1]-a.size[1]);let x=3,y=3,row=0;const result=[];
 for(const p of m){let [w,d]=p.size,rotate=false;if((w>bx-6||d>by-6)&&d<=bx-6&&w<=by-6){[w,d]=[d,w];rotate=true;}
 if(w>bx-6||d>by-6)return null;if(x+w>bx-3){x=3;y+=row+5;row=0;}if(y+d>by-3)return null;
 result.push({i:p.i,x,y,rotate,w,d});x+=w+5;row=Math.max(row,d);
 }return result;
}
export function make3mf(parts,places=null){
 const pp=parts.map(printMesh), colors=pp.map(p=>p.color);
 let model='<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">BoxMaker (AI-assisted)</metadata><resources><basematerials id="1">'+colors.map((c,i)=>'<base name="'+xml(pp[i].name)+'" displaycolor="'+(/^#[0-9a-f]{6}$/i.test(c)?c:'#777777')+'FF"/>').join('')+'</basematerials>';
 pp.forEach((p,i)=>{const v=p.vertices,t=p.indices;model+='<object id="'+(i+2)+'" type="model" name="'+xml(p.name)+'" pid="1" pindex="'+i+'"><mesh><vertices>';let a=[];for(let j=0;j<v.length;j+=3)a.push('<vertex x="'+v[j]+'" y="'+v[j+1]+'" z="'+v[j+2]+'"/>');model+=a.join('')+'</vertices><triangles>';a=[];for(let j=0;j<t.length;j+=3)a.push('<triangle v1="'+t[j]+'" v2="'+t[j+1]+'" v3="'+t[j+2]+'"/>');model+=a.join('')+'</triangles></mesh></object>';});
 model+='</resources><build>';for(let i=0;i<pp.length;i++){const pos=places?.find(p=>p.i===i);let tr='1 0 0 0 1 0 0 0 1 0 0 0';
 if(pos){
  if(Number.isFinite(pos.angle)){const a=pos.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);tr=[c,s,0,-s,c,0,0,0,1,pos.x-pos.minX,pos.y-pos.minY,0].map(v=>Math.abs(v)<1e-12?0:v).join(' ');}
  else tr=pos.rotate?'0 1 0 -1 0 0 0 0 1 '+(pos.x+pp[i].size[1])+' '+pos.y+' 0':'1 0 0 0 1 0 0 0 1 '+pos.x+' '+pos.y+' 0';
 }model+='<item objectid="'+(i+2)+'" transform="'+tr+'"/>'}model+='</build></model>';
 return zipSync({'[Content_Types].xml':strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),'_rels/.rels':strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),'3D/3dmodel.model':strToU8(model)},{level:6});
}
export function bom(m){
 const p=m.params, bolts={};for(const h of m.hardware)bolts[h.len]=(bolts[h.len]||0)+1;
 const top=m.topScrews.length,topLen=m.topScrews[0]?.len,insert=p.fastener==='insert';
 return ['BoxMaker V2 • '+p.name,'AI-assisted design and development. Verify all real-world dimensions, fit and retention.','','Hardware (not printed)',...Object.entries(bolts).map(([l,n])=>n+' × M3 × '+l+' mm socket-head or button-head screws (do not clamp the moving joint)'),insert?m.hardware.length+' × CNC Kitchen M3 × 5.7 standard brass heat-set inserts, Ø4.6 OD; nominal Ø4.0 hole; CAD Ø'+p.insertPilot.toFixed(1)+' × 6.7 mm outer-face pilot. https://cnckitchen.store/products/heat-set-insert-m3-x-5-7-100-pieces':m.hardware.length+' × M3 Nyloc nuts',p.springType==='plastic'?p.lc+' × printed TPU 95A bow spring (included in printable parts), no purchased spring. Print TPU separately. Check real return force and fatigue.':p.lc+' × Ø4.5 × 10 mm closed-end compression spring, wire Ø0.50 mm. Mateza PRUZTL 0,5x04,5-10, 1.81 N/mm, min working length 5.1 mm; https://www.mateza.eu/e-shop/coil-spring-compression-d-d-4-5-0-5-mm-l-10-mm. Lee Spring LCM050AE 02 S, stainless 1.51 N/mm, also fits.',top?top+' × M3 × '+topLen+' countersunk screws + M3 nuts for the separate top Gridfinity plate.':'No top plate hardware.','','Assembly','1. Print base, lid and rockers separately in their exported orientations.',insert?'2. First heat-set inserts flush from the wider receiving ears’ outer faces. Cool completely. Remove any burrs at the 1 mm relief; confirm metal threads and through passage are clear. Bring lid knuckles between base ears. Fit M3 × 30 pins from the opposite side. Aim for 0.3 mm nominal head clearance, around 5.4 mm of thread engagement and a tip below the insert face; use suitable removable low-strength threadlocker only on metal mating threads, never plastic. Do NOT torque to clamp the ears. Verify free rotation and check retention after cure. Prefer smooth shank across moving bearing if the available screw geometry permits; inspect the real thread runout and bearing wear.':'2. Bring the lid knuckles between base clevis ears. Insert each M3 hinge screw and secure with Nyloc; verify free rotation.','3. Place the selected steel or printed TPU spring in the matching body pocket below the pivot. Align the rocker pocket with the spring; compress lightly and slide the rocker between the clevis ears. Insert M3 × 30 pivot screw. '+(insert?'Retain in the insert as above, with no clamping preload.':'Secure Nyloc with axial clearance so the lever returns freely.')+' Fit M3 × 30 striker screw across the lid ears using the same retention method. Verify lever free motion and pin retention.','4. Lower lid normally: the striker contacts the upper ramp, rotates the rocker outward and engages under the flat shoulder. Press the lower paddle toward the body to release. On release the spring returns it. The two mechanical stops prevent overtravel and carry opening load; never use the spring as the load-bearing latch.','5. If selected, fix the top socket plate with countersunk M3 screws from the socket floors and nuts inside the lid. Recess screw heads fully.','','0.4 mm nozzle, 0.2 mm layers; ABS/ASA or PETG; 4–5 perimeters for body and 5–6 for rockers, solid hardware roots recommended. Use the full-motion test strip first. Check real clearances, return movement and loaded closure; the CAD checks do not certify load capacity or drop resistance.'].join('\n');
}
export function bundle(m,coupon=false,reserveBrim=true,arbitrary=true,center=true){
 const parts=coupon?m.coupons:m.parts, files={};
 for(let p of parts){let n=safe(p.name);files[n+'.stl']=stl(p);files[n+'.3mf']=make3mf([p]);}
 const plan=planPlates(parts,m.params,{reserveBrim,arbitrary,center});
 for(const plate of plan.plates){const d=plateFileData(m,plate,parts);const name=plan.plates.length===1?'Print plate.3mf':'Print plate '+String(plate.number).padStart(2,'0')+'.3mf';files[name]=make3mf(d.parts,d.positions);}
 files['Print plan.txt']=strToU8(['Material: '+m.params.material,'Bed: '+m.params.bedX+' × '+m.params.bedY+' × '+m.params.bedZ+' mm','Center preference: '+(center?'on':'off')+'. Positions are biased toward the center of the bed without reducing brim or safety clearance.','Desired margin: '+plan.reservedWidth+' mm. Brim is a recommendation; apply in PrusaSlicer. No profile settings are written.',...plan.plates.flatMap(plate=>['','Plate '+plate.number+' · '+plate.material+' · '+plate.reservedWidth+' mm brim reserved · '+plate.edgeClearance.toFixed(1)+' mm free edge beyond safety envelope',...plate.entries.map(e=>parts[e.index].name+': '+(e.advice.width?e.advice.width+' mm brim':'no brim recommended')+' — '+e.advice.reason+' · '+e.angle+'° rotation')]),...plan.oversized.map(e=>'Does not fit with reserved margin: '+e.part.name+' — '+e.reason)].join('\n'));
 files['BoxMaker.json']=strToU8(JSON.stringify(m.params,null,2));
 files['Hardware BOM.txt']=strToU8(bomText(m));
 for(const d of drawings(m))files['Hardware drawings/'+d.id+'.svg']=strToU8(d.svg);
 files['Assembly.txt']=strToU8((coupon?'V2 FULL-MOTION COUPON — first print only. Three M3 × 30 bolts (hinge, pivot, striker), three '+(m.params.fastener==='insert'?'CNC Kitchen M3 × 5.7 inserts':'M3 Nyloc nuts')+', one matching spring (steel Ø4.5 × 10 mm, wire Ø0.5, or printed TPU per configuration). The assembled three-part strip reproduces the actual hinge distance and latch cam. Test spring return and automatic engagement before printing the complete box. The full-box BOM follows.\n\n':'')+bom(m));
 return zipSync(files,{level:5});
}
