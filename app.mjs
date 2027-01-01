import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {defaults,parameters,printMesh,snapCouponTested} from './model-config.mjs?v=2.24';
import {PLASTIC,plasticProfiles} from './plastic.mjs';
import {stl,make3mf,bundle,layout} from './export.mjs?v=2.24';
import {planPlates,plateFileData,brimAdvice} from './plates.mjs?v=2.24';
import {drawings} from './hardware-drawings.mjs?v=2.24';
import {hardwareBOM,bomText,SUPPLIERS} from './bom.mjs?v=2.24';
const $=id=>document.getElementById(id);
const STATIC_ONLY=false; // true in the generated public build
let config={...defaults},model=null,worker=null,debounce=null,view='closed',angle=0,press=0,autoCam=false,animation=null,stale=true,renderError=null,platePlan=null,plateIndex=0,sendBusy=false,epoch=0,requestAbort=null,workerReady=false,workerPending=null,cache=new Map(),lastShapeKey='',renderMs=0;
const keys=Object.keys(defaults);
let lastHeightMode=defaults.heightMode;
try{const saved=JSON.parse(localStorage.getItem('boxmaker.current')||'null');if(saved){const pristine=Object.keys(defaults).every(k=>k==='topGrid'||k==='material'||saved[k]===undefined||saved[k]===defaults[k]);if(saved._v!==5&&saved.name===defaults.name){saved.topGrid=false;saved.feet=false;}if(saved.rockerClearance===undefined&&[.15,.23].includes(saved.lockPlay))saved.lockPlay=defaults.lockPlay;if(!saved._strikerFit291&&saved.strikerClearance===.30)saved.strikerClearance=defaults.strikerClearance;if(saved.latchStyle===undefined)saved.latchStyle='push';config={...defaults,...saved};}}catch{}
const fmt=(x,n=1)=>Number(x).toFixed(n).replace(/\.0$/,'');
const dims=a=>a.map(x=>fmt(x)).join(' × ')+' mm';
const safe=s=>s.replace(/[^\p{L}\p{N}_. -]/gu,'_').replace(/\s+/g,'-').slice(0,65)||'BoxMaker';
function writeConfig(c){if(c.latchStyle===undefined)c={...c,latchStyle:'push'};config={...defaults,...Object.fromEntries(keys.filter(k=>Object.hasOwn(c,k)).map(k=>[k,c[k]]))};for(const k of keys){let el=$(k);if(!el)continue;if(el.type==='checkbox')el.checked=!!config[k];else el.value=config[k];}lastHeightMode=config.heightMode;toggleMode();}
function readConfig(){const c={};for(const k of keys){let el=$(k);c[k]=el.type==='checkbox'?el.checked:typeof defaults[k]==='number'?Number(el.value):el.value;}return c;}
function heightControls(){
 const mode=$('heightMode').value, z=mode==='z';$('binHeightControls').hidden=!z;$('baseH').disabled=z;
 try{const p=parameters(readConfig());if(z)$('baseH').value=p.baseH;
 const h=$('heightHint');h.textContent=z?`${p.binZ}U = ${fmt(p.binHeight,2)} mm including selected lip. Closed clearance: ${fmt(p.closedClearance,2)} mm from bin feet to lowest roof obstruction (${fmt(p.closedClearance-p.binHeight,2)} mm above bin).${p.baseH===24?' Minimum mechanical base height is 24 mm; extra headroom remains.':''}${p.topHardware?' Top plate hardware allowance '+fmt(p.topHardware,2)+' mm.':''}`:`Closed clearance from bin feet to lowest roof obstruction: ${fmt(p.closedClearance,2)} mm (includes lid and socket depth).`;
 }catch(e){$('heightHint').textContent=e.message;}
}
function labelControls(){
 const enabled=['labelFront','labelRear','labelLeft','labelRight','labelTop','labelSlot','topText'].some(k=>$(k).checked);
 $('labelDims').hidden=!enabled;$('slotControls').hidden=!$('labelSlot').checked;$('textControls').hidden=!$('topText').checked;$('plateFitControls').hidden=$('labelTextMode').value!=='press-in';
}
function showLabelSummary(m){
 const el=$('labelSummary');el.replaceChildren();const labels=m.labels||[],warnings=m.labelWarnings||[];
 el.hidden=!(labels.length||warnings.length);
 if(el.hidden)return;
 const head=document.createElement('b');head.textContent='Calculated identification sizes';el.append(head);
 for(const info of labels){const row=document.createElement('p');const wh=info.kind==='press-in'?[info.width,info.height]:[info.usableWidth??info.width,info.usableHeight??info.height];row.textContent=info.display||((info.face||'Top')+' · '+(info.kind||'label')+(wh.every(Number.isFinite)?' · '+fmt(wh[0],2)+' × '+fmt(wh[1],2)+' mm':'')+(Number.isFinite(info.depth)?' · '+(info.kind==='slot'?'guide gap ':info.kind==='press-in'?'pocket depth ':'recess ')+fmt(info.depth,2)+' mm':'')+(Number.isFinite(info.cardThickness)?' · card '+fmt(info.cardThickness,2)+' mm':'')+(info.text?' · '+info.text:''));el.append(row);}
 for(const warning of warnings){const row=document.createElement('p');row.className='warn';row.textContent=String(warning);el.append(row);}
}
function toggleMode(){const seal=$('sealEnabled').checked;$('sealControls').hidden=!seal;$('sealDiameter').disabled=!seal;const minWall=Number($('chamfer').value)+1.4+1.25*Number($('sealDiameter').value)+.8;$('sealHint').textContent='TPU filament or soft silicone cord. Minimum wall '+fmt(minWall,2)+' mm, hard closure lands required. No waterproof rating; test actual fit.';const snap=$('latchStyle').value==='snap';$('snapControls').hidden=!snap;$('snapEngagement').disabled=!snap;$('springType').closest('label').hidden=snap;$('springType').disabled=snap;const pull=$('latchStyle').value==='pull';$('latchStyleHint').textContent=snap?'Flat lid-mounted clip, springless: standard Nyloc only. The 0.45 mm middle coupon was physically accepted; other engagement values and complete boxes need testing. Earlier snap parts are incompatible.':pull?'V5: standard profile, Nyloc nuts and a coil spring. For recessed or insert nuts, low profile or TPU, choose legacy push.':'Legacy push latch: compatible with all original fastener and spring options.';heightControls();labelControls();const pen=!snap&&$("springType").value==="pen";$("penSpringControls").hidden=!pen;$("penSpringOD").disabled=!pen;$("penSpringWire").disabled=!pen;$('landClearance').disabled=!$('closureLands').checked;$('insertControls').hidden=$('fastener').value!=='insert';$('insertPilot').disabled=$('fastener').value!=='insert';const grid=$('mode').value==='grid';$('gridDims').hidden=!grid;$('customDims').hidden=grid;$('divX').disabled=$('insideGrid').checked;$('divY').disabled=$('insideGrid').checked;$('dividerClearance').disabled=$('insideGrid').checked||!(Number($('divX').value)||Number($('divY').value));const bed=[...['bedX','bedY','bedZ'].map(k=>$(k).value)].join(',');$('printer').value=[...$('printer').options].some(o=>o.value===bed)?bed:'custom';}
function indicate(text,kind=''){let status=$('status');status.textContent=text;status.className='pill '+kind;}
const displayOnly=new Set(['name','material','bedX','bedY','bedZ','baseColor','lidColor','latchColor','labelColor']);
const shapeKey=c=>JSON.stringify(keys.filter(k=>!displayOnly.has(k)).map(k=>c[k]));
function currentPlate(){return platePlan?.plates[plateIndex]||null;}
function currentUnplaced(){return platePlan?.oversized[plateIndex-platePlan.plates.length]||null;}
function enabled(valid){
 const plate=valid&&currentPlate();
 $('download').disabled=!valid;$('couponDownload').disabled=!valid;$('plateDownload').disabled=!plate;$('plateViewDownload').disabled=!plate;$('sendSlicer').disabled=STATIC_ONLY||!plate||sendBusy;
 for(const b of document.querySelectorAll('.part-btn'))b.disabled=!valid;
 if(plate)$('sendSlicer').textContent='↗ Send to PrusaSlicer · P'+plate.number;
 else if(!sendBusy)$('sendSlicer').textContent='↗ Send to PrusaSlicer';
}
function renderState(message='',bad=false){
 const el=$('renderState');el.hidden=!message;el.textContent=message;el.classList.toggle('bad',bad);$('viewer').classList.toggle('stale',!!message&&!!model);
}
function recomputePlan(){
 if(!model)return;platePlan=planPlates(model.parts,model.params,{reserveBrim:$('reserveBrim').checked,arbitrary:$('arbitrary').checked,center:$('centerBed').checked});
 const total=platePlan.plates.length+platePlan.oversized.length;
 plateIndex=Math.max(0,Math.min(plateIndex,total-1));
 const select=$('plateSelect');select.replaceChildren();
 for(const plate of platePlan.plates)select.append(new Option('Plate '+plate.number+' / '+platePlan.plates.length+' · '+plate.material+' · '+plate.entries.length+' part'+(plate.entries.length===1?'':'s'),String(plate.number-1)));
 for(let i=0;i<platePlan.oversized.length;i++)select.append(new Option('⚠ Unplaced: '+platePlan.oversized[i].part.name,String(platePlan.plates.length+i)));
 select.value=String(plateIndex);const cur=currentPlate(),un=currentUnplaced(),summary=$('plateSummary');
 summary.classList.toggle('unplaced-warning',!!un||platePlan.oversized.length>0);
 summary.textContent=cur?cur.entries.map(e=>model.parts[e.index].name+(e.angle?' '+fmt(e.angle)+'°':'')).join(' · ')+' · '+cur.material+' · '+(cur.reservedWidth?cur.reservedWidth+' mm brim reserved':'no brim reserved')+(platePlan.center?' · Center-biased':'')+' · '+fmt(cur.edgeClearance)+' mm edge reserve'+(platePlan.oversized.length?' · ⚠ '+platePlan.oversized.length+' unplaced — select to view':''):un?'⚠ '+un.part.name+': '+un.reason:'No printable plate';
 const brims=model.parts.map(p=>({part:p,advice:brimAdvice(p,model.params)})).filter(a=>a.advice.width);
 const n=$('brimNotice');n.hidden=false;
 const reduced=platePlan.reduced.length?' ⚠ '+platePlan.reduced.map(q=>'Plate '+q.number+': only '+q.width+' of recommended '+q.desired+' mm fits').join('; ')+'. Check adhesion or use a larger plate.':'';
 n.textContent=(brims.length?'Brim recommendation ('+model.params.material+'): '+brims.map(a=>a.part.name+' '+a.advice.width+' mm').join(' · ')+'. Apply in PrusaSlicer. '+(platePlan.reservedWidth?'Layout reserves brim space per plate.':'Brim space reservation is off.'):'Brim: generally not needed; check actual first-layer adhesion.')+reduced+(platePlan.oversized.length?' ⚠ Unplaced: '+platePlan.oversized.map(a=>a.part.name+' — '+a.reason).join('; ')+'.':'');
 enabled(!stale);
}
function patchAppearance(m,c){
 const params=parameters(c);
 const recolor=q=>({...q,color:q.pose==='label'?params.labelColor:q.pose==='latch'?params.latchColor:q.pose==='spring'?'#40a295':q.pose==='lid'||q.pose==='top'?params.lidColor:params.baseColor});
 return {...m,params,parts:m.parts.map(recolor),coupons:m.coupons.map(recolor),section:m.section.map(recolor)};
}
function saveCurrent(){try{localStorage.setItem('boxmaker.current',JSON.stringify({...config,_v:5,_strikerFit291:true}));}catch{}}
function accept(m,req,ms,storeCache=true){
 if(req!==epoch)return;
 if(!validGeometry(m)){fail('Nominal geometry check failed.');return;}
 lastShapeKey=shapeKey(config);
 if(storeCache){cache.set(lastShapeKey,m);if(cache.size>4)cache.delete(cache.keys().next().value);}
 model=patchAppearance(m,config);renderMs=ms;stale=false;renderState();$('loading').hidden=true;$('viewError').hidden=true;saveCurrent();
 recomputePlan();renderData();rebuildScene(true);
}
function schedule(){
 $('slicerNotice').hidden=true;
 if(animation){clearInterval(animation);animation=null;}autoCam=false;press=0;$('press').value=0;$('pressValue').value='0°';
 toggleMode();config=readConfig();const req=++epoch;
 if(requestAbort){requestAbort.abort();requestAbort=null;}clearTimeout(debounce);
 try{parameters(config);}catch(e){fail(e.message);return;}
 const key=shapeKey(config);
 if(model&&lastShapeKey===key){model=patchAppearance(model,config);stale=false;renderState();renderMs=0;saveCurrent();recomputePlan();renderData();rebuildScene(false);return;}
 if(cache.has(key)){accept(cache.get(key),req,0,false);return;}
 stale=true;$('labelSummary').hidden=true;enabled(false);indicate('Building…');$('loading').hidden=!!model;renderState(model?'Updating geometry… showing the previous model. Exports are disabled.':'');
 debounce=setTimeout(()=>build(req),120);
}
function fail(message){
 stale=true;$('labelSummary').hidden=true;indicate('Check parameters','bad');$('loading').hidden=true;renderState(model?'Preview out of date — correct the parameters. Exports disabled.':'',true);$('validation').className='validation bad';$('validation').textContent=message+(model?' • Preview is the last valid model; export disabled.':'');enabled(false);
 if(!model){$('viewError').hidden=false;$('viewError').textContent=message;}
}
function decodeModel(m){
 const bytes=s=>typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 for(const q of [...m.parts,...m.coupons,...m.section]){q.vertices=new Float32Array(bytes(q.vertices).buffer);q.indices=new Uint32Array(bytes(q.indices).buffer);}
 return m;
}
function warmFallback(req,params,start){
 workerPending={req,params,start};if(worker&&workerReady){worker.postMessage({request:req,params});return;}
 if(worker)return;
 try{worker=new Worker('./worker.mjs?v=2.24',{type:'module'});}catch(e){return mainFallback(req,params,start);}
 const timer=setTimeout(()=>{if(!workerReady&&workerPending){const w=workerPending;worker.terminate();worker=null;workerPending=null;mainFallback(w.req,w.params,w.start);}},4000);
 worker.onmessage=e=>{if(e.data.ready){clearTimeout(timer);workerReady=true;if(workerPending){worker.postMessage({request:workerPending.req,params:workerPending.params});}return;}
  if(e.data.request!==epoch)return;
  if(e.data.error){fail(e.data.error);return;}accept(e.data.model,e.data.request,Math.round(performance.now()-start));
 };
 worker.onerror=()=>{clearTimeout(timer);const w=workerPending;worker?.terminate();worker=null;workerReady=false;workerPending=null;if(w)mainFallback(w.req,w.params,w.start);};
}
async function mainFallback(req,p,start){try{const {generate}=await import('./geometry.mjs?v=2.24');if(req===epoch)accept(generate(p,true),req,Math.round(performance.now()-start));}catch(e){if(req===epoch)fail(e.message);}}
async function build(req=++epoch){
 if(req!==epoch)return;
 try{parameters(config);}catch(e){fail(e.message);return;}
 const p={...config},start=performance.now(),control=new AbortController();
 if(STATIC_ONLY){warmFallback(req,p,start);return;}
 requestAbort=control;
 const timer=setTimeout(()=>control.abort(),18000);
 try{
  const resp=await fetch('./render.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p),signal:control.signal});
  if(!resp.ok)throw Error('Native CAD unavailable');const d=await resp.json();if(req!==epoch)return;
  if(d.error){fail(d.error);return;}accept(decodeModel(d.model),req,Math.round(performance.now()-start));
 }catch(e){if(req===epoch)warmFallback(req,p,start);}
 finally{clearTimeout(timer);if(requestAbort===control)requestAbort=null;}
}
const scene=new THREE.Scene();scene.background=new THREE.Color('#e9ece8');
const camera=new THREE.PerspectiveCamera(36,1,.1,6000);camera.up.set(0,0,1);
let renderer=null,orbit=null,group=new THREE.Group(),ground=null;
scene.add(group);scene.add(new THREE.HemisphereLight(0xffffff,0x899d9c,2.4));
for(const [color,int,pos] of [[0xfff3e5,2.7,[250,150,350]],[0xbad7ff,1.2,[-200,-150,240]],[0xffffff,.8,[75,-220,100]]]){const light=new THREE.DirectionalLight(color,int);light.position.set(...pos);scene.add(light);}
try{
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0xe9ece8);renderer.localClippingEnabled=true;
 $('viewer').prepend(renderer.domElement);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.12;orbit.minDistance=5;orbit.maxDistance=2000;
 const resize=()=>{const v=$('viewer');renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/v.clientHeight;camera.updateProjectionMatrix();};
 new ResizeObserver(resize).observe($('viewer'));resize();
 const draw=()=>{requestAnimationFrame(draw);orbit.update();renderer.render(scene,camera);};draw();
}catch(e){renderError=e.message;$('viewError').hidden=false;$('viewError').textContent='3D preview unavailable: '+e.message+' — exports remain available.';}
function dispose(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
function clearScene(){scene.remove(group);dispose(group);group=new THREE.Group();scene.add(group);if(ground){scene.remove(ground);dispose(ground);ground=null;}}
const transl=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const rotation=(a,y,z)=>transl(0,y,z).multiply(new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(a))).multiply(transl(0,-y,-z));
function camRelease(a){
 if(!model||a<=0)return 0;if(model.params.latchStyle==='snap')return model.releaseAngle;
 // Hold the cam-out branch until the complete return sweep is clear; then snap.
 const c=model.tests.closing[0],points=c.sweep;
 if(a<=c.snapAt+1e-5)return 0;
 if(a<.15&&model.params.latchStyle!=='pull')return 11.0;
 for(let i=1;i<points.length;i++){if(a<=points[i][0]){
  const [x0,y0]=points[i-1],[x1,y1]=points[i];if(y0==null||y1==null)return model.releaseAngle;
  return Math.max(0,y0+(y1-y0)*(a-x0)/(x1-x0));
 }}return 0;
}
function rockerAngle(){
 if(!model)return 0;
 if(view==='exploded')return 0;
 if(model.params.latchStyle==='snap')return angle>0&&angle<model.tests.holdThrough+.25?model.releaseAngle:Math.min(model.releaseAngle,press);
 const rest=model.tests.resting?.[0]?.angle||0;
 const pull=model.params.latchStyle==="pull";
 const desired=autoCam?camRelease(angle):angle>0&&angle<(pull?model.tests.holdThrough+.25:5)?model.releaseAngle:press;
 return desired>0?(pull?1:-1)*Math.min(model.releaseAngle,desired):rest;
}
function poseMat(p){
 const m=model, a=angle, hinge=rotation(a,m.hinge.y,m.hinge.z);
 if(view==='exploded'){if(p.pose==='lid')return transl(0,0,30);if(p.pose==='top'||p.pose==='label')return transl(0,0,52);if(p.pose==='latch')return transl(0,24,0);}
 if(p.pose==='lid'||p.pose==='top'||p.pose==='label')return hinge;
 if(p.pose==='latch'){const r=rotation(rockerAngle(),m.pivot.y,m.pivot.z);return m.params.latchStyle==='pull'||m.params.latchStyle==='snap'?hinge.multiply(r):r;}
 return new THREE.Matrix4();
}
function springMesh(s){
 const a=new THREE.Vector3(s.x,s.a[0],s.a[1]);if(model.params.latchStyle==='pull')a.applyMatrix4(poseMat({pose:'lid'}));const b=view==='exploded'?a.clone().add(new THREE.Vector3(0,s.free,0)):new THREE.Vector3(s.x,s.b[0],s.b[1]).applyMatrix4(poseMat({pose:'latch'}));
 if(s.type==='plastic'){
  const len=a.distanceTo(b),pp=plasticProfiles(len),g=new THREE.Group(),angle=Math.atan2(b.z-a.z,b.y-a.y);
  for(const poly of [...pp.beams,...pp.pads]){const sh=new THREE.Shape(poly.map(([x,y])=>new THREE.Vector2(x,y))),geom=new THREE.ExtrudeGeometry(sh,{depth:PLASTIC.depth,bevelEnabled:false});geom.translate(0,0,-PLASTIC.depth/2);g.add(new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color:'#40a295',roughness:.65})));}g.position.copy(a);g.rotation.x=angle;return g;
 }
 const direction=b.clone().sub(a).normalize(),u=new THREE.Vector3(1,0,0),v=new THREE.Vector3().crossVectors(direction,u).normalize(),radius=(s.od-s.wire)/2,coils=7.5;
 const points=[];for(let i=0;i<=152;i++){const t=i/152,ph=coils*2*Math.PI*t,center=a.clone().lerp(b,t);center.addScaledVector(u,radius*Math.cos(ph)).addScaledVector(v,radius*Math.sin(ph));points.push(center);}
 const path=new THREE.CatmullRomCurve3(points),g=new THREE.TubeGeometry(path,152,s.wire/2,8,false);
 return new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#c6d6df',metalness:.8,roughness:.27}));
}
function meshObject(p,verts=p.vertices){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(verts,3));g.setIndex(new THREE.BufferAttribute(p.indices,1));g.computeVertexNormals();
 // Flat normals preserve crisp mechanical chamfers and actual triangulated shape.
 const mat=new THREE.MeshStandardMaterial({color:p.color,roughness:.72,metalness:.03,flatShading:true});
 return new THREE.Mesh(g,mat);
}
function shaft(h){
 const obj=new THREE.Group(),mat=()=>new THREE.MeshStandardMaterial({color:'#b8bacc',metalness:.8,roughness:.27});
 const cyl=(r,len,x,seg=32)=>{let g=new THREE.CylinderGeometry(r,r,len,seg);g.rotateZ(Math.PI/2);let o=new THREE.Mesh(g,mat());o.position.set(x,h.y,h.z);obj.add(o);};
 if(h.type==='insert'){
  cyl(1.5,h.len,h.x+h.headAt+h.len/2,24);cyl(2.75,3,h.x+h.headAt-1.5,32);
  // Schematic brass sleeve: smaller insertion lead, knurled envelope, central M3 bore.
  const l=h.insertLen,r=h.insertOD/2,profile=[[1.5,-l/2],[1.94,-l/2],[1.94,-l/2+.5],[r,-l/2+.8],[r,-.3],[2.12,0],[r,.3],[r,l/2-.28],[r-.18,l/2],[1.5,l/2],[1.5,-l/2]];
  const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),40);g.rotateZ(-Math.PI/2);
  const brass=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#c6a14c',metalness:.7,roughness:.36}));brass.position.set(h.x+h.insertFace-l/2,h.y,h.z);obj.add(brass);
 }else if(h.type==='recessed'){
  cyl(1.5,h.len,h.x+h.headAt+h.len/2,24);cyl(2.75,3,h.x+h.headAt-1.5,32);
  const g=new THREE.CylinderGeometry(h.nutAF/Math.sqrt(3),h.nutAF/Math.sqrt(3),h.nutHeight,6);g.rotateY(Math.PI/6);g.rotateZ(Math.PI/2);const nut=new THREE.Mesh(g,mat());nut.position.set(h.x+h.insertFace-h.seatDepth+h.nutHeight/2,h.y,h.z);obj.add(nut);
  cyl(2.3,.8,h.x+h.insertFace-h.seatDepth+h.nutHeight-.4,24);
 }else{cyl(1.5,h.len,h.x,24);cyl(2.8,2.7,h.x-h.len/2-1.25,24);cyl(3.1,2.5,h.x+h.len/2-1.4,6);}
 return obj;
}
function svgNode(name,attrs={},text=''){const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e;}
function hull2(points){
 const pts=[...new Map(points.map(t=>[t[0].toFixed(3)+','+t[1].toFixed(3),t])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let lo=[],hi=[];
 for(const a of pts){while(lo.length>=2&&cross(lo.at(-2),lo.at(-1),a)<=0)lo.pop();lo.push(a);}for(const a of [...pts].reverse()){while(hi.length>=2&&cross(hi.at(-2),hi.at(-1),a)<=0)hi.pop();hi.push(a);}lo.pop();hi.pop();return lo.concat(hi);
}
function drawBed(){
 const svg=$('bedSvg');svg.replaceChildren();if(!model)return;
 const {bedX:X,bedY:Y}=model.params,plate=currentPlate(),un=currentUnplaced();
 const extraX=un?Math.max(14,(un.size[0]-X)/2+12):14,extraY=un?Math.max(14,(un.size[1]-Y)/2+12):14;
 svg.setAttribute('viewBox',[-extraX,-extraY,X+2*extraX,Y+2*extraY].join(' '));
 svg.append(svgNode('rect',{x:0,y:0,width:X,height:Y,fill:'#fffefa',stroke:'#60746d','stroke-width':.85,rx:1}));
 for(let i=10;i<X;i+=10)svg.append(svgNode('line',{x1:i,x2:i,y1:0,y2:Y,stroke:i%50===0?'#c4cec7':'#e5e9e3','stroke-width':i%50===0?.45:.22}));
 for(let i=10;i<Y;i+=10)svg.append(svgNode('line',{x1:0,x2:X,y1:i,y2:i,stroke:i%50===0?'#c4cec7':'#e5e9e3','stroke-width':i%50===0?.45:.22}));
 svg.append(svgNode('text',{x:X/2,y:-4,'text-anchor':'middle',class:'bed-title'},(un?'UNPLACED: '+un.part.name:'Plate '+(plate?.number||'—'))+' · '+X+' × '+Y+' mm'));
 svg.append(svgNode('text',{x:X/2,y:Y+7,'text-anchor':'middle',class:'bed-dimension'},'X '+X+' mm   ·   amber dashed = brim + 2 mm safety envelope'));
 if(!plate&&!un){svg.append(svgNode('text',{x:X/2,y:Y/2,'text-anchor':'middle',class:'bed-title'},'No part fits the selected plate'));return;}
 const entries=plate?plate.entries:[{index:un.index,x:(X-un.size[0])/2,y:(Y-un.size[1])/2,w:un.size[0],d:un.size[1],rotate:false,brim:0,advice:un.advice}];
 for(const e of entries){
  const part=model.parts[e.index],q=printMesh(part),b=e.brim,gy=Y-e.y-e.d;
  if(b>0&&e.poly)svg.append(svgNode('polygon',{points:e.poly.map(([x,y])=>x+','+(Y-y)).join(' '),fill:'#f1d8a730',stroke:'#bf8a37','stroke-width':.85,'stroke-dasharray':'2 1.5'}));
  let pts=[];if(e.hull)pts=e.hull.map(([x,y])=>[e.x+x,Y-e.y-y]);else for(let i=0;i<q.vertices.length;i+=3){let x=q.vertices[i],y=q.vertices[i+1];pts.push([e.x+x,Y-e.y-y]);}
  const h=hull2(pts);let poly=svgNode('polygon',{points:h.map(a=>a.join(',')).join(' '),fill:un?'#e78767':part.color,'fill-opacity':.78,stroke:un?'#a23222':'#354b51','stroke-width':.65});poly.append(svgNode('title',{},part.name+' · '+dims(q.size)+' · '+(e.advice.width?e.advice.width+' mm brim recommended':'no brim normally needed')));svg.append(poly);
  let name=part.name+(e.angle?' · '+fmt(e.angle)+'°':'');if(e.w<24&&e.d>e.w){const cx=e.x+e.w/2,cy=gy+e.d/2;svg.append(svgNode('text',{x:cx,y:cy,'text-anchor':'middle',class:'bed-label',transform:'rotate(-90 '+cx+' '+cy+')'},name));}
  else svg.append(svgNode('text',{x:e.x+e.w/2,y:gy+e.d/2,'text-anchor':'middle',class:'bed-label'},name));
 }
}
function rebuildScene(reset=false){
 if(!model)return;const print=view==='print';
 $('plateToolbar').hidden=!print;$('assemblyControls').hidden=print;$('bedSvg').toggleAttribute('hidden',!print);$('viewer').closest('.viewer-shell').classList.toggle('print-mode',print);
 if(renderer)renderer.domElement.style.visibility=print?'hidden':'visible';
 if(print){drawBed();return;}
 if(!renderer)return;clearScene();const m=model;
  const detailed=view==='latch',sectioned=detailed&&$('cutaway').checked;
  const shown=detailed?(sectioned?m.section:m.coupons):m.parts;
  for(const p of shown){if(p.pose==='spring')continue;const o=meshObject(p);o.applyMatrix4(poseMat(p));group.add(o);}
  if($('showHardware').checked){
   const hardware=detailed?['hinge','pivot','strike'].map(role=>({...m.hardware.find(h=>h.role===role),x:0})):m.hardware;
   for(const h of hardware){const o=shaft(h);if(h.role===(m.params.latchStyle==='pull'||m.params.latchStyle==='snap'?'pivot':'strike'))o.applyMatrix4(poseMat({pose:'lid'}));if(sectioned)o.traverse(c=>{if(c.material)c.material.clippingPlanes=[new THREE.Plane(new THREE.Vector3(m.params.fastener!=='nyloc'?1:-1,0,0),.02)];});group.add(o);}
   if(m.springs.length)for(const source of detailed?[{...m.springs[0],x:0}]:m.springs)group.add(springMesh(source));
   if(!detailed)for(const h of m.topScrews){let o=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,h.len,24).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:'#a9abb8',metalness:.7,roughness:.35}));o.position.set(h.x,h.y,h.z+3-h.len/2);const gg=new THREE.Group();gg.add(o);gg.applyMatrix4(poseMat({pose:'top'}));group.add(gg);}
  }
  if($('showGrid').checked){let size=Math.max(200,Math.max(m.params.W,m.params.D)*2.8),box=new THREE.Box3().setFromObject(group);ground=new THREE.GridHelper(size,Math.ceil(size/10),0x9cad9f,0xc8d1c9);ground.rotation.x=Math.PI/2;ground.position.z=box.min.z-.25;scene.add(ground);}
 if(reset)fitCamera();
}
function fitCamera(){
 if(!model||!orbit||view==='print')return;let b=new THREE.Box3().setFromObject(group),center=b.getCenter(new THREE.Vector3()),sz=b.getSize(new THREE.Vector3()),dist=Math.max(sz.x,sz.y,sz.z)*1.8;
 let direction=new THREE.Vector3(1.08,1.42,.94);
 if(view==='hinge'){center.set(model.params.hxs[0],model.hinge.y,model.hinge.z);dist=63;direction.set(-1,-1.7,.8);}
 if(view==='latch'){center.set(0,model.pivot.y+1,model.pivot.z+3);dist=95;direction.set(1.8,.8,.25);}
 if(view==='print')direction.set(.65,-.95,1.8);
 if(view!=='hinge'&&view!=='latch'){
   const d=direction.clone().normalize(),right=new THREE.Vector3().crossVectors(d,camera.up).normalize(),up=new THREE.Vector3().crossVectors(right,d).normalize();
   const tv=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),th=tv*camera.aspect;dist=0;
   for(let x of [b.min.x,b.max.x])for(let y of [b.min.y,b.max.y])for(let z of [b.min.z,b.max.z]){
     const v=new THREE.Vector3(x,y,z).sub(center);dist=Math.max(dist,v.dot(d)+1.16*Math.max(Math.abs(v.dot(up))/tv,Math.abs(v.dot(right))/th));
   }
 }
 camera.position.copy(center).add(direction.normalize().multiplyScalar(dist));orbit.target.copy(center);camera.near=Math.max(.05,dist/1500);camera.far=dist*20+1000;camera.updateProjectionMatrix();orbit.update();
}
function showView(v){
 if(animation){clearInterval(animation);animation=null;}autoCam=false;press=0;$('press').value=0;$('pressValue').value='0°';view=v;if(v==='closed'||v==='hinge'||v==='latch'||v==='exploded'||v==='print')angle=0;else if(v==='open')angle=110;if(v==='latch')$('cutaway').checked=true;if(v==='print')recomputePlan();
 $('angle').value=angle;$('angleValue').value=angle+'°';for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('active',b.dataset.view===view);rebuildScene(true);
}
function validGeometry(m){
 const T=m.tests;
 if(m.params.sealEnabled&&(!T.seal||T.seal.missing>.05||T.seal.coverMissing>.05||T.seal.residual>.05||T.seal.remainingOuter<.8-1e-8))return false;
 if(T.dividers&&(T.dividers.baseMissing>.05||T.dividers.lidMissing>.05||T.dividers.gapOverlap>.05||T.dividers.hardwareOverlap>.05||Math.abs(T.dividers.gap-m.params.dividerClearance)>.001))return false;
 if(m.params.latchStyle==='snap'){return T.snap?.length===m.params.lc&&T.snap.every(x=>x.rigidOverlap<.05&&!x.blocked&&x.flexDeflection<.9&&x.sweep<.05&&x.minZ>=0&&x.latchLift>.1&&x.stop>.05&&x.contactBias>.1&&x.projection<=10&&x.penetration<.05&&x.open<.05)&&T.closedOverlap<.05&&T.gridFitOverlap<.05&&T.lidOpen.every(x=>x[1]<.05)&&T.jigOverlap.every(x=>x<.05)&&T.identification.basePlateOverlap<.05&&T.identification.hookPlateOverlap<.05&&T.identification.openPlateOverlap<.05&&(!m.params.closureLands||T.downTravel.front<=m.params.landClearance+.025&&T.downTravel.vertical<=m.params.landClearance+.025)&&(m.params.heightMode!=='z'||T.binFit&&T.binFit.baseOverlap<.05&&T.binFit.lidOverlap<.05&&T.binFit.clearance>=m.params.binClearance-.01);}
 if(m.params.latchStyle==='pull'){
  return T.pull&&T.identification.basePlateOverlap<.05&&T.identification.hookPlateOverlap<.05&&T.identification.openPlateOverlap<.05&&(!m.params.closureLands||T.downTravel&&T.downTravel.front<=m.params.landClearance+.025&&T.downTravel.vertical<=m.params.landClearance+.025)&&(m.params.heightMode!=='z'||T.binFit&&T.binFit.baseOverlap<.05&&T.binFit.lidOverlap<.05&&T.binFit.clearance>=m.params.binClearance-.01)&&T.closedOverlap<.05&&T.gridFitOverlap<.05&&T.hookClosed.every(a=>a[0]+a[2]+a[4]<.05)&&T.release.every(a=>a<.05)&&T.lidOpen.every(a=>a[1]<.05)&&T.lockedLift.every(a=>a>.1)&&T.stop.every(a=>a>.01)&&T.endStop.every(x=>x.atRelease<.05&&x.at24>.1)&&T.resting.every(x=>x.pinOverlap<.01&&x.lidOverlap<.01&&x.freeTravel<.7)&&T.spring.every(x=>x.actualStop>m.releaseAngle&&x.actualStop<24&&x.min>=5.1&&x.overlap<=.1&&(x.type!=='pen'||x.penGuideOverlap<.01&&x.penGuideVolume>4.5))&&T.closing.every(x=>!x.blocked&&x.maxRequired<m.releaseAngle&&x.camOverlap<.05&&x.releasePath<.05&&x.returnPath<.05)&&T.jigOverlap.every(x=>x<.05);
 }
 return (!T.identification||T.identification.basePlateOverlap<.05&&T.identification.hookPlateOverlap<.05&&T.identification.openPlateOverlap<.05)&&(!m.params.closureLands||T.downTravel&&T.downTravel.front<=m.params.landClearance+.025&&T.downTravel.vertical<=m.params.landClearance+.025)&&(m.params.heightMode!=='z'||T.binFit&&T.binFit.baseOverlap<.05&&T.binFit.lidOverlap<.05&&T.binFit.clearance>=m.params.binClearance-.01)&&T.closedOverlap<.05&&T.gridFitOverlap<.05&&T.hookClosed.every(a=>a[0]+a[2]+a[4]<.05)&&T.release.every(a=>a<.05)&&T.lidOpen.every(a=>a[1]<.05)&&T.lockedLift.every(a=>a>.1)&&T.stop.every(a=>a>.1)&&T.resting.every(x=>x.pinOverlap<.01&&x.lidOverlap<.01&&x.freeTravel<.7&&x.loadContactY>=(m.params.lowProfile?.4:0.001)&&x.travelOut<x.freeTravel+.002&&x.travelIn>x.freeTravel-.002)&&T.spring.every(x=>x.actualStop>=17.5&&x.actualStop<=22&&x.min>=(x.type==='plastic'?5.7:5.1)&&x.overlap<=.1&&(x.type!=='plastic'||x.seatContact<=1.2)&&(x.type!=='pen'||x.penGuideOverlap<.01&&x.penGuideVolume>4.5))&&T.closing.every(x=>!x.blocked&&x.maxRequired<=15&&x.camOverlap<.05&&!x.camDirectionViolations)&&T.jigOverlap.every(x=>x<.05)&&(m.params.fastener!=='insert'||T.insertSeats?.length===m.hardware.length&&T.insertSeats.every(x=>x.pilotOverlap<.01&&x.couponPilotOverlap<.01&&x.shaftOverlap<.01&&x.wallMin>=1.6&&x.receiverWidth>=x.depth+1&&x.engagement>=5&&x.headGap>=.2&&x.sideGap>=.2))&&(m.params.fastener!=='recessed'||T.insertSeats?.length===m.hardware.length&&T.insertSeats.every(x=>x.pilotOverlap<.01&&x.couponPilotOverlap<.01&&x.shaftOverlap<.01&&x.wallMin>=1.6&&x.shoulder>=3.0&&x.tipBeyond>=.5&&x.antiRotation>.1&&x.shoulderContact>.1&&x.headGap>=.2&&x.sideGap>=.2));
}
function renderData(){
 const m=model,p=m.params,pull=p.latchStyle==='pull',snap=p.latchStyle==='snap',metrics=$('metrics').querySelectorAll('strong');showLabelSummary(m);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let q of m.parts)for(let k=0;k<3;k++){min[k]=Math.min(min[k],q.bounds.min[k]);max[k]=Math.max(max[k],q.bounds.max[k]);}
 metrics[0].textContent=dims(max.map((x,i)=>x-min[i]));metrics[1].textContent=fmt(p.ix)+' × '+fmt(p.iy)+' × '+fmt(p.closedClearance)+' mm';metrics[2].textContent='≈ '+Math.round(m.parts.reduce((sum,q)=>sum+q.volume,0)*.001*({'ABS/ASA':1.08,PETG:1.27,PLA:1.24}[p.material]||1.08))+' g '+p.material+' solid';metrics[3].textContent=p.hc+' hinges · '+p.lc+(p.lc===1?' lock':' locks')+(p.fastener==='insert'?' · inserts':'');
 $('pressLabel').textContent=snap?'Pull clip':pull?'Pull latch':'Push latch';$('demoClose').hidden=snap;$('press').max=m.releaseAngle;
 $('mechanismHelp').textContent=snap?'Close the lid first, then push each lid-mounted clip inward until it snaps over the fixed lower pin. Reach under each grip, pull outward, then raise the lid with the same grip. The clip stays with the lid. No separate spring. Verify the complete printed box and all latches before use.':pull?'The rocker pivots on the lid, with the fixed striker on the base. Reach under each grip, pull it outward to release, then raise the lid with the same grip. With two locks, use both hands; support the base. The spring returns the rocker when released. Do not lift the closed box by the rocker.':'Lower the lid and the steel striker rides the ramp. The captive spring snaps the hook onto the striker. Press the lower thumb paddle to release, then raise the lid. Opening load bears on the rigid hook and stop, not the spring.';
 const valid=!stale&&validGeometry(m);indicate(valid?(renderMs?'Ready · '+(renderMs/1000).toFixed(1)+'s':'Solid model ready'):'Geometry check failed',valid?'good':'bad');const validation=$('validation');
 const notFit=(platePlan?.oversized||[]).map(d=>d.part);
 const allplate=platePlan?.plates.length===1;
 validation.className='validation'+(!valid||notFit.length||platePlan?.oversized.length?' bad':'');
 validation.textContent=valid?'✓ '+(snap?(snapCouponTested(p.snapEngagement)?'Flat lid snap — 0.45 mm coupon physically accepted; ':'Flat lid snap — untested engagement; ')+'30° release and 180° hinge checked; estimated flexure travel '+fmt(Math.max(...m.tests.snap.map(x=>x.flexDeflection)),2)+' mm. ':'Auto-close cam, '+(pull?m.releaseAngle+'° pull-release':'17° push-release')+', 180° hinge, spring travel and both hard stops checked. ')+'Nominal striker play '+fmt(Math.max(...m.tests.resting.map(x=>x.freeTravel)),2)+' mm upward / '+fmt(m.tests.downTravel.front,3)+' mm downward (nominal fixed axes). Nominal pin bore clearance '+fmt(p.pinClearance,2)+' mm diametral (rocker '+fmt(p.rockerClearance,2)+', fixed striker '+fmt(p.strikerClearance,2)+'). Worst nominal one-sided clearance-stack estimate '+fmt(Math.max(...m.tests.resting.map(x=>x.stackOneSided)),2)+' mm, or '+fmt(Math.max(...m.tests.resting.map(x=>x.stackFixedStriker)),2)+' mm if striker fixed. Tune on the printed coupon. '+(p.fastener==='insert'?'Insert pilots and screw clearance checked; test heat-setting on coupon. ':p.fastener==='recessed'?'Hex seat, anti-rotation and shoulder checked; test nut fit on coupon. ':'')+([...(m.tests.springSupport||[]),...(m.tests.pivotSupport||[])].some(s=>s.limited)?'⚠ Very shallow footed base: one or more lower support ramps retain the earlier slope to preserve Gridfinity feet; inspect supports in slicer. ':snap?'Lever exported on side; check printed flexure and base/lid supports. ':pull?'Rocker exported front-face down; check base/lid supports in your slicer. ':'Spring-seat and lower pivot-ear supports 50° to the bed.  ')+('Front projection '+fmt(Math.max(...m.tests.projection.map(x=>x.closed)),1)+' mm closed / '+fmt(Math.max(...m.tests.projection.map(x=>x.released)),1)+' mm '+(pull?'pulled':'pressed')+'. ')+(m.tests.seal?'Experimental cord seal: Ø'+fmt(m.tests.seal.diameter,2)+' mm, groove '+fmt(m.tests.seal.width,2)+' × '+fmt(m.tests.seal.depth,2)+' mm, cut length ~'+fmt(m.tests.seal.length,1)+' mm, 20% nominal squeeze; no waterproof rating. ':'')+(m.tests.dividers?'Matched 2 mm base/lid compartment walls; nominal seam gap '+fmt(m.tests.dividers.gap,2)+' mm. Verify printed fit and thin contents. ':'')+(notFit.length?'⚠ Too large for selected bed: '+notFit.map(x=>x.name).join(', ')+'.':platePlan?.oversized.length?'Some parts do not fit with the reserved brim margin.':allplate?'All parts fit one plate.':platePlan.plates.length+' print plates planned.')+(p.baseFloor>p.floor+.01?' Base floor '+fmt(p.baseFloor)+' mm for the 45° foot transition.':''):'Model failed a nominal geometry check. Modify size or clearance; export disabled.';
 if(valid&&renderError){$('viewError').hidden=false;$('viewError').textContent='3D preview unavailable. Exports remain available.';}
 const tbody=$('parts');tbody.replaceChildren();
 m.parts.forEach((part,i)=>{
  const row=document.createElement('tr'),td=document.createElement('td'),sw=document.createElement('span');sw.className='swatch';sw.style.background=part.color;td.append(sw,document.createTextNode(part.name));row.append(td);
  const size=document.createElement('td');size.textContent=dims(printMesh(part).size);if(notFit.includes(part))size.className='warn';row.append(size);const bt=document.createElement('td'),ba=brimAdvice(part,p),tag=document.createElement('span');tag.className='brim-tag'+(ba.width?'':' none');tag.textContent=ba.width?ba.width+' mm':'No';tag.title=ba.reason;bt.append(tag);row.append(bt);
  const actions=document.createElement('td');for(let ext of ['STL','3MF']){const b=document.createElement('button');b.textContent=ext;b.className='part-btn';b.onclick=()=>download(ext==='STL'?stl(part):make3mf([part]),safe(config.name)+'-'+safe(part.name)+'.'+ext.toLowerCase());actions.append(b);}row.append(actions);tbody.append(row);
 });
 const bm=$('bom'),compact=$('bomCompact'),source=$('bomSource');bm.replaceChildren();compact.replaceChildren();source.replaceChildren();
 const fa=$('fastenerAssembly');fa.replaceChildren();let ft=document.createElement('b'),fp=document.createElement('p');
 ft.textContent=p.fastener==='insert'?'Heat-set pin retention':p.fastener==='recessed'?'Recessed Nyloc pin retention':'Nyloc pin retention';
 fp.textContent=p.fastener==='insert'?'Heat-set each standard 5.7 mm brass insert from the wider ear’s outer face, flush, before assembly. Let cool; verify the passage is clear. Fit M3 × 30 screws from the opposite side, retain with removable low-strength threadlocker compatible with the mating metals only, leaving about 0.3 mm head clearance. Never clamp the moving joint. Check the actual screw shank, free rotation, preload and retention on the motion coupon.':p.fastener==='recessed'?'Seat M3 DIN 985 nuts from the wider ear’s outer face, nylon ring facing outward. Engage M3 × 30 screw from opposite side, holding nut in the hex socket. Leave 0.3 mm head clearance: no clamp preload. Confirm at least one full thread beyond nylon and free movement on the coupon.':'Fit M3 × 30 screws and Nyloc nuts; do not clamp the hinge or moving rocker. Verify free rotation and spring return.';
 fa.append(ft,fp);
 const items=hardwareBOM(m),figures=$('bomDrawings');figures.replaceChildren();
 for(const d of drawings(m)){let card=document.createElement('article');card.className='bom-figure';let a=document.createElement(d.url?'a':'strong');if(d.url){a.href=d.url;a.rel='noopener';a.target='_blank';}a.textContent=d.title+(d.url?' ↗':'');card.append(a);let drawing=document.createElement('img');drawing.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.svg);drawing.alt=d.title+' dimension drawing in mm';card.append(drawing);figures.append(card);}
 for(const item of items){
  const text=item.qty+' × '+item.label,li=document.createElement('li'),chip=document.createElement(item.url?'a':'span');chip.className='bom-chip';chip.textContent=text;
  if(item.url){chip.href=item.url;chip.target='_blank';chip.rel='noopener';let a=chip.cloneNode(true);a.className='';li.append(a);}else li.textContent=text;
  if(item.note)chip.title=item.note;
  bm.append(li);compact.append(chip);
 }
 if(!snap&&p.springType==='plastic'){let chip=document.createElement('span');chip.className='bom-chip';chip.textContent=p.lc+' × printed TPU 95A bow spring (not purchased)';compact.append(chip);}
 const spec=$('springSpec');spec.replaceChildren();const strong=document.createElement('strong');strong.textContent=snap?'Flat lid-mounted snap flexure (no spring)':p.springType==='plastic'?'Printable TPU bow spring':p.springType==='pen'?'Reused click-pen spring':'Steel compression spring';spec.append(strong);
 const small=document.createElement('small');small.textContent=snap?'PETG suggested, print on side. 0.45 mm coupon accepted; verify complete-box fit and repeat cycles. No fatigue or load certification.':p.springType==='plastic'?'TPU 95A, flat print. Keyed, replaceable bow flexure. No additional purchased spring; force and durability require physical coupon test.':p.springType==='pen'?'Often found in retractable pens (~25 mm long). Measured OD '+fmt(p.penSpringOD,2)+' mm, wire '+fmt(p.penSpringWire,2)+' mm, ID '+fmt(p.penSpringOD-2*p.penSpringWire,2)+' mm. Trim to 10 mm free length and deburr. Cut end over the tapered '+(pull?'lid':'base')+' guide; original flat end in the rocker. Check force and coil bind on the coupon.':'Ø4.5 × 10 mm, wire Ø0.5 mm. Captive return spring; rigid hook carries opening load.';spec.append(small);
 if(snap){source.textContent='No purchased spring. 0.45 mm is the accepted coupon setting; test your printed fit.';}else if(p.springType==='metal'){
  const a=document.createElement('a');a.href='https://www.mateza.eu/e-shop/coil-spring-compression-d-d-4-5-0-5-mm-l-10-mm';a.target='_blank';a.rel='noopener';a.textContent='Mateza · PRUZTL 0,5x04,5-10';source.append('Spring source: ',a,' · 1.81 N/mm, min. working length 5.1 mm. ');
  const b=document.createElement('a');b.href='https://www.leespring.com/compression-specific-new/433341';b.target='_blank';b.rel='noopener';b.textContent='Lee Spring stainless alternative';source.append(b);
  const c=a.cloneNode(true);small.append(' ',c);
 }else if(p.springType==='pen')source.textContent='Reuse a suitable click-pen spring; no catalogue stiffness or durability is assumed. Verify dimensions, seat fit, reliable return and compression below '+fmt(Math.min(...m.tests.spring.map(s=>s.min)),2)+' mm without coil bind (nominal minimum seat gap). Trim safely with eye protection.';else source.textContent='Print spring separately in TPU 95A. Do not print this flexure in rigid PLA or standard ABS; verify return force and fatigue with the coupon.';
 $('copyBom').onclick=async()=>{const text=bomText(m);try{await navigator.clipboard.writeText(text);$('copyBom').textContent='Copied';}catch{let el=document.createElement('textarea');el.value=text;document.body.append(el);el.select();document.execCommand('copy');el.remove();$('copyBom').textContent='Copied';}setTimeout(()=>$('copyBom').textContent='Copy BOM',1300);};
 const note=document.createElement('li');note.textContent=snap?'Reach under each lid-mounted clip, pull outward and lift; close the lid first and push each clip inward until it snaps.':pull?(p.lc===1?'Reach underneath, pull outward and lift.':'Pull the grips outward and lift together; two locks use both hands.') :p.lc>1?'Multiple push locks must be pressed together while lifting.':'One centered push lock for single-thumb release.';bm.append(note);
 recomputePlan();enabled(valid);
}
function download(data,name){if(stale&&!name.endsWith('.json'))return;let b=data instanceof Blob?data:new Blob([data],{type:'application/octet-stream'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);}
function presets(){try{return JSON.parse(localStorage.getItem('boxmaker.presets')||'{}')}catch{return {}}}
function refreshPresets(selected=''){let s=$('preset');s.replaceChildren(new Option('Saved projects…',''));for(let name of Object.keys(presets()).sort())s.append(new Option(name,name));s.value=selected;}
for(let k of keys){let el=$(k);el.addEventListener('input',()=>{if(k==='heightMode'){if(el.value==='z'&&lastHeightMode==='mm'){try{const p=parameters({...readConfig(),heightMode:'mm'});$('binZ').value=Math.max(1,Math.floor((p.closedClearance-(p.binLip?4.4:0)-p.binClearance)/7));}catch{}}lastHeightMode=el.value;}if(k==='insideGrid'&&el.checked){$('divX').value=0;$('divY').value=0;}schedule();});el.addEventListener('change',()=>toggleMode());}
$('printer').onchange=()=>{const a=$('printer').value.split(',');if(a.length===3){for(let [i,k] of ['bedX','bedY','bedZ'].entries())$(k).value=a[i];schedule();}};
$('reset').onclick=()=>{writeConfig(defaults);schedule();};
$('savePreset').onclick=()=>{const name=$('name').value.trim();if(!name){$('name').focus();return;}const p=presets();p[name]=readConfig();localStorage.setItem('boxmaker.presets',JSON.stringify(p));refreshPresets(name);};
$('preset').onchange=()=>{const p=presets()[$('preset').value];if(p){writeConfig(p);schedule();}};
$('deletePreset').onclick=()=>{const n=$('preset').value;if(!n)return;const p=presets();if(!confirm('Delete saved project '+n+'?'))return;delete p[n];localStorage.setItem('boxmaker.presets',JSON.stringify(p));refreshPresets();};
$('exportJson').onclick=()=>download(new Blob([JSON.stringify(readConfig(),null,2)],{type:'application/json'}),safe(config.name)+'.json');
$('importButton').onclick=()=>$('importFile').click();
$('importFile').onchange=async()=>{try{const data=JSON.parse(await $('importFile').files[0].text());parameters({...defaults,latchStyle:"push",...data});writeConfig(data);schedule();}catch(e){fail('Invalid project: '+e.message);}finally{$('importFile').value='';}};
$('download').onclick=()=>{if(model&&!stale)download(bundle(model,false,$('reserveBrim').checked,$('arbitrary').checked,$('centerBed').checked),safe(config.name)+'-print-files.zip');};
$('couponDownload').onclick=()=>{if(model&&!stale)download(bundle(model,true,$('reserveBrim').checked,$('arbitrary').checked,$('centerBed').checked),safe(config.name)+'-fit-coupons.zip');};
$('plateDownload').onclick=()=>{const plate=currentPlate();if(plate&&!stale){const data=plateFileData(model,plate);download(make3mf(data.parts,data.positions),safe(config.name)+'-plate-'+plate.number+'.3mf');}};
$('plateViewDownload').onclick=$('plateDownload').onclick;
$('plateSelect').onchange=()=>{plateIndex=Number($('plateSelect').value);recomputePlan();drawBed();};
$('reserveBrim').onchange=$('arbitrary').onchange=$('centerBed').onchange=()=>{recomputePlan();if(!stale)renderData();drawBed();};
$('slicerNotice').onclick=()=>$('slicerNotice').hidden=true;
$('sendSlicer').onclick=async()=>{
 if(STATIC_ONLY||stale||sendBusy||!currentPlate())return;
 if(view!=='print')showView('print');
 const plate=currentPlate(),d=plateFileData(model,plate),bytes=make3mf(d.parts,d.positions),name=safe(config.name)+'-plate-'+plate.number+'.3mf';
 const el=$('slicerNotice');el.hidden=false;el.className='slicer-notice';el.textContent='Sending plate '+plate.number+' to local PrusaSlicer…';
 sendBusy=true;enabled(false);$('sendSlicer').textContent='Opening PrusaSlicer…';
 try{
  const resp=await fetch('http://127.0.0.1:47823/open',{method:'POST',mode:'cors',headers:{'Content-Type':'application/octet-stream','X-BoxMaker-Request':'1','X-BoxMaker-Name':encodeURIComponent(name)},body:bytes,signal:AbortSignal.timeout(33000)});
  const result=await resp.json();if(!resp.ok||!result.ok||!result.importConfirmed)throw Error(result.error||'Local bridge rejected the plate');
  el.textContent='Plate '+plate.number+' imported in PrusaSlicer (confirmed). Saved to Downloads: '+result.file+'. No print started.';
 }catch(err){
  el.className='slicer-notice bad';el.textContent='Local PrusaSlicer connection unavailable on this device. Download the selected 3MF and open manually, or install the BoxMaker helper on this Mac. '+err.message;
 }finally{sendBusy=false;enabled(!stale);}
};
$('bomButton').onclick=()=>$('bomPanel').scrollIntoView({behavior:'smooth',block:'center'});
for(let b of document.querySelectorAll('[data-view]'))b.onclick=()=>showView(b.dataset.view);
$('fitView').onclick=fitCamera;
$('angle').oninput=()=>{if(animation){clearInterval(animation);animation=null;}autoCam=false;press=0;$('press').value=0;$('pressValue').value='0°';angle=Number($('angle').value);$('angleValue').value=angle+'°';if(view!=='open'){view='open';for(let b of document.querySelectorAll('[data-view]'))b.classList.toggle('active',b.dataset.view==='open');}rebuildScene(false);};
$('press').oninput=()=>{if(animation){clearInterval(animation);animation=null;}autoCam=false;press=Number($('press').value);$('pressValue').value=fmt(press)+'°';if(view==='print'||view==='exploded'){view='latch';$('cutaway').checked=true;angle=0;for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('active',b.dataset.view===view);}rebuildScene(false);};
$('cutaway').onchange=()=>{if($('cutaway').checked&&view!=='latch'){showView('latch');}else rebuildScene(false);};
$('demoClose').onclick=()=>{if(!model||stale)return;if(animation)clearInterval(animation);view='latch';$('cutaway').checked=true;autoCam=true;press=0;const startAngle=model.params.latchStyle==="pull"?Math.max(6,model.tests.holdThrough+.5):6;angle=startAngle;for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('active',b.dataset.view===view);rebuildScene(true);
 const start=performance.now();animation=setInterval(()=>{let t=Math.min(1,(performance.now()-start)/2400);angle=startAngle*(1-t);$('angle').value=angle;$('angleValue').value=fmt(angle)+'°';const r=camRelease(angle);$('press').value=r;$('pressValue').value=fmt(r)+'°';rebuildScene(false);if(t===1){clearInterval(animation);animation=null;autoCam=false;press=0;$('press').value=0;$('pressValue').value='0°';rebuildScene(false);}},70);
};
$('showHardware').onchange=() =>rebuildScene(false);$('showGrid').onchange=()=>rebuildScene(false);
// Preview height is stored independently from project/preset data.
function initPreviewResize(){
 const shell=document.querySelector('.viewer-shell'),workspace=document.querySelector('.workspace'),handle=$('previewResize'),viewer=$('viewer');
 const mq=matchMedia('(max-width:760px)'),standard={desktop:.46,mobile:.18};
 const preference={...standard},storageKey='boxmaker.previewHeight';
 const bounds={desktop:[.26,.83],mobile:[.12,.42]};
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
  for(const key of Object.keys(standard))if(typeof saved?.[key]==='number'&&Number.isFinite(saved[key]))preference[key]=clamp(saved[key],...bounds[key]);
 }catch{}
 const mode=()=>mq.matches?'mobile':'desktop';
 const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(preference));}catch{}};
 function available(){return mq.matches?window.innerHeight:workspace.clientHeight;}
 function limits(){
  const a=Math.max(1,available()),mobile=mq.matches;
  if(mobile)return [Math.min(110,a*.29),Math.max(Math.min(110,a*.29),Math.min(340,a*.42))];
  const chrome=[...shell.children].filter(e=>e!==viewer).reduce((sum,e)=>sum+e.offsetHeight,2);
  const max=Math.max(1,Math.min(a*.83,a-100));
  return [Math.min(max,Math.max(a*.26,chrome+120)),max];
 }
 function apply(){
  const key=mode(),a=Math.max(1,available()),[min,max]=limits();
  const height=Math.round(clamp(preference[key]*a,min,max));
  if(mq.matches)viewer.style.setProperty('--mobile-preview-height',height+'px');
  else workspace.style.setProperty('--preview-height',height+'px');
  handle.setAttribute('aria-valuemin',String(Math.round(min/a*100)));
  handle.setAttribute('aria-valuemax',String(Math.round(max/a*100)));
  handle.setAttribute('aria-valuenow',String(Math.round(height/a*100)));
  handle.setAttribute('aria-valuetext',height+' pixels');
 }
 function setHeight(px){
  const [min,max]=limits(),key=mode();
  preference[key]=clamp(clamp(px,min,max)/Math.max(1,available()),...bounds[key]);
  apply();
 }
 let drag=null;
 handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,start:e.clientY,height:mq.matches?viewer.clientHeight:shell.offsetHeight};
  handle.setPointerCapture(e.pointerId);handle.classList.add('dragging');e.preventDefault();
 });
 handle.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)setHeight(drag.height+e.clientY-drag.start);});
 const end=e=>{if(drag?.id!==e.pointerId)return;drag=null;handle.classList.remove('dragging');save();};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,end);
 handle.addEventListener('dblclick',()=>{preference[mode()]=standard[mode()];apply();save();});
 handle.addEventListener('keydown',e=>{
  const h=mq.matches?viewer.clientHeight:shell.offsetHeight,[min,max]=limits();
  if(e.key==='ArrowDown'||e.key==='ArrowRight')setHeight(h+24);
  else if(e.key==='ArrowUp'||e.key==='ArrowLeft')setHeight(h-24);
  else if(e.key==='Home')setHeight(min);
  else if(e.key==='End')setHeight(max);
  else return;
  e.preventDefault();save();
 });
 const resize=new ResizeObserver(apply);
 resize.observe(workspace);for(const el of shell.children)if(el!==viewer&&el!==handle)resize.observe(el);
 new ResizeObserver(()=>{if(mq.matches)document.documentElement.style.setProperty('--preview-occupied',shell.offsetHeight+12+'px');}).observe(shell);
 mq.addEventListener('change',apply);window.addEventListener('resize',apply);apply();
}
initPreviewResize();
writeConfig(config);refreshPresets();build();
