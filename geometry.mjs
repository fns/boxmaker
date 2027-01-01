import {PLASTIC,plasticProfiles} from './plastic.mjs';
import Module from './node_modules/manifold-3d/manifold.js';
import {defaults,parameters,printMesh,HEATSET,RECESSED} from './model-config.mjs?v=2.24';
export {defaults,parameters,printMesh};
const mod=await Module(); mod.setup();
const {Manifold:M,CrossSection:C}=mod;
const EPS=.02;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function scope(){
 const owned=new Set(), t=s=>{owned.add(s);return s;};
 const tr=(s,v)=>t(s.translate(v)), rot=(s,v)=>t(s.rotate(v)), un=(...s)=>t(M.union(s.flat())),sub=(a,...s)=>t(M.difference([a,...s.flat()])), inter=(a,b)=>t(M.intersection(a,b));
 const cube=(size,center)=>tr(t(M.cube(size,true)),center);
 const poly=(points)=>{let area=points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a[0]*b[1]-a[1]*b[0]},0);return t(new C([area<0?[...points].reverse():points]));};
 const extr=(c,h,z=0)=>tr(t(c.extrude(h)),[0,0,z]);
 const rr=(w,d,r)=>{r=clamp(r,.05,Math.min(w,d)/2-.02);let pts=[];for(let i=0;i<4;i++){let a=i*Math.PI/2, cx=Math.cos(a+Math.PI/4)*(w/2-r)*Math.SQRT2,cy=Math.sin(a+Math.PI/4)*(d/2-r)*Math.SQRT2;for(let j=0;j<=8;j++){let th=a+j*Math.PI/16;pts.push([cx+r*Math.cos(th),cy+r*Math.sin(th)])}}return poly(pts)};
 const slab=(w,d,r,z,h)=>extr(rr(w,d,r),h,z);
 const hull=(...ss)=>t(M.hull(ss.flat()));
 const loft=(levels,cx=0,cy=0)=>{let segments=[];for(let i=0;i<levels.length-1;i++){let [z,w,d,r]=levels[i],[z2,w2,d2,r2]=levels[i+1];segments.push(hull(slab(w,d,r,z,EPS),slab(w2,d2,r2,z2-EPS,EPS)));}return tr(un(segments),[cx,cy,0]);};
 const cylinder=(r,h,center)=>tr(t(M.cylinder(h,r,r,48,true)),center);
 const xcyl=(r,len,x,y,z)=>tr(rot(t(M.cylinder(len,r,r,48,true)),[0,90,0]),[x,y,z]);
 // A YZ profile extruded along X. Rotate cyclically: local x→Y, y→Z, z→X.
 const prism=(pts,x,w)=>tr(rot(extr(poly(pts),w,-w/2),[90,0,90]),[x,0,0]);
 const sphere=(r,c)=>tr(t(M.sphere(r,32)),c);
 const orient=(s,ang,axisY,axisZ)=>tr(rot(tr(s,[0,-axisY,-axisZ]),[ang,0,0]),[0,axisY,axisZ]);
 const clear=()=>{for(const x of [...owned].reverse())x.delete();};
 return {t,tr,rot,un,sub,inter,cube,poly,extr,rr,slab,hull,loft,cylinder,xcyl,prism,sphere,orient,clear};
}
// BEGIN FACE LABELS
const faceLabels=(()=>{
// Shallow identification recesses and a support-friendly card holder.
// All geometry is created inside the caller's Manifold lifetime scope.
const DEPTH=.2, BEVEL=.5, STICKER_CLEAR=.4, EPS=.02;
const EDGE=1.0, SLOT_CLEAR=.5, SLOT_RAIL=2.1, PAD_OFFSET=1.65, PAD_SKIRT=2.5, PAD_SIDE_SKIRT=1.0;
const range=(lo,hi)=>hi>lo?[lo,hi]:null;
function subtractIntervals(intervals, cuts){
 let out=intervals;
 for(const [a,b] of cuts){
  out=out.flatMap(([l,h])=>b<=l||a>=h?[[l,h]]:[[l,Math.min(a,h)],[Math.max(b,l),h]].filter(([i,j])=>j-i>.001));
 }
 return out;
}
const floor10=n=>Math.floor((n+1e-8)*10)/10;
const stableRect=(a,b)=>a.u0<b.u1+.5&&a.u1>b.u0-.5&&a.z0<b.z1+.5&&a.z1>b.z0-.5;

function faceLabels({p,s,base,lid,roof,lidZ,front,rear}){
 const {W,D,H,L,wall:w,floor:f,corner:r,gap,footRamp,hxs,lxs}=p;
 const {tr,rot,un,sub,inter,cube,loft,poly,extr,hull,prism}=s;
 const labels=[],warnings=[];
 if(![p.labelFront,p.labelRear,p.labelLeft,p.labelRight,p.labelTop,p.labelSlot].some(Boolean))return {base,lid,labels,warnings};
 const wantedW=Number(p.labelWidth??40),wantedH=Number(p.labelHeight??12),cardThickness=Number(p.labelSlotThickness??.5);
 if(p.labelSlot&&(!Number.isFinite(cardThickness)||cardThickness<.2||cardThickness>1.2))throw Error('Card thickness must be 0.2–1.2 mm.');
 const SLOT_GAP=cardThickness+.35,SLOT_PROJECTION=SLOT_GAP+1.35, SLOT_RAMP=Math.ceil(((SLOT_PROJECTION+.2)*Math.tan(50*Math.PI/180)+.45)*10)/10;
 if(!Number.isFinite(wantedW)||!Number.isFinite(wantedH)||wantedW<8||wantedH<5)throw Error('Label dimensions must be at least 8 × 5 mm.');
 if(p.labelTop&&(p.topGrid||p.topText))throw Error('Top adhesive label requires a free lid surface. Disable top Gridfinity and the press-in text label.');
 const receiver=p.fastener!=='nyloc';
 const axes={
  front:{len:W,side:1,center:(u,z)=>[u,front,z],rot:[-90,0,0],joint:lxs},
  rear:{len:W,side:-1,center:(u,z)=>[u,rear,z],rot:[90,0,0],joint:hxs},
  left:{len:D,side:-1,center:(u,z)=>[-W/2,u,z],rot:[90,0,-90],joint:[]},
  right:{len:D,side:1,center:(u,z)=>[W/2,u,z],rot:[90,0,90],joint:[]},
  top:{len:W,center:(u,v)=>[u,v,roof],rot:[0,0,0],joint:[]}
 };
 function map(solid,face,u,z){let a=axes[face];return tr(rot(solid,a.rot),a.center(u,z));}
 function solidOf(part){return part==='base'?base:lid;}
 function setSolid(part,solid){if(part==='base')base=solid;else lid=solid;}
 function box(face,u,z,W,D,th,n){return map(cube([W,D,th],[0,0,n]),face,u,z);}
 // At the exterior corner a bumper occupies a chord wider than the circular
 // shell tangent; include that chord at the deepest possible pocket plane.
 const margin=r+EDGE+(p.bumper?Math.sqrt(Math.max(0,(r+1.6)**2-(r-DEPTH-.1)**2))+.4:0);
 function intervals(face,excludeHardware,raised=false){
  const a=axes[face], across=face==='front'||face==='rear';
  const bounds=range(-a.len/2+margin,a.len/2-margin);if(!bounds)return [];
  const cuts=[];
  if(p.ribs&&!raised){
   const ribCenters=across?[-W*.31,-W*.15,W*.15,W*.31]:[-D*.28,D*.28];
   for(const u of ribCenters){
    if(across&&a.joint.some(x=>Math.abs(x-u)<(receiver?20:face==='front'?13:15)))continue;
    cuts.push([u-2.25,u+2.25]); // 3.2 mm rib + .65 mm clearance each side
   }
  }
  if(excludeHardware)for(const u of a.joint)cuts.push([u-(receiver?21:17),u+(receiver?21:17)]);
  return subtractIntervals([bounds],cuts);
 }
 function bands(face,slot=false,raised=false){
  const a=axes[face], all=[];
  const bottom=Math.max(footRamp+.8,p.chamfer+EDGE),top=H-p.chamfer-EDGE;
  const add=(part,z0,z1,excludeHardware)=>{
   if(z1<=z0)return;
   for(const [u0,u1] of intervals(face,excludeHardware,raised))all.push({part,u0,u1,z0,z1});
  };
  // Full-height bands away from all mechanical features.
  add('base',bottom,top,true);
  // A low front/rear adhesive area can sit beneath the hardware itself.
  // Leave the entire moving rocker envelope and the hinge root untouched.
  if(!slot&&a.joint.length)add('base',bottom,Math.min(top,H-(face==='front'?30:22)),false);
  if(!slot)add('lid',lidZ+p.chamfer+EDGE,roof-p.chamfer-EDGE,true);
  return all;
 }
 function reservedSplit(b,reservations){
  let out=[b];
  for(const q of reservations)out=out.flatMap(a=>{
   if(a.part!==q.part||!stableRect(a,q))return [a];
   return [
    {...a,u1:Math.min(a.u1,q.u0-.6)},{...a,u0:Math.max(a.u0,q.u1+.6)},
    {...a,z1:Math.min(a.z1,q.z0-.6)},{...a,z0:Math.max(a.z0,q.z1+.6)}
   ].filter(t=>t.u1-t.u0>0&&t.z1-t.z0>0);
  });
  return out;
 }
 function candidates(face,kind,reservations=[],raised=false){
  const slot=kind==='slot';
  const skirt=raised?PAD_SKIRT:0,sideSkirt=raised?PAD_SIDE_SKIRT:0,offset=raised?PAD_OFFSET:0;
  const exW=slot?SLOT_CLEAR+2*SLOT_RAIL+2*sideSkirt:STICKER_CLEAR+2*BEVEL;
  const exH=slot?SLOT_RAMP+2*skirt:STICKER_CLEAR+2*BEVEL;
  const minW=slot?10:8,minH=slot?8:5;
  let all=[];
  for(const b of bands(face,slot,raised).flatMap(b=>reservedSplit(b,reservations))){
   const width=floor10(Math.min(wantedW,b.u1-b.u0-exW)),height=floor10(Math.min(wantedH,b.z1-b.z0-exH));
   if(width<minW||height<minH)continue;
   const outW=width+exW,outH=height+exH;
   // Prefer central placement in a band; offer edge-biased variants if
   // exact solid probes find an unexpected local feature.
   const us=[(b.u0+b.u1)/2,b.u0+outW/2,b.u1-outW/2];
   const zs=[(b.z0+b.z1)/2,b.z0+outH/2,b.z1-outH/2];
   for(const u of [...new Set(us)])for(const z of [...new Set(zs)]){
    // Full-fit first, area second, base before lid when the result ties.
    const score=(width>=wantedW-.001&&height>=wantedH-.001?1e6:0)+width*height+(b.part==='base'?.1:0)-Math.abs(u)*.0001;
    all.push({kind,face,part:b.part,width,height,outW,outH,u,z,raised,offset,skirt,sideSkirt,u0:u-outW/2,u1:u+outW/2,z0:z-outH/2,z1:z+outH/2,score});
   }
  }
  return all.sort((a,b)=>b.score-a.score);
 }
 function flat(q){
  const solid=solidOf(q.part),iw=q.outW-.04,ih=q.outH-.04,offset=q.offset||0,skirt=q.skirt||0;
  // Check backed material over the complete rectangle. Also check that no
  // rib, bumper or hardware protrudes into the label's usable perimeter.
  const inside=box(q.face,q.u,q.z,iw,ih,DEPTH+.10,-(DEPTH+.10)/2-.005);
  const out=box(q.face,q.u,q.z,q.outW+.04,q.outH+.04,SLOT_PROJECTION+.06,offset+(SLOT_PROJECTION+.06)/2+.005);
  if(inter(solid,inside).volume()<inside.volume()-.02||inter(solid,out).volume()>.015)return false;
  if(q.kind==='slot'){
   // An open-top holder must admit the card from above even when the lid is closed.
   const pathTop=roof+q.height+1, pathBottom=q.z0+skirt+SLOT_RAMP+.03,pathH=pathTop-pathBottom;
   const path=box('front',q.u,(pathTop+pathBottom)/2,q.width+SLOT_CLEAR-.03,pathH,SLOT_GAP-.1,offset+(SLOT_GAP-.1)/2+.04);
   if(inter(base,path).volume()>.015||inter(lid,path).volume()>.015)return false;
  }
  return true;
 }
 function describe(q,extra){
  const result={face:q.face,kind:q.kind,part:q.part,width:q.width,height:q.height,usableWidth:q.width,usableHeight:q.height,center:axes[q.face].center(q.u,q.z),...extra};
  labels.push(result);
  if(q.width<16||q.height<8)warnings.push(`${q.face} label is smaller than the recommended useful 16 × 8 mm area.`);
  if(q.width<wantedW-.01||q.height<wantedH-.01)warnings.push(`${q.face} ${q.kind==='slot'?'card holder':'adhesive label'}: ${q.width.toFixed(1)} × ${q.height.toFixed(1)} mm fits (requested ${wantedW} × ${wantedH}); disable ribs or enlarge the box for more room.`);
 }
 function adhesive(face,reservations=[]){
  let q;
  if(face==='top'){
   const safeX=W-2*(r+p.chamfer+EDGE),safeY=D-2*(r+p.chamfer+EDGE);
   const ow=STICKER_CLEAR+2*BEVEL,width=floor10(Math.min(wantedW,safeX-ow)),height=floor10(Math.min(wantedH,safeY-ow));
   if(width<8||height<5)throw Error('No safe top label area fits an 8 × 5 mm label.');
   q={face,kind:'adhesive',part:'lid',width,height,outW:width+ow,outH:height+ow,u:0,z:0};
   if(!flat(q))throw Error('Top label would overlap a non-flat part of the roof.');
  }else q=candidates(face,'adhesive',reservations).find(flat);
  if(!q)throw Error(`No safe ${face} adhesive label area fits 8 × 5 mm. Enlarge the box, disable ribs, or relocate the label.`);
  // The label dimensions describe a sticker, not the opening. The extra
  // .4 mm flat allowance accommodates rounded corners and placement.
  const fw=q.width+STICKER_CLEAR,fh=q.height+STICKER_CLEAR,ow=fw+2*BEVEL,oh=fh+2*BEVEL;
  const c=map(loft([[-DEPTH,fw,fh,.4],[0,ow,oh,.4+BEVEL],[.05,ow,oh,.4+BEVEL]]),face,q.u,q.z);
  const solid=solidOf(q.part),before=solid.volume(),expected=inter(solid,c).volume();
  const next=sub(solid,c),removed=before-next.volume();
  if(Math.abs(removed-expected)>.03||removed<fw*fh*DEPTH*.9)throw Error(`${face} adhesive recess could not be cut reliably.`);
  setSolid(q.part,next);
  describe(q,{depth:DEPTH,chamfer:BEVEL,floorWidth:fw,floorHeight:fh,openingWidth:ow,openingHeight:oh,remainingWall:(face==='top'?f:w)-DEPTH,removedVolume:removed});
  if(face==='top')warnings.push('Top adhesive recess prints face-down with a 0.2 mm raised pocket floor; inspect its short bridge in the slicer (no support inside the label pocket).');
 }
 function holder(){
  let q=candidates('front','slot').find(flat);
  // A low tapered backing pad can span existing ribs without machining or
  // deleting them. Use it only when the nominal face would give a notably
  // narrower card. The pad is outside all joint/sweep exclusion zones.
  if(p.ribs&&(!q||q.width<wantedW-.01)){
   const wide=candidates('front','slot',[],true).find(flat);
   if(wide&&(!q||wide.width>q.width+4&&wide.height>=q.height-1))q=wide;
  }
  if(!q)throw Error('No safe front card holder fits a 10 × 8 mm card with an unobstructed top insertion path. Enlarge the box or disable ribs.');
  // Card is inserted down between two continuous guide rails; it projects
  // 2 mm above them for gripping. The wall is the full-width backing.
  const half=(q.width+SLOT_CLEAR)/2,lip=1.5;
  const offset=q.offset||0,skirt=q.skirt||0,sideSkirt=q.sideSkirt||0,faceY=front+offset;
  const zB=q.z0+skirt+SLOT_RAMP,zT=zB+q.height-2;
  const pieces=[];
  if(q.raised){
    // Full-height 1.65 mm backing covers but never removes the 1.5 mm
    // projecting ribs. Lower edge flows into the shell on a >50° supporting ramp.
    // The widened lower footprint supports the backing during FDM printing.
    pieces.push(map(loft([[-.35,q.outW,q.outH,1.3],
     [offset,q.outW-2*sideSkirt,q.outH-2*skirt,.5]]),'front',q.u,q.z));
  }
  for(const sign of [-1,1]){
   const prof=[[half+SLOT_RAIL,-.35],[half+SLOT_RAIL,.35],
    [half+SLOT_RAIL-.8,SLOT_PROJECTION],
    [half-lip+.4,SLOT_PROJECTION],[half-lip,SLOT_PROJECTION-.4],[half-lip,SLOT_GAP],
    [half,SLOT_GAP],[half,-.35]].map(([u,n])=>[q.u+sign*u,faceY+n]);
   // Chamfer the exposed rail top by shortening the lip and narrowing the
   // outside footprint. The guide remains open at the insertion end.
   const profC=poly(prof);
   pieces.push(extr(profC,zT-zB-.45,zB-EPS));
   // Hull the side body and the retaining lip separately. A single convex
   // hull around this L-profile would fill part of the card cavity.
   const toXY=points=>points.map(([u,n])=>[q.u+sign*u,faceY+n]);
   const body0=toXY([[half,-.35],[half+SLOT_RAIL,-.35],[half+SLOT_RAIL,.35],
    [half+SLOT_RAIL-.8,SLOT_PROJECTION],[half,SLOT_PROJECTION]]);
   const body1=toXY([[half,-.35],[half+SLOT_RAIL-.4,-.35],[half+SLOT_RAIL-.4,.35],
    [half+SLOT_RAIL-1,SLOT_PROJECTION-.45],[half,SLOT_PROJECTION-.45]]);
   const lip0=toXY([[half-lip,SLOT_GAP],[half+.25,SLOT_GAP],[half+.25,SLOT_PROJECTION],
    [half-lip+.4,SLOT_PROJECTION],[half-lip,SLOT_PROJECTION-.4]]);
   const lip1=toXY([[half-lip+.6,SLOT_GAP],[half+.25,SLOT_GAP],[half+.25,SLOT_PROJECTION-.45],
    [half-lip+.8,SLOT_PROJECTION-.45],[half-lip+.6,SLOT_PROJECTION-.8]]);
   for(const [a,b] of [[body0,body1],[lip0,lip1]])pieces.push(hull(extr(poly(a),EPS,zT-.48),extr(poly(b),EPS,zT-EPS)));
   // Fan each rail into the wall over 3 mm rise, matching the bottom card
   // stop's support-friendly slope; no unsupported transverse roof.
   const root=prof.map(([u,y])=>[u,faceY-.3+(y-faceY)*.08]);
   pieces.push(hull(extr(poly(root),EPS,zB-SLOT_RAMP),extr(profC,EPS,zB-EPS)));
  }
  // Full-width bottom stop. At each build layer the forward overhang is
  // smaller than the vertical rise (minimum face angle about 50 degrees).
  const stop=prism([[faceY-.35,zB-SLOT_RAMP],[faceY-.2,zB-SLOT_RAMP],
   [faceY+SLOT_PROJECTION,zB-.45],[faceY+SLOT_PROJECTION-.45,zB],
   [faceY-.35,zB]],q.u,q.outW-2*sideSkirt-.4);
  pieces.push(stop);
  const holder=un(pieces),before=base.volume(),next=un(base,holder);
  // Probe that a rigid nominal card can slide down into the actual solid.
  // Keep the bottom face a hair above the stop for robust boolean testing.
  const card=cube([q.width,cardThickness,q.height-.02],[q.u,faceY+cardThickness/2+.1,zB+q.height/2+.01]);
  const path=cube([q.width,cardThickness,roof+q.height-zB],[q.u,faceY+cardThickness/2+.1,(roof+q.height+zB)/2]);
  const cardOverlap=inter(next,card).volume(),pathOverlap=inter(next,path).volume()+inter(lid,path).volume();
  if(cardOverlap>.02||pathOverlap>.02||next.volume()-before<10)throw Error('Front slot failed the actual card clearance/connection check: '+JSON.stringify({cardOverlap,pathOverlap,added:next.volume()-before,q}));
  base=next;
  describe(q,{cardThickness,depth:SLOT_GAP,slotGap:SLOT_GAP,widthClearance:SLOT_CLEAR,projection:offset+SLOT_PROJECTION,guideProjection:SLOT_PROJECTION,backingOffset:offset,backingMarginX:sideSkirt,backingMarginZ:skirt,raisedBacking:!!q.raised,railLip:lip,railTopReveal:2,
    rampRise:SLOT_RAMP,rampAngle:Math.atan2(SLOT_RAMP-.45,SLOT_PROJECTION+.2)*180/Math.PI,addedVolume:next.volume()-before,
    cardOverlap,pathOverlap,remainingWall:w});
  if(q.raised)warnings.push(`Front holder uses a 1.65 mm tapered backing to span existing ribs without removing them; total projection ${(offset+SLOT_PROJECTION).toFixed(2)} mm beyond nominal wall.`);
  warnings.push(`Front holder: slide in a ${cardThickness.toFixed(2)} mm label from above; ${SLOT_GAP.toFixed(2)} mm nominal guide gap. Confirm real print fit before using thick card.`);
  return q;
 }
 const reserved=[];
 if(p.labelSlot)reserved.push(holder());
 if(p.labelFront)adhesive('front',reserved);
 if(p.labelRear)adhesive('rear');
 if(p.labelLeft)adhesive('left');
 if(p.labelRight)adhesive('right');
 if(p.labelTop)adhesive('top');
 return {base,lid,labels,warnings};
}

 return faceLabels;
})();
// END FACE LABELS
// BEGIN TOP IDENTIFICATION
// Original compact technical monoline vector alphabet for BoxMaker.
// The strokes are geometric CAD primitives, not outlines from a system font.
// A single deterministic font works locally, in browser WASM and in Node.
const IDENT_GLYPHS={
 'A':[[[0,0],[2,6],[4,0]],[[.85,2.2],[3.15,2.2]]],
 'B':[[[0,0],[0,6],[2.65,6],[3.65,5.4],[3.65,4.35],[2.65,3.2],[0,3.2]],[[2.65,3.2],[4,2.4],[4,1],[2.85,0],[0,0]]],
 'C':[[[4,5.25],[3.1,6],[1.2,6],[0,4.85],[0,1.15],[1.2,0],[3.1,0],[4,.75]]],
 'D':[[[0,0],[0,6],[2.35,6],[3.5,5],[4,3.9],[4,2.1],[3.5,1],[2.35,0],[0,0]]],
 'E':[[[4,6],[0,6],[0,0],[4,0]],[[0,3.1],[3.3,3.1]]],
 'F':[[[4,6],[0,6],[0,0]],[[0,3.1],[3.3,3.1]]],
 'G':[[[4,5.25],[3.1,6],[1.2,6],[0,4.85],[0,1.15],[1.2,0],[3.1,0],[4,.85],[4,2.75],[2.5,2.75]]],
 'H':[[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]],
 'I':[[[.5,6],[3.5,6]],[[2,6],[2,0]],[[.5,0],[3.5,0]]],
 'J':[[[0,.85],[.9,0],[2.85,0],[4,1.15],[4,6]],[[2.25,6],[4,6]]],
 'K':[[[0,0],[0,6]],[[4,6],[0,2.6],[4,0]]],
 'L':[[[0,6],[0,0],[4,0]]],
 'M':[[[0,0],[0,6],[2,3],[4,6],[4,0]]],
 'N':[[[0,0],[0,6],[4,0],[4,6]]],
 'O':[[[1.2,0],[0,1.2],[0,4.8],[1.2,6],[2.8,6],[4,4.8],[4,1.2],[2.8,0],[1.2,0]]],
 'P':[[[0,0],[0,6],[2.8,6],[4,4.85],[4,3.7],[2.8,2.6],[0,2.6]]],
 'Q':[[[1.2,0],[0,1.2],[0,4.8],[1.2,6],[2.8,6],[4,4.8],[4,1.2],[2.8,0],[1.2,0]],[[2.55,1.4],[4.3,-.25]]],
 'R':[[[0,0],[0,6],[2.8,6],[4,4.85],[4,3.7],[2.8,2.7],[0,2.7]],[[2.25,2.7],[4,0]]],
 'S':[[[4,5.25],[3.1,6],[1.0,6],[0,5],[0,4],[1.0,3.25],[3,2.75],[4,2],[4,1],[3,0],[.9,0],[0,.8]]],
 'T':[[[0,6],[4,6]],[[2,6],[2,0]]],
 'U':[[[0,6],[0,1.3],[1.15,0],[2.85,0],[4,1.3],[4,6]]],
 'V':[[[0,6],[2,0],[4,6]]],
 'W':[[[0,6],[.6,0],[2,3],[3.4,0],[4,6]]],
 'X':[[[0,6],[4,0]],[[4,6],[0,0]]],
 'Y':[[[0,6],[2,3.2],[4,6]],[[2,3.2],[2,0]]],
 'Z':[[[0,6],[4,6],[0,0],[4,0]]],
 '0':[[[1.2,0],[0,1.2],[0,4.8],[1.2,6],[2.8,6],[4,4.8],[4,1.2],[2.8,0],[1.2,0]]],
 '1':[[[.6,4.8],[2,6],[2,0]],[[.55,0],[3.45,0]]],
 '2':[[[0,4.9],[1.1,6],[2.9,6],[4,4.9],[4,3.85],[0,0],[4,0]]],
 '3':[[[0,5.3],[.9,6],[3,6],[4,5],[4,4],[2.85,3.05],[1.6,3.05]],[[2.85,3.05],[4,2.1],[4,1],[3,0],[.9,0],[0,.7]]],
 '4':[[[3.2,0],[3.2,6],[0,1.9],[4,1.9]]],
 '5':[[[4,6],[0,6],[0,3.4],[2.9,3.4],[4,2.35],[4,1.1],[2.9,0],[.9,0],[0,.7]]],
 '6':[[[3.8,5.4],[3,6],[1.2,6],[0,4.7],[0,1.2],[1.2,0],[2.85,0],[4,1.15],[4,2.3],[2.85,3.3],[1.1,3.3],[0,2.3]]],
 '7':[[[0,6],[4,6],[1,0]]],
 '8':[[[1.2,3.05],[0,4.1],[0,4.95],[1.15,6],[2.85,6],[4,4.95],[4,4.1],[2.8,3.05],[1.2,3.05],[0,2],[0,1.1],[1.15,0],[2.85,0],[4,1.1],[4,2],[2.8,3.05]]],
 '9':[[[.2,.6],[1,0],[2.8,0],[4,1.3],[4,4.8],[2.8,6],[1.15,6],[0,4.85],[0,3.7],[1.15,2.7],[2.9,2.7],[4,3.7]]],
 '-':[[[.8,3],[3.2,3]]], '_':[[[0,0],[4,0]]], '+':[[[.55,3],[3.45,3]],[[2,1.55],[2,4.45]]],
 '=':[[[.55,2],[3.45,2]],[[.55,4],[3.45,4]]], '/':[[[0,0],[4,6]]], '\\':[[[0,6],[4,0]]],
 '.':[[[2,0],[2,0]]], ',':[[[2,.18],[1.55,-.75]]], ':':[[[2,1],[2,1]],[[2,4.65],[2,4.65]]],
 ';':[[[2,4.65],[2,4.65]],[[2,1],[1.55,.07]]],
 '!':[[[2,6],[2,1.6]],[[2,0],[2,0]]],
 '?':[[[0,5],[1,6],[3,6],[4,5],[4,4.25],[2,2.6],[2,1.7]],[[2,0],[2,0]]],
 '(':[[[3.2,6],[2,4.45],[1.65,3],[2,1.55],[3.2,0]]],
 ')':[[[.8,6],[2,4.45],[2.35,3],[2,1.55],[.8,0]]],
 '[':[[[3.1,6],[1.3,6],[1.3,0],[3.1,0]]],
 ']':[[[.9,6],[2.7,6],[2.7,0],[.9,0]]],
 '&':[[[4,0],[.35,4.1],[.35,5.05],[1.35,6],[2.45,6],[3.35,5.15],[3.35,4.3],[.4,1.95],[.4,.95],[1.4,0],[2.5,0],[4,1.4],[4,3.1]]],
 '%':[[[0,0],[4,6]],[[.3,4.5],[.3,5.6],[1.3,5.6],[1.3,4.5],[.3,4.5]],[[2.7,.4],[2.7,1.5],[3.7,1.5],[3.7,.4],[2.7,.4]]],
 '#':[[[1.4,0],[2.2,6]],[[3.1,0],[3.9,6]],[[0,2],[4.2,2]],[[.3,4],[4.5,4]]],
 '@':[[[4,0],[.9,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,2],[3.1,2],[3.1,4.4],[1.65,4.4],[1.65,2],[3.1,2]]],
 '°':[[[1.15,4.4],[1.15,6],[2.85,6],[2.85,4.4],[1.15,4.4]]],
 '×':[[[.6,1.6],[3.4,4.4]],[[.6,4.4],[3.4,1.6]]],
 "'":[[[2,6],[1.65,5.25]]],
 '"':[[[1.2,6],[.85,5.25]],[[3.1,6],[2.75,5.25]]]
};
const IDENT_MARKS={
 '\u0301':[[[1.65,7.0],[2.85,8.35]]], // acute on ÁÉÍÓÚ
 '\u0308':[[[1.0,7.3],[1.0,7.3]],[[3.0,7.3],[3.0,7.3]]], // ÖÜ
 '\u030b':[[[.65,7],[1.5,8.35]],[[2.6,7],[3.45,8.35]]], // ŐŰ
 '\u0300':[[[2.35,7],[1.15,8.35]]],
 '\u0302':[[[.9,7],[2,8.2],[3.1,7]]],
 '\u030c':[[[.9,8.2],[2,7],[3.1,8.2]]],
 '\u0303':[[[.5,7.3],[1.35,8],[2.65,7.3],[3.5,8]]]
};
function identificationStrokes(value){
 const normalized=String(value??'BOX 01').trim().normalize('NFC').replace(/\s+/gu,' ').toLocaleUpperCase('hu-HU');
 if(!normalized||Array.from(normalized).length>32)throw Error('Top ID: enter 1–32 printable characters.');
 let strokePaths=[],cursor=0;
 for(const ch of Array.from(normalized)){
  if(ch===' '){cursor+=3.5;continue;}
  const [base,...marks]=Array.from(ch.normalize('NFD'));
  if(!IDENT_GLYPHS[base]||marks.some(m=>!IDENT_MARKS[m]))throw Error('Top ID: unsupported character "'+ch+'". Use Latin letters, Hungarian accents, digits or common punctuation.');
  let paths=[...IDENT_GLYPHS[base],...marks.flatMap(m=>IDENT_MARKS[m])];
  // Punctuation and narrow glyphs use their own actual bounds, not wasted monospaced width.
  const xx=paths.flat(1).map(a=>a[0]),xmin=Math.min(...xx),xmax=Math.max(...xx);
  if(marks.length){ // preserve accent alignment with its letter
   let extension=Math.max(xmax-xmin,1.2);
   strokePaths.push(...paths.map(a=>a.map(([x,y])=>[cursor+x-xmin,y])));
   cursor+=extension+1.9;
  }else{
   let extension=Math.max(xmax-xmin,1.0);
   strokePaths.push(...paths.map(a=>a.map(([x,y])=>[cursor+x-xmin,y])));
   cursor+=extension+1.9;
  }
 }
 const all=strokePaths.flat(1),xmin=Math.min(...all.map(a=>a[0])),xmax=Math.max(...all.map(a=>a[0])),ymin=Math.min(...all.map(a=>a[1])),ymax=Math.max(...all.map(a=>a[1]));
 return {text:normalized,paths:strokePaths,box:[xmin,ymin,xmax,ymax]};
}
// Capsule-shaped segment, deterministic polygon. All neighboring segments share
// round overlapping endpoints so chamfered grooves are clean on connected text.
function identificationCapsule(a,b,r,n=6){
 const dx=b[0]-a[0],dy=b[1]-a[1],theta=Math.atan2(dy,dx);
 if(Math.hypot(dx,dy)<1e-8)return Array.from({length:12},(_,i)=>[a[0]+r*Math.cos(i*Math.PI/6),a[1]+r*Math.sin(i*Math.PI/6)]);
 return [...Array.from({length:n+1},(_,i)=>{const t=theta-Math.PI/2+i*Math.PI/n;return [b[0]+r*Math.cos(t),b[1]+r*Math.sin(t)]}),...Array.from({length:n+1},(_,i)=>{const t=theta+Math.PI/2+i*Math.PI/n;return[a[0]+r*Math.cos(t),a[1]+r*Math.sin(t)]})];
}
function identificationTextCutter(s,run,width,height,surfaceZ,depth=.4,margin=1.4,bevel=0){
 const [x0,y0,x1,y1]=run.box,pen=.88,scale=Math.min((width-2*margin-2*bevel)/(x1-x0+pen),(height-2*margin-2*bevel)/(y1-y0+pen),bevel?4.5:2.2);
 if(!Number.isFinite(scale)||scale<(bevel?.88:.64))throw Error('Top ID text is too small to print with a 0.4 mm nozzle. Use shorter text or a wider/taller label.');
 let cuts=[],r=scale*pen/2;
 // From the front (+Y), looking at the closed lid, left-to-right is -X and
 // the tops of the letters are toward -Y, i.e. rotate glyphs 180° in XY.
 const toXY=([x,y])=>[-(x-(x0+x1)/2)*scale,-(y-(y0+y1)/2)*scale];
 for(const path of run.paths)for(let i=1;i<path.length;i++){
  const a=toXY(path[i-1]),b=toXY(path[i]);
  if(bevel){
   // The direct recess has a 45-degree entry down to the regular stroke
   // width, avoiding a fragile sharp corner. Bridge only a narrow glyph stroke.
   const lip=surfaceZ-bevel;
   const lower=s.extr(s.poly(identificationCapsule(a,b,r)),depth-bevel+.015,surfaceZ-depth);
   const upper=s.hull(s.extr(s.poly(identificationCapsule(a,b,r)),.02,lip-.015),s.extr(s.poly(identificationCapsule(a,b,r+bevel+.015)),.02,surfaceZ+.015));
   cuts.push(s.un(lower,upper));
  }else cuts.push(s.extr(s.poly(identificationCapsule(a,b,r)),depth+.03,surfaceZ-depth));
 }
 return {solid:s.un(cuts),scale,stroke:2*r,mouthStroke:2*(r+bevel),width:(x1-x0+pen)*scale+2*bevel,height:(y1-y0+pen)*scale+2*bevel};
}

// A center-mounted press-in identification plaque. Only the closed lid's central
// roof is machined. The recess is blind and the flat plate prints face upward.
function topIdentification({p,s,lid,roof,lidZ}){
 const warnings=[],labels=[];
 if(!p.topText)return {lid,plate:null,labels,warnings};
 if(p.topGrid||p.labelTop)throw Error('Top ID requires top stacking sockets and the top adhesive-label recess to be off.');
 const mode=p.labelTextMode==='deboss'?'deboss':'press-in';
 const edge=p.corner+p.chamfer+1.5,flatW=p.W-2*edge,flatH=p.D-2*edge;
 const requestedW=Number(p.labelWidth??40),requestedH=Number(p.labelHeight??12);
 // Limit short bridge span for the upside-down printed lid. Ordinary 12 mm
 // plate height is preferred; a physical bridge/fit coupon is still advisable.
 const width=Math.min(requestedW,flatW-.9),height=Math.min(requestedH,flatH-.9,mode==='press-in'?14:Infinity);
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<10||height<6)throw Error('Top ID: insufficient clear roof area for a printable nameplate (minimum 10 × 6 mm).');
 if(width<requestedW-.005||height<requestedH-.005)warnings.push('Top ID '+(mode==='press-in'?'plate':'text area')+' fitted to '+width.toFixed(1)+' × '+height.toFixed(1)+' mm to preserve roof clearance.');
 const run=identificationStrokes(p.labelText);
 if(mode==='deboss'){
  const depth=.4,chamfer=.22,text=identificationTextCutter(s,run,width,height,roof,depth,.9,chamfer);
  const machined=s.sub(lid,text.solid);
  labels.push({face:'top',kind:'deboss',mode,text:run.text,usableWidth:width,usableHeight:height,width,height,depth,roofResidual:p.floor-depth,chamfer,stroke:text.stroke,mouthStroke:text.mouthStroke,textWidth:text.width,textHeight:text.height,bodyOverlap:0,fitOverlap:0});
  return {lid:machined,plate:null,labels,warnings};
 }
 const depth=1,clearance=Number(p.labelFit??.12),chamfer=.4,bottom=roof-.98,top=roof+.22,rad=Math.min(1.7,height/4,width/4);
 if(!Number.isFinite(clearance)||clearance<.05||clearance>.35)throw Error('Top ID: fit clearance must be 0.05–0.35 mm per side.');
 if(p.floor-depth<2-1e-8)throw Error('Top ID: at least 2 mm residual roof required.');
 // A 45-degree lip around the opening and a flat blind pocket. Starting
 // from the print bed (roof outside face down), only the bounded short span
 // is bridged; the upper chamfer stays supported in this orientation.
 const pocket=s.loft([[roof-depth,width+2*clearance,height+2*clearance,rad+clearance],
 [roof-chamfer,width+2*clearance,height+2*clearance,rad+clearance],
 [roof+.025,width+2*(clearance+chamfer+.025),height+2*(clearance+chamfer+.025),rad+clearance+chamfer+.025]]);
 const machined=s.sub(lid,pocket);
 const body=s.loft([[bottom,width-.8,height-.8,rad-.4],[bottom+.4,width,height,rad],
 [top-.4,width,height,rad],[top,width-.8,height-.8,rad-.4]]);
 const nibs=[];
 // Four localized, tapered fit nibs at the long edges; nominal 0.06 mm
 // interference per contact. They are small enough to calibrate/sand locally
 // without making the whole plate an interference fit. No claim of physical
 // fit: actual extrusion and material determine retention.
 for(const x of [-width*.22,width*.22])for(const side of [-1,1]){
  const cy=side*(height/2-.25);
  nibs.push(s.loft([[bottom+.25,2.0,.30,.15],[bottom+.55,2.4,.86,.43],
   [top-.4,2.0,.30,.15]],x,cy));
 }
 const bodyOverlap=s.inter(machined,body).volume();
 const blank=s.un(body,nibs);
 const fitOverlap=s.inter(machined,blank).volume();
 if(bodyOverlap>.01||fitOverlap>1.2)throw Error('Top ID: unexpected CAD fit interference; adjust label size.');
 const text=identificationTextCutter(s,run,width,height,top,.4,1.4);
 const plate=s.sub(blank,text.solid);
 const overlap=s.inter(machined,plate).volume();
 const componentCount=solid=>{const parts=solid.decompose();let n=parts.length;parts.forEach(x=>x.delete());return n};
 if(plate.status()!=='NoError'||plate.isEmpty()||componentCount(plate)!==1||componentCount(machined)!==1)throw Error('Top ID: printable solid check failed.');
 const shortBridge=height+2*clearance;
 labels.push({face:'top',kind:'press-in',mode,text:run.text,width,height,usableWidth:width-.8,usableHeight:height-.8,depth,roofResidual:p.floor-depth,plateThickness:top-bottom,protrusion:top-roof,chamfer,clearance,nominalNibInterference:Math.max(0,.18-clearance),bodyOverlap,fitOverlap:overlap,shortBridge,stroke:text.stroke,textWidth:text.width,textHeight:text.height,x:0,y:0,z:roof});
 warnings.push('Top ID: '+shortBridge.toFixed(1)+' mm short-span roof bridge; physically verify print fit/retention. Small fit nibs may be sanded; never force the plaque.');
 if(clearance>=.18)warnings.push('Top ID clearance gives no nominal nib interference; use a tighter test coupon if a press fit is required.');
 const coupon=s.inter(machined,s.cube([width+5,height+5,p.floor+.04],[0,0,roof-p.floor/2]));
 return {lid:machined,plate,coupon,labels,warnings};
}

// END TOP IDENTIFICATION
export function generate(input={},verify=false){
 const p=parameters(input),s=scope(),{t,tr,rot,un,sub,inter,cube,slab,hull,loft,cylinder,xcyl,prism,sphere,orient,clear,poly,extr}=s;
 const {W,D,H,L,wall:w,floor:f,corner:r,gap,fit,nx,ny}=p, rear=-D/2,front=D/2, hingeY=rear-7.5,hingeZ=H+gap/2,lidZ=H+gap,roof=lidZ+L;
 const pull=p.latchStyle==='pull',snap=p.latchStyle==='snap';
 const seal=p.sealEnabled,cord=p.sealDiameter,grooveWidth=cord*1.25,grooveDepth=.8*cord-gap,innerLand=1.4;
 if(seal&&(!Number.isFinite(cord)||cord<1.5||cord>2.5||grooveDepth<.55||w-p.chamfer-innerLand-grooveWidth<.8))throw Error('Seal cord needs an adequate rim: select thicker wall or smaller cord.');
 const lockFront=front-(p.lowProfile?.6:0);
 const pivotY=lockFront+(snap?4.5:6.2),pivotZ=pull||snap?lidZ+6.6:H-12,strikeY=lockFront+(snap?5.3:8.4-(p.lowProfile?1.0:0)),strikeZ=pull||snap?H-6.4:lidZ+6.4, armW=12, sideGap=fit, earW=5.8, boreR=1.5+p.pinClearance/2;
 const insert=p.fastener==='insert',recessed=p.fastener==='recessed',receiverMode=insert||recessed;
 const hexPoints=(y,z,af,theta=0)=>Array.from({length:6},(_,i)=>[y+af/Math.sqrt(3)*Math.cos(i*Math.PI/3+theta),z+af/Math.sqrt(3)*Math.sin(i*Math.PI/3+theta)]);
 const releaseAngle=snap?30:pull?21:17, springZ=pivotZ+(pull?6.5:-9.5),plastic=!snap&&p.springType==='plastic',pen=!snap&&p.springType==='pen',springA=[lockFront+(plastic?.10:.20),springZ],springB=[lockFront+(plastic?9.20:8.60),springZ],springOD=pen?p.penSpringOD:4.5,springWire=pen?p.penSpringWire:.5,springID=springOD-2*springWire,springFree=plastic?PLASTIC.free:10,springSolid=plastic?PLASTIC.minWorking:pen?null:3.75,springRate=plastic||pen?null:1.511;
 const plasticSolid=(x,a,b,len=springFree)=>{
  const prof=plasticProfiles(len), pieces=prof.beams.map(q=>extr(poly(q),PLASTIC.depth,-PLASTIC.depth/2));
  // Chamfer the seating edges in Z/Y so the pads can articulate against the tilted sockets.
  const pad=[[0,-.95],[.65,-1.6],[1.35,-1.6],[1.35,1.6],[.65,1.6],[0,.95]];
  pieces.push(prism(pad,0,PLASTIC.capX),prism(pad.map(([y,z])=>[len-y,z]).reverse(),0,PLASTIC.capX));
  let spring=un(pieces);const ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  return tr(rot(spring,[ang,0,0]),[x,a[0],a[1]]);
 };
 const yCylinder=(rad,len,x,y,z)=>tr(rot(t(M.cylinder(len,rad,rad,48,true)),[90,0,0]),[x,y,z]);
 const yCone=(rad0,rad1,len,x,y,z)=>tr(rot(t(M.cylinder(len,rad0,rad1,48)),[-90,0,0]),[x,y,z]);
 // Short integral tapered guide occupies the otherwise empty spring ID; seats the unground cut end.
 const penGuide=x=>yCone((springID-.8)/2,(springID-1.3)/2,1.4+EPS,x,springA[0]-EPS,springZ);
 const transformYZ=(a,theta)=>{const d=theta*Math.PI/180,cy=a[0]-pivotY,cz=a[1]-pivotZ;return [pivotY+cy*Math.cos(d)-cz*Math.sin(d),pivotZ+cy*Math.sin(d)+cz*Math.cos(d)];};
 const grids=()=>Array.from({length:nx*ny},(_,i)=>[(i%nx-(nx-1)/2)*42,(Math.floor(i/nx)-(ny-1)/2)*42]);
 const gridPts=grids(),gdepth=4.65;
 const outer=(z,h)=>loft([[z,W-2*p.chamfer,D-2*p.chamfer,r-p.chamfer],[z+p.chamfer,W,D,r],[z+h-p.chamfer,W,D,r],[z+h,W-2*p.chamfer,D-2*p.chamfer,r-p.chamfer]]);
 const inward=(z,h)=>slab(W-2*w,D-2*w,Math.max(1,r-w),z,h);
 const socket=(x,y,z)=>{let a=35.6+2*p.gridFit,b=37.2+2*p.gridFit,c=41.5+2*p.gridFit;return loft([[z-EPS,a,a,.85+p.gridFit],[z+.8,b,b,1.6+p.gridFit],[z+2.55,b,b,1.6+p.gridFit],[z+gdepth+EPS,c,c,3.75+p.gridFit]],x,y)};
 const foot=(x,y)=>loft([[-4.75,35.6,35.6,.8],[-3.95,37.2,37.2,1.6],[-2.15,37.2,37.2,1.6],[EPS,41.5,41.5,3.75]],x,y);
 const gridBlock=(z,thick,full=false)=>{
 const gx=full?W:42*nx+.8,gy=full?D:42*ny+.8,rad=full?r:Math.min(2.4,r);
 return sub(slab(gx,gy,rad,z-EPS,thick+gdepth+EPS),gridPts.map(([x,y])=>socket(x,y,z+thick)));
 };
 function tearBore(x,y,z,len,up,rr=boreR){
  const pts=[];for(let i=0;i<=32;i++){const a=Math.PI*.25+Math.PI*1.5*i/32;pts.push([y+rr*Math.cos(a),z+up*rr*Math.sin(a)]);}
  // Use a circular pilot plus triangular 45-degree roof; minimum inscribed diameter stays circular.
  return un(xcyl(rr,len,x,y,z),prism([[y-rr/Math.SQRT2,z+up*rr/Math.SQRT2],[y,z+up*rr*Math.SQRT2],[y+rr/Math.SQRT2,z+up*rr/Math.SQRT2]],x,len));
 }
 // Short 45-degree axial lead-in; keep the full bearing diameter through the remaining length.
 function leadIn(x,len,y,z,rr,receiver=false){const c=.55,left=x-len/2,right=x+len/2;
  const a=tr(rot(t(M.cylinder(c+EPS,rr+c,rr,48)),[0,90,0]),[left-EPS,y,z]);
  const b=tr(rot(t(M.cylinder(c+EPS,rr,rr+c,48)),[0,90,0]),[right-c,y,z]);return receiver?[a]:[a,b];}
 const pivotSupport=[];
 function ear(x,len,y,z,edge,up,R,reach,receiver=false,rr=boreR,pivot=false){
  const sign=y<0?-1:1,wallY=edge-sign*.8;
  // Broad 45-degree root below barrel in print coordinates, not a floating tube.
  let profile=[[wallY,z-up*(reach+R)],[y+sign*R*.94,z-up*R*.72],[y+sign*R*.92,z],[wallY,z-up*(gap/2+.12)]];
  if(pivot){
   // Tangent to the lower-outside quadrant instead of letting the barrel
   // protrude below the old shallow wedge. Only lower front pivot ears.
   const angle=50,rad=angle*Math.PI/180,dy=R*Math.sin(rad);
   const touchY=y+dy,touchZ=z-R*Math.cos(rad);
   const rootZ=touchZ-(touchY-wallY)*Math.tan(rad);
   const limited=p.feet&&rootZ<p.footRamp+.1;
   if(!limited){
    profile=[[wallY,rootZ],[touchY,touchZ],[y+R*.94,z],[wallY,z-(gap/2+.12)]];
    if(rootZ<0&&!p.feet){
     const bedY=touchY-touchZ/Math.tan(rad);
     profile=[[edge-1.8,0],[bedY,0],[touchY,touchZ],[y+R*.94,z],[wallY,z-(gap/2+.12)],[edge-1.8,z-(gap/2+.12)]];
    }
   }
   pivotSupport.push({x,len,y,z,R,angle:limited?null:angle,limited,innerY:wallY,innerZ:rootZ,outerY:touchY,outerZ:touchZ});
  }
  let wedge=prism(profile,x,len);
  // Receiver axis is horizontal on the bed: 45-degree roof, tapered entry,
  // and a minimum 1 mm void beyond the flush insert for displaced polymer.
  let barrel=xcyl(R,len,x,y,z),cuts=[tearBore(x,y,z,len+2,up,rr),...leadIn(x,len,y,z,rr,receiver)];
  if(receiver){
   const face=x+len/2,bevel=.4,r=p.insertPilot/2;
   barrel=un(xcyl(R,len-bevel+EPS,x-bevel/2+EPS/2,y,z),tr(rot(t(M.cylinder(bevel,R,R-bevel,48)),[0,90,0]),[face-bevel,y,z]));
   if(insert){cuts.push(tearBore(face-(HEATSET.depth-EPS)/2,y,z,HEATSET.depth+EPS,up,r));
   cuts.push(tr(rot(t(M.cylinder(.45+EPS,r,r+.45,48)),[0,90,0]),[face-.45,y,z]));}
   else {
    const {seatAF:af,depth}=RECESSED;
    cuts.push(prism(hexPoints(y,z,af),face-(depth-EPS)/2,depth+EPS));
    cuts.push(hull(prism(hexPoints(y,z,af),face-.4,EPS),prism(hexPoints(y,z,af+.45),face+EPS,EPS)));
   }
  }
  return sub(un(barrel,wedge),cuts);
 }
 const hardware=[],insertSeats=[];
 function pinHardware(x,y,z,role,moving,left,R){
  const leftFace=-moving/2-fit-left,rightFace=leftFace+HEATSET.span;
  if(!receiverMode){hardware.push({x,y,z,len:30,role});return;}
  const rec=rightFace-moving/2-fit;
  if(recessed){const h={x,y,z,len:30,role,type:'recessed',headAt:leftFace-RECESSED.headGap,insertFace:rightFace,receiverWidth:rec,seatAF:RECESSED.seatAF,seatDepth:RECESSED.depth,nutAF:RECESSED.af,nutHeight:RECESSED.height,headGap:RECESSED.headGap,sideGap:fit,engagement:RECESSED.height,tipBeyond:RECESSED.depth-RECESSED.height-RECESSED.headGap,wallMin:R-.4-(RECESSED.seatAF+.45)/Math.sqrt(3),shoulder:rec-RECESSED.depth};hardware.push(h);insertSeats.push(h);return h;}
  const h={x,y,z,len:30,role,type:'insert',headAt:leftFace-HEATSET.headGap,insertFace:rightFace,receiverWidth:rec,pilot:p.insertPilot,seatDepth:HEATSET.depth,insertOD:HEATSET.od,insertLen:HEATSET.len,headGap:HEATSET.headGap,sideGap:fit,engagement:HEATSET.len-HEATSET.headGap,wallMin:R-.4-p.insertPilot/Math.SQRT2};
  hardware.push(h);insertSeats.push(h);
  return h;
 }
 const bf=p.baseFloor;
 const baseOuter=p.feet?loft([[0,nx*42-.5,ny*42-.5,3.75],[p.footRamp,W,D,r],[H-p.chamfer,W,D,r],[H,W-2*p.chamfer,D-2*p.chamfer,r-p.chamfer]]):outer(0,H);
 let base=sub(baseOuter,inward(bf,H-bf+EPS));
 let lid=sub(outer(lidZ,L),inward(lidZ-EPS,L-f+EPS));
 let bplus=[],lplus=[];
 if(p.insideGrid)bplus.push(gridBlock(bf,0,false));
 if(p.feet)bplus.push(...gridPts.map(([x,y])=>foot(x,y)));
 // Short front locator pads. Sloped top; no interference at rear hinge.
 const divXs=Array.from({length:p.divX},(_,i)=>-p.ix/2+p.ix*(i+1)/(p.divX+1));
 const divYs=Array.from({length:p.divY},(_,i)=>-p.iy/2+p.iy*(i+1)/(p.divY+1));
 const tabH=1.5,tabT=p.heightMode==='z'?.8:1.2;
 const originalLocators=[-(W/2-w-9),W/2-w-9],locatorPads=[];
 // For compartment boxes only, keep each locator out of the corresponding
 // lid divider planes. At the smallest dense spacing, shorten the locator
 // to fit an intact compartment; never notch the divider.
 let locatorSpecs=originalLocators.map(x=>({x,width:10}));
 if(divXs.length){
  const edge=Math.max(2.5,r-w+.5),xs=[-p.ix/2,...divXs,p.ix/2];
  const bands=xs.slice(0,-1).map((lo,i)=>[lo+(i?1.4:edge),xs[i+1]-(i+1===xs.length-1?edge:1.4)]);
  locatorSpecs=originalLocators.map(target=>{
   const valid=bands.map(([lo,hi])=>[target<0?lo:Math.max(lo,0),target<0?Math.min(hi,0):hi]).filter(([lo,hi])=>hi-lo>=3.5);
   const options=valid.map(([lo,hi])=>{const width=Math.min(10,hi-lo),x=clamp(target,lo+width/2,hi-width/2);return {x,width,score:Math.abs(x-target)+2*(10-width)};}).sort((a,b)=>a.score-b.score);
   if(!options.length)throw Error('Insufficient space for divider-safe front locator; reduce divider count or corner radius.');
   return options[0];
  });
 }
 for(const {x,width} of locatorSpecs){
  const y=front-w-(p.heightMode==='z'?.55:p.fit+.65);
  bplus.push(prism([[y-tabT/2,H-1.3],[y+tabT/2,H-1.3],[y+tabT/2,H+tabH-.6],[y+.1,H+tabH],[y-tabT/2,H+tabH-.6]],x,width));
  bplus.push(cube([width,p.heightMode==='z'?1.2:1.9,1.3],[x,front-w+(p.heightMode==='z'?.3:-.2),H-.65]));
  locatorPads.push({x,width});
 }
 // Four hard closure lands at the rim, eliminating nominal downward seam travel.
 // They share the wall centerline and rise to the underside of the closed lid.
 if(p.closureLands)for(const sy of [-1,1])for(const joint of (sy===1?p.lxs:p.hxs))for(const x of [joint-7,joint+7]){
  const height=Math.max(0,gap-p.landClearance);
  bplus.push(cube([7,seal?.9:1.2,height+.8],[x,sy*(seal?D/2-w+.8:D/2-w/2),H+(height-.8)/2]));
 }
 // Shallow, support-friendly ribs terminate below the seam and above first layers.
 if(p.ribs||p.bumper){
  for(const zinfo of [[p.footRamp,H-p.footRamp,bplus],[lidZ,L,lplus]]){
    const [z,h,arr]=zinfo, q=.7, height=h-2.4;
    if(p.ribs){
     for(const side of [-1,1])for(const x of [-W*.31,-W*.15,W*.15,W*.31]){
      // Keep the entire hook sweep and knuckle span clear of cosmetic ribs.
      if((side===1?p.lxs:p.hxs).some(a=>Math.abs(a-x)<(receiverMode?20:(side===1?13:15))))continue;
      arr.push(prism([[side*(D/2-.6),z+1.2],[side*(D/2+1.5),z+3.3],[side*(D/2+1.5),z+h-3.3],[side*(D/2-.6),z+h-1.2]],x,3.2));
     }
     for(const side of [-1,1])for(const y of [-D*.28,D*.28]){
       const rib=prism([[-.6,z+1.2],[1.5,z+3.3],[1.5,z+h-3.3],[-.6,z+h-1.2]],0,3.2);
       arr.push(tr(rot(rib,[0,0,side===1?-90:90]),[side*W/2,y,0]));
     }
    }
    if(p.bumper)for(const sx of [-1,1])for(const sy of [-1,1]){
     const cx=sx*(W/2-r),cy=sy*(D/2-r),R=r+1.6;
     // Rounded corner bumpers are tapered at both ends.
     const a=tr(t(M.cylinder(2.1,r-.2,R,32)),[cx,cy,z+.5]);
     const b=tr(t(M.cylinder(h-5.2,R,R,32)),[cx,cy,z+2.6]);
     const c=tr(t(M.cylinder(2.1,R,r-.2,32)),[cx,cy,z+h-2.6]);
     // Only exterior material: subtract cavity from the bumper stack.
     arr.push(sub(un(a,b,c),inward(z-EPS,h+2*EPS)));
    }
  }
 }
 for(const x of p.hxs){
  const centerLen=10.4, len=7.1, ofs=centerLen/2+fit+len/2,R=recessed?5.8:5.3;
  const h=pinHardware(x,hingeY,hingeZ,'hinge',centerLen,len,R);
  bplus.push(ear(x-ofs,len,hingeY,hingeZ,rear,1,5.1,12.0));
  if(receiverMode)bplus.push(ear(x+centerLen/2+fit+h.receiverWidth/2,h.receiverWidth,hingeY,hingeZ,rear,1,R,12.0,true));
  else bplus.push(ear(x+ofs,len,hingeY,hingeZ,rear,1,5.1,12.0));
  lplus.push(ear(x,centerLen,hingeY,hingeZ,rear,-1,5.1,Math.min(12.0,L-5.2)));
 }
 let hookParts=[],springs=[],springHoles=[],plasticParts=[],boltCuts=[],springSupport=[];
 // A steeper exterior underside adds material only below the established seat.
 // Shallow footed boxes may put the new root below the Gridfinity floor transition.
 // Preserve that transition rather than create an unsupported new foot.
 function supportedSeat(x,width,yi,yo,lo,hi,oldDrop){
  const designRise=(yo-yi)*Math.tan(50*Math.PI/180);
  const limited=p.feet&&lo-designRise<p.footRamp+.1;
  const drop=limited?oldDrop:designRise,root=lo-drop;
  const angle=Math.atan2(drop,yo-yi)*180/Math.PI;
  springSupport.push({x,angle,limited,outerY:yo,outerZ:lo,innerY:yi,innerZ:root});
  if(root<0&&!p.feet){
   // Continue to the bed, tying the first layer into the shell even at minimum height.
   const bedY=yo-lo/Math.tan(angle*Math.PI/180);
   return prism([[lockFront-1.8,0],[bedY,0],[yo,lo],[yo,hi],[yi,hi],[lockFront-1.8,hi]],x,width);
  }
  return prism([[yi,root],[yo,lo],[yo,hi],[yi,hi]],x,width);
 }

 if(pull){
 // Pull-to-release V5. The pivot rides on the lid; the fixed striker
 // is on the body. Z-reflected capture ramp, shorter upper spring lever.
 for(const x of p.lxs){
  const offs=armW/2+sideGap+earW/2,P=pivotY,Z=pivotZ,S=strikeY,T=Z-strikeZ;
  const ip=(pts,w=armW,xc=x)=>prism(pts.map(([y,u])=>[y,Z-u]),xc,w);
  pinHardware(x,pivotY,pivotZ,'pivot',armW,earW,5.6); pinHardware(x,strikeY,strikeZ,'strike',armW,earW,4.7);
  for(const side of [-1,1]){
   lplus.push(ear(x+side*offs,earW,pivotY,pivotZ,lockFront,-1,5.6,2.1,false,boreR));
   bplus.push(ear(x+side*offs,earW,strikeY,strikeZ,lockFront,1,4.7,5,false,1.5+p.strikerClearance/2));
  }
  // Original axial compression spring, above the pivot; the spring always closes.
  const seatR=pen?springOD/2+.35:2.6;
  lplus.push(sub(prism([[lockFront-.7,springZ-3.1],[lockFront+2.35,springZ-3.1],[lockFront+2.35,springZ+2.7],[lockFront-.7,roof-.25]],x,8),xcyl(5.7,armW+2,x,P,Z)));
  const pocket=un(yCylinder(seatR,2.2,x,lockFront+1.3,springZ),yCone(seatR,seatR+.45,.5,x,lockFront+1.9,springZ));
  springHoles.push(pen?sub(pocket,penGuide(x)):pocket);
  // The upper rocker contacts these two broad lid-side stops on deliberate release.
  for(const side of [-1,1])lplus.push(ip([[lockFront-.7,-10.0],[lockFront+2.90,-9.6],[lockFront+2.90,-7.2],[lockFront-.7,-6.3]],3.0,x+side*4.5));
  // Fixed closing stop on the lid behind the lower rocker neck, clear of the bearing.
  const stopLow=4.6,stopHigh=6.3;
  lplus.push(sub(ip([[lockFront-.8,1.0],[P+.49,stopLow],[P+.49,stopHigh],[lockFront-.8,stopHigh]],armW-1.2),xcyl(5.65,armW+2,x,P,Z)));
  const topGap=p.lockPlay,rockerR=1.5+p.rockerClearance/2;
  const outline=ip([[P-3.9,-4.0],[P+4.4,-4.0],[P+6.0,1.5],[S+5.0,T-4.0],[S+5.0,T+7.1],[S+4.4,T+7.7],[S+5.0-1.5*8.0/5.4,T+7.7],[S-3.0,T+3.8],[S-3.0,T-2.5],[P+.7,6.0]]);
  const upper=ip([[P+.3,-9.5],[P+1.0,-10.0],[P+4.8,-10.0],[P+5.7,-9.1],[P+5.7,-3.5],[P+4.5,-2.8],[P+.3,-2.8]]);
  const printSpine=ip([[P+3.9,-10],[P+7.5,-10],[P+7.5,T+7.1],[P+6.7,T+7.7],[P+6.35,T+7.7],[P+6.35,T-4],[P+3.9,1.5]]);
  // Finger pad under the hook: 12 mm grip, angled underside, no extra part.
  const grip=ip([[P+1.6,T+6.3],[P+6.2,T+6.3],[P+7.5,T+7.0],[P+7.5,T+9.4],[P+6.7,T+10.2],[P+2.3,T+10.2],[P+1.6,T+9.2]],12);
  let arm=un(outline,xcyl(5.35,armW,x,P,Z),upper,printSpine,grip);
  const slot=ip([[S-12,T-1.65],[S+.7,T-1.65],[S+2.3,T-1.5],[S+2.3,T+.85],[S+1.7,T+1.5+topGap],[S-12,T+1.5+topGap]],armW+2);
  arm=sub(arm,slot,xcyl(rockerR,armW+2,x,P,Z),leadIn(x,armW,P,Z,rockerR));
  // The reflected capture surface needs the same rotary pin-path relief as the original.
  if(topGap<.14){const moving=xcyl(1.52,armW+2,x,S,strikeZ),path=un(Array.from({length:47},(_,i)=>orient(moving,-i*.5,P,Z)));const limit=cube([armW+4,30,10],[x,S+.3-15,strikeZ-3]);arm=sub(arm,inter(path,limit));}
  // Preserve the stock closing pocket; the striker motion sweep is measured below.
  arm=sub(arm,yCylinder(2.65,8.35,x,lockFront+4.42,springZ),yCone(3.2,2.65,.65,x,lockFront+6.35,springZ));
  // Swept spring clearance in rocker-local coordinates, retaining the seating plane.
  const sweep=un(Array.from({length:29},(_,i)=>{const a=i,b=transformYZ(springB,a),dy=b[0]-springA[0],dz=b[1]-springA[1],len=Math.hypot(dy,dz),theta=Math.atan2(-dy,dz)*180/Math.PI,center=[x,(springA[0]+b[0])/2,(springA[1]+b[1])/2];return orient(tr(rot(t(M.cylinder(len-.18,2.4,2.4,48,true)),[theta,0,0]),center),-a,P,Z);}));
  arm=sub(arm,sweep);
  const rs=rockerR*Math.sin(50*Math.PI/180),ry=-rockerR*Math.cos(50*Math.PI/180);
  arm=sub(arm,ip([[P+ry,-rs],[P+ry-Math.tan(50*Math.PI/180)*rs,0],[P+ry,rs]],armW+2));
  springs.push({type:p.springType,x,a:springA,b:springB,od:springOD,free:springFree,solid:springSolid,rate:springRate,wire:springWire});
  hookParts.push({s:arm,x,pivotY:P,pivotZ:Z,strikeY:S,strikeZ:strikeZ});
 }
 }else if(snap){
 // Lid-mounted compact clip. All profile dimensions are original;
 // u increases downwards from the lid pivot.
 for(const x of p.lxs){
  const offs=armW/2+sideGap+earW/2,P=pivotY,Z=pivotZ,S=strikeY,T=Z-strikeZ;
  const ip=(pts,w=armW,xc=x)=>prism(pts.map(([y,u])=>[y,Z-u]),xc,w);
  pinHardware(x,P,Z,'pivot',armW,earW,4.5);pinHardware(x,S,strikeZ,'strike',armW,earW,4.1);
  for(const side of [-1,1]){
   lplus.push(ear(x+side*offs,earW,P,Z,lockFront,-1,4.5,2.1,false,boreR));
   bplus.push(ear(x+side*offs,earW,S,strikeZ,lockFront,1,4.1,4,false,1.5+p.strikerClearance/2));
  }
  // Positive broad closed stop, behind the inner neck, separate from the flexible clip.
  lplus.push(sub(ip([[lockFront-.8,1.0],[P+.30,4.6],[P+.30,5.3],[lockFront-.8,5.3]],armW-1.2),xcyl(4.05,armW+2,x,P,Z)));
  const flexThickness=1.5,engagement=p.snapEngagement;
  const body=ip([[P-3,-3.3],[P+3.2,-3.3],[S+4.1,1.2],[S+4.3,T+4.5],[S+3.4,T+5.8],[S+.5,T+5.8],[S-3.5,T+3],[S-3.5,T-4.5],[P+1,4.5]]);
  const slot=un(xcyl(1.63,armW+2,x,S,strikeZ),ip([[S-7,T+1.63],[S,T+1.63],[S,T-1.63],[S-1.4,T-1.6],[S-2.7,T-1.6+engagement],[S-4.2,T-1.65],[S-7,T-1.65]],armW+2));
  const relief=ip([[S-7,T-1.6+engagement-flexThickness],[S-2.7,T-1.6+engagement-flexThickness],[S+2.6,T-1.63-flexThickness],[S+3.0,T-2.1-flexThickness],[S+2.6,T-3.6-flexThickness],[S-7,T-3.6-flexThickness]],armW+2);
  const arm=sub(un(body,xcyl(4.0,armW,x,P,Z)),slot,relief,xcyl(1.5+p.rockerClearance/2,armW+2,x,P,Z),leadIn(x,armW,P,Z,1.5+p.rockerClearance/2));
  hookParts.push({s:arm,x,pivotY:P,pivotZ:Z,strikeY:S,strikeZ});
 }
 }else{
 for(const x of p.lxs){
  const offs=armW/2+sideGap+earW/2;
  const hp=pinHardware(x,pivotY,pivotZ,'pivot',armW,earW,p.lowProfile?6.3:7.2),hs=pinHardware(x,strikeY,strikeZ,'strike',armW,earW,recessed?5.8:5.3);
  bplus.push(ear(x-offs,earW,pivotY,pivotZ,lockFront,1,p.lowProfile?6.3:7.2,2.1,false,boreR,true));
  lplus.push(ear(x-offs,earW,strikeY,strikeZ,lockFront,-1,4.7,Math.min(5,L-8),false,1.5+p.strikerClearance/2));
  if(receiverMode){
   bplus.push(ear(x+armW/2+fit+hp.receiverWidth/2,hp.receiverWidth,pivotY,pivotZ,lockFront,1,p.lowProfile?6.3:7.2,2.1,true,boreR,true));
   lplus.push(ear(x+armW/2+fit+hs.receiverWidth/2,hs.receiverWidth,strikeY,strikeZ,lockFront,-1,recessed?5.8:5.3,Math.min(5,L-8),true,1.5+p.strikerClearance/2));
  }else{
   bplus.push(ear(x+offs,earW,pivotY,pivotZ,lockFront,1,p.lowProfile?6.3:7.2,2.1,false,boreR,true));
   lplus.push(ear(x+offs,earW,strikeY,strikeZ,lockFront,-1,4.7,Math.min(5,L-8),false,1.5+p.strikerClearance/2));
  }
  // Self-closing rigid rocker: upper capture jaw + lower thumb button.
  const P=pivotY,Z=pivotZ,S=strikeY,T=strikeZ;
  // Positive hard stop follows the inner spine with 0.15 mm nominal clearance.
  const innerAt=z=>P+.7+(S-3.0-P-.7)*(z-(Z+6))/(T-2.5-(Z+6));
  const stopLow=Z+7.5,stopHigh=Z+9.9;
  bplus.push(sub(prism([[lockFront-.8,Z+1],[innerAt(stopLow)-.15,stopLow],[innerAt(stopHigh)-.15,stopHigh],[lockFront-.8,stopHigh]],x,armW-1.2),xcyl(6.25,armW+2,x,P,Z)));

  // Paired deep spring pockets. The return spring acts below the pivot, never on the striker.
  // A root wedge reinforces the blind socket and a broad pad remains recessed behind the pivot ears.
  if(plastic){
   // Shallow keyed seat and open sides for a plastic spring's lateral bow.
   bplus.push(supportedSeat(x,6.4,lockFront-.5,lockFront+.8,springZ-2.6,springZ+2.6,0));
   springHoles.push(cube([4.3,.75,3.5],[x,lockFront+.475,springZ]));
  }else{
   bplus.push(supportedSeat(x,8,lockFront-.7,lockFront+2.35,springZ-2.7,springZ+3.1,1.8));
   const seatR=pen?springOD/2+.35:2.6;
   const pocket=un(yCylinder(seatR,2.2,x,lockFront+1.3,springZ),yCone(seatR,seatR+.45,.5,x,lockFront+1.9,springZ));
   springHoles.push(pen?sub(pocket,penGuide(x)):pocket);
  }
  // Positive end-of-travel stops beside spring, not spring coil bind.
  for(const side of [-1,1]) bplus.push(prism([[lockFront-.7,Math.max(p.footRamp+.4,Z-16.5)],[lockFront+2.55,Z-13.25],[lockFront+2.55,Z-11.4],[lockFront-.7,Z-11.4]],x+side*4.5,3.0));

  // Asymmetric ramp: approaching striker drives the hook outward; flat roof catches the pin.
  // Trim the unused tip 1.5 mm vertically; keep the original working ramp line and add a 0.6 mm outer corner chamfer.
  const topGap=p.lockPlay;

  let outline=prism([[P-3.9,Z-5.8],[P+4.4,Z-5.8],[P+6.0,Z+1.5],[S+5.0,T-4.0],[S+5.0,T+7.1],[S+4.4,T+7.7],[S+5.0-1.5*8.0/5.4,T+7.7],[S-3.0,T+3.8],[S-3.0,T-2.5],[P+.7,Z+6]],x,armW);
  const lower=prism([[P+.3,Z-13.4],[P+1.2,Z-14.0],[P+4.8,Z-14.0],[P+5.7,Z-13.1],[P+5.7,Z-5.3],[P+4.5,Z-4.5],[P+.3,Z-4.5]],x,armW);
  const button=prism([[P+.3,Z-12.8],[P+1.0,Z-13.9],[P+4.7,Z-13.9],[P+5.5,Z-13.1],[P+5.5,Z-8.3],[P+4.6,Z-7.5],[P+.3,Z-7.5 ]],x,armW);
  let arm=un(outline,xcyl(p.lowProfile?5.25:5.95,armW,x,P,Z),lower,button);
  // Slot has flat retaining face. An easy, non-binding throat is wider below the pin.
  const slot=prism([[S-12,T-1.65],[S+.7,T-1.65],[S+2.3,T-1.5],[S+2.3,T+.85],[S+1.7,T+1.5+topGap],[S-12,T+1.5+topGap]],x,armW+2);
  // Spring pocket cut from the paddle's inside face; closed bottom at lockFront+8.6.
  const rockerR=1.5+p.rockerClearance/2;
  arm=sub(arm,slot,xcyl(rockerR,armW+2,x,P,Z),leadIn(x,armW,P,Z,rockerR));
  if(topGap<.14){const moving=xcyl(1.52,armW+2,x,S,T),path=un(Array.from({length:35},(_,i)=>orient(moving,i*.5,P,Z)));const limit=cube([armW+4,30,10],[x,S+.3-15,T+3]);arm=sub(arm,inter(path,limit));}
  if(plastic){
   // Broad relief pocket receives lateral expansion. Small deep keyed seat locates the end.
   arm=sub(arm,cube([10.0,2.45,4.7],[x,lockFront+7.45,springZ]),cube([4.3,.65,3.5],[x,lockFront+8.875,springZ]));
   plasticParts.push(plasticSolid(x,springA,[springA[0]+springFree,springZ]));
  }else arm=sub(arm,yCylinder(2.65,2.25,x,lockFront+7.49,springZ),yCone(3.2,2.65,.65,x,lockFront+6.35,springZ));
  springs.push({type:p.springType,x,a:springA,b:springB,od:springOD,free:springFree,solid:springSolid,rate:springRate,wire:springWire});
  hookParts.push({s:arm,x,pivotY:P,pivotZ:Z,strikeY:S,strikeZ:T});
 }
 }
 hardware.sort((a,b)=>(a.role==='hinge')-(b.role==='hinge'));
 base=un(base,bplus);lid=un(lid,lplus);
 if(springHoles.length){if(pull)lid=sub(lid,springHoles);else base=sub(base,springHoles);}
 // Full-height integral compartment walls. The two halves meet with
 // only a configurable vertical manufacturing clearance, never the lid cavity height.
 const divTop=H-.1,divTip=divTop+p.dividerClearance;
 const divBase=[],divLid=[];
 const jointBase=base,jointLid=lid;
 if(divXs.length||divYs.length){
  const z0=bf-.1,z1=roof-f+.3;
  for(const x of divXs){
   divBase.push(cube([2,p.iy+.6,divTop-z0],[x,0,(divTop+z0)/2]));
   divLid.push(cube([2,p.iy+.6,z1-divTip],[x,0,(z1+divTip)/2]));
  }
  for(const y of divYs){
   divBase.push(cube([p.ix+.6,2,divTop-z0],[0,y,(divTop+z0)/2]));
   divLid.push(cube([p.ix+.6,2,z1-divTip],[0,y,(z1+divTip)/2]));
  }
  base=un(base,divBase);lid=un(lid,divLid);
 }
 let sealReport=null;
 if(seal){
  const ir=Math.max(1,r-w),ring=(z,h)=>sub(slab(p.ix+2*(innerLand+grooveWidth),p.iy+2*(innerLand+grooveWidth),ir+innerLand+grooveWidth,z,h),slab(p.ix+2*innerLand,p.iy+2*innerLand,ir+innerLand,z-EPS,h+2*EPS));
  const gland=ring(H-grooveDepth,grooveDepth),cover=ring(lidZ+.02,.05);
  const missing=gland.volume()-inter(base,gland).volume(),coverMissing=cover.volume()-inter(lid,cover).volume();
  if(missing>.05||coverMissing>.05)throw Error('Seal groove or receiving face crosses rim corner; use larger wall/corner radius.');
  base=sub(base,ring(H-grooveDepth,grooveDepth+EPS));
  const centreOffset=innerLand+grooveWidth/2, R=ir+centreOffset, CW=p.ix+2*centreOffset,CD=p.iy+2*centreOffset;
  sealReport={diameter:cord,width:grooveWidth,depth:grooveDepth,gap,compression:1-(grooveDepth+gap)/cord,fill:(Math.PI*cord*cord/4)/(grooveWidth*(grooveDepth+gap)),length:2*(CW+CD-4*R)+2*Math.PI*R,missing,coverMissing,residual:inter(base,gland).volume(),remainingOuter:w-p.chamfer-innerLand-grooveWidth};
 }
 let top=null,topScrews=[];
 if(p.topGrid){
  // Separate top socket panel prints with sockets up; no 42 mm ceiling bridges.
  const bz=roof+.03, thick=3.0;
  top=gridBlock(bz,thick,true);
  // Four (or two on tiny plates) through fasteners centered in corner cell sockets.
  const xs=nx>1?[-(nx-1)*21,(nx-1)*21]:[-10,10],ys=ny>1?[-(ny-1)*21,(ny-1)*21]:[-10,10];
  const selected=[];
  for(const sx of xs)for(const sy of ys){
    let x=sx,y=sy;
    if(divXs.length||divYs.length){
     const cx=nx>1?sx:0,cy=ny>1?sy:0,rad=4.5;
     const offsets=[0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-7,7,-8,8];
     const candidates=offsets.flatMap(dx=>offsets.map(dy=>[sx+dx,sy+dy])).sort((a,b)=>Math.hypot(a[0]-sx,a[1]-sy)-Math.hypot(b[0]-sx,b[1]-sy));
     const q=candidates.find(([a,b])=>Math.abs(a-cx)<=12&&Math.abs(b-cy)<=12&&divXs.every(d=>Math.abs(d-a)>=rad)&&divYs.every(d=>Math.abs(d-b)>=rad)&&selected.every(([u,v])=>Math.hypot(u-a,v-b)>=9));
     if(!q)throw Error('Top stacking plate fastener has no clearance from compartment walls. Reduce dividers or disable top stacking.');
     [x,y]=q;
    }
    selected.push([x,y]);
    boltCuts.push(cylinder(1.72,f+thick+2,[x,y,roof+(thick-f)/2]));
    const hole=cylinder(1.72,thick+1,[x,y,bz+thick/2]);
    const sink=tr(t(M.cylinder(1.65,1.72,3.35,48)),[x,y,bz+thick-1.5]);
    top=sub(top,hole,sink);
    topScrews.push({x,y,z:roof,len:f+thick>7.5?12:10});
  }
  lid=sub(lid,boltCuts);
 }
 const mesh=(solid,name,color,pose='base')=>{
  if(solid.status()!=='NoError'||solid.isEmpty())throw Error(name+': '+solid.status());
  const comps=solid.decompose();let components=comps.length;comps.forEach(a=>a.delete());
  if(components!==1)throw Error(name+': '+components+' különálló test keletkezett, módosítsd a paramétereket.');
  const m=solid.getMesh();
  // Vertices may be duplicated at property seams; merge by Manifold's explicit map.
  const parent=Uint32Array.from({length:m.vertProperties.length/m.numProp},(_,i)=>i);
  if(m.mergeFromVert)for(let i=0;i<m.mergeFromVert.length;i++)parent[m.mergeFromVert[i]]=m.mergeToVert[i];
  const canon=i=>{while(parent[i]!==i)i=parent[i];return i;};
  const v=[],idx=new Map(),tri=[];
  for(let i of m.triVerts){const c=canon(i);if(!idx.has(c)){idx.set(c,v.length/3);v.push(...m.vertProperties.subarray(c*m.numProp,c*m.numProp+3));}tri.push(idx.get(c));}
  const vertices=new Float32Array(v),indices=new Uint32Array(tri);
  return {name,color,pose,...(pull&&pose==='latch'?{printPose:'pull-latch'}:{}),vertices,indices,volume:solid.volume(),bounds:solid.boundingBox(),components};
 };
 try{
 // Keep the existing motion-test coupon identical: identification is cosmetic
 // and must not affect the original hinge/striker sampling geometry.
 const mechanicalBase=divBase.length?jointBase:base,mechanicalLid=divLid.length?jointLid:lid;
 let labels=[],labelWarnings=[],labelPlate=null,labelPocketCoupon=null;
 if(p.labelFront||p.labelRear||p.labelLeft||p.labelRight||p.labelTop||p.labelSlot){
  const q=faceLabels({p,s,base,lid,roof,lidZ,front,rear});base=q.base;lid=q.lid;labels.push(...q.labels);labelWarnings.push(...(q.warnings||[]));
 }
 if(p.topText){
  const q=topIdentification({p,s,lid,roof,lidZ});lid=q.lid;labelPlate=q.plate||null;labelPocketCoupon=q.coupon||null;labels.push(...q.labels);labelWarnings.push(...(q.warnings||[]));
 }
 const parts=[mesh(base,'Base',p.baseColor),mesh(lid,'Lid',p.lidColor,'lid'),...hookParts.map((a,i)=>mesh(a.s,(snap?'Snap lever ':pull?'Pull rocker ':'Latch ')+(i+1),p.latchColor,'latch'))];
 if(labelPlate)parts.push(mesh(labelPlate,'Top identification plate',p.labelColor,'label'));
 if(top)parts.push(mesh(top,'Top Gridfinity',p.lidColor,'top'));
 if(plastic)plasticParts.forEach((v,i)=>parts.push(mesh(v,'TPU spring '+(i+1),'#40a295','spring')));
 const hx=p.hxs[0],lx=p.lxs[0], bottom=Math.max(0,p.footRamp+.1,H-28.0);
 // A functional test strip, not two unconnected rail coupons: crop actual end joints,
 // translate along X only, and connect them with short flat rails at the original floor/roof.
 const couponW=receiverMode?39:33;
 const cutH=cube([couponW,21,roof-bottom+2],[hx,rear-5.8,(roof+bottom)/2]);
 const cutL=cube([couponW,26,roof-bottom+2],[lx,front+6.8,(roof+bottom)/2]);
 const baseCutH=cube([couponW,21,H+gap+8-bottom],[hx,rear-5.8,(H+gap+8+bottom)/2]);
 const baseCutL=cube([couponW,26,H+gap+8-bottom],[lx,front+6.8,(H+gap+8+bottom)/2]);
 const trim=(solid,cut,x)=>{const cs=inter(solid,cut).decompose().sort((a,b)=>b.volume()-a.volume());for(let a of cs)t(a);return tr(cs[0],[-x,0,0]);};
 const baseJig=un(trim(mechanicalBase,baseCutH,hx),trim(mechanicalBase,baseCutL,lx),cube([17,D-1,3.2],[0,0,bottom+1.6]));
 const lidJig=un(trim(mechanicalLid,cutH,hx),trim(mechanicalLid,cutL,lx),cube([17,D-1,Math.min(f,3.2)],[0,0,roof-Math.min(f,3.2)/2]));
 const hookJig=tr(hookParts[0].s,[-lx,0,0]);
 const coupons=[mesh(baseJig,snap?'Snap base coupon':pull?'V5 Base motion coupon':'V2 Base motion coupon',p.baseColor),mesh(lidJig,snap?'Snap lid coupon':pull?'V5 Lid motion coupon':'V2 Lid motion coupon',p.lidColor,'lid'),mesh(hookJig,snap?'Snap lever coupon':pull?'V5 Pull latch coupon':'V2 Push latch coupon',p.latchColor,'latch')];
 if(plastic)coupons.push(mesh(tr(plasticParts[0],[-lx,0,0]),'TPU bow spring coupon','#40a295','spring'));
 if(labelPocketCoupon&&labelPlate){coupons.push(mesh(labelPocketCoupon,'Top ID pocket fit coupon',p.lidColor,'lid'));coupons.push(mesh(labelPlate,'Top ID plaque fit coupon',p.labelColor,'label'));}
 // True closed-solid sectional view; it is visualization only, never exported as a print part.
 const half=cube([50,D+50,H+L+40],[receiverMode?25:-25,0,(H+L)/2]);
 const section=[mesh(inter(baseJig,half),'Base section',p.baseColor),mesh(inter(lidJig,half),'Lid section',p.lidColor,'lid'),mesh(inter(hookJig,half),'Rocker section',p.latchColor,'latch')];
 const projections=hookParts.map(a=>({closed:Math.max(a.s.boundingBox().max[1],pivotY+(snap?4.5:pull?5.6:p.lowProfile?6.3:7.2),strikeY+(snap?4.1:recessed?5.8:insert?5.3:4.7))-front,released:Math.max(orient(a.s,pull||snap?releaseAngle:-releaseAngle,pivotY,pivotZ).boundingBox().max[1],pivotY+(snap?4.5:pull?5.6:p.lowProfile?6.3:7.2),strikeY+(snap?4.1:recessed?5.8:insert?5.3:4.7))-front}));
 const tests={seal:sealReport,dividers:divXs.length||divYs.length?{xs:divXs,ys:divYs,baseTop:divTop,lidTip:divTip,gap:divTip-divTop,thickness:2,locatorPads,baseMissing:0,lidMissing:0,gapOverlap:0,hardwareOverlap:0}:null,identification:{basePlateOverlap:labelPlate?inter(base,labelPlate).volume():0,lidPlateOverlap:labelPlate?inter(lid,labelPlate).volume():0,hookPlateOverlap:labelPlate?Math.max(...hookParts.map(h=>inter(h.s,labelPlate).volume())):0,openPlateOverlap:0},springSupport,pivotSupport,projection:projections,gridFitOverlap:p.insideGrid?inter(gridBlock(bf,0,false),tr(foot(gridPts[0][0],gridPts[0][1]),[0,0,bf+4.75])).volume():0,closedBounds:inter(base,lid).boundingBox(),closedOverlap:inter(base,lid).volume(),hookClosed:[],release:[],lidOpen:[],lockedLift:[],stop:[],endStop:[],spring:[],closing:[],jigOverlap:[],insertSeats:[]};
 if(verify){
 if(tests.dividers){
  const report=tests.dividers, z0=bf+.02,z1=roof-f-.02, pad=.025;
  const probes=(lo,hi)=>[...divXs.map(x=>cube([1.98,p.iy-.4,hi-lo],[x,0,(lo+hi)/2])),...divYs.map(y=>cube([p.ix-.4,1.98,hi-lo],[0,y,(lo+hi)/2]))];
  for(const q of probes(z0,divTop-pad))report.baseMissing=Math.max(report.baseMissing,q.volume()-inter(base,q).volume());
  for(const q of probes(divTip+pad,z1))report.lidMissing=Math.max(report.lidMissing,q.volume()-inter(lid,q).volume());
  for(const h of topScrews){const nutClearance=cylinder(3.35,Math.max(3.5,p.topHardware+.2),[h.x,h.y,roof-f-Math.max(3.5,p.topHardware+.2)/2]);report.hardwareOverlap=Math.max(report.hardwareOverlap,...divLid.map(q=>inter(q,nutClearance).volume()));}
  // Intentional exact gap through the separating planes, away from shell edges.
  for(const q of probes(divTop+pad,divTip-pad))report.gapOverlap=Math.max(report.gapOverlap,inter(base,q).volume()+inter(lid,q).volume());
 }
 // Nominal downward motion tested around rear hinge and by vertical translation.
 const downLimit=fn=>{let l=0,h=1;for(let i=0;i<13;i++){const m=(l+h)/2;if(inter(base,fn(m)).volume()>.002)h=m;else l=m;}return h;};
 const downAngle=downLimit(d=>orient(lid,-d,hingeY,hingeZ));
 tests.downTravel={front:(front-hingeY)*Math.sin(downAngle*Math.PI/180),vertical:downLimit(d=>tr(lid,[0,0,-d])),radial:p.pinClearance/2,rockerRadial:p.rockerClearance/2,strikerRadial:p.strikerClearance/2};
 if(p.heightMode==='z'){
  const z=bf+(p.insideGrid?4.75:0),binBody=slab(nx*42-.5,ny*42-.5,3.75,z,Math.max(.02,p.binHeight-(z-bf)));
  tests.binFit={baseOverlap:inter(base,binBody).volume(),lidOverlap:inter(lid,binBody).volume(),clearance:p.closedClearance-p.binHeight};
 }
 for(const h of insertSeats){
  const part=h.role==='strike'?lid:base,face=h.x+h.insertFace;
  const pilotGauge=h.type==='recessed'?prism(hexPoints(h.y,h.z,h.nutAF),face-h.seatDepth+h.nutHeight/2+.02,h.nutHeight-.04):xcyl(h.pilot/2-.025,h.seatDepth-.04,face-h.seatDepth/2,h.y,h.z);
  const shaftGauge=xcyl(1.49,h.len-.04,h.x+h.headAt+h.len/2,h.y,h.z);
  const rotor=h.role==='hinge'?lid:h.role==='pivot'?hookParts.find(a=>a.x===h.x).s:null;
  const jigPart=h.role==='strike'?lidJig:baseJig;
  const antiRotation=h.type==='recessed'?inter(part,prism(hexPoints(h.y,h.z,h.nutAF,Math.PI/6),face-h.seatDepth+h.nutHeight/2,h.nutHeight-.1)).volume():null;
  const shoulderContact=h.type==='recessed'?inter(part,prism(hexPoints(h.y,h.z,h.nutAF),face-h.seatDepth-.2,.3)).volume():null;
  tests.insertSeats.push({antiRotation,shoulderContact,role:h.role,type:h.type,tipBeyond:h.tipBeyond,shoulder:h.shoulder,depth:h.seatDepth,wallMin:h.wallMin,receiverWidth:h.receiverWidth,engagement:h.engagement,headGap:h.headGap,sideGap:h.sideGap,pilotOverlap:inter(part,pilotGauge).volume(),couponPilotOverlap:inter(jigPart,tr(pilotGauge,[-h.x,0,0])).volume(),shaftOverlap:inter(part,shaftGauge).volume()+(rotor?inter(rotor,shaftGauge).volume():0)});
 }
 if(snap){
 const v=(a,b)=>inter(a,b).volume(),samples=[...Array.from({length:41},(_,i)=>i*.25),...Array.from({length:34},(_,i)=>15+i*5)];
 tests.snap=[];tests.resting=[];
 for(const a of hookParts){
  const x=a.x,S=strikeY,T=pivotZ-strikeZ,Z=pivotZ,root=S+2.6,rootU=T-2.6,engagement=p.snapEngagement,flexThickness=1.5;
  const ip=(pts,w=armW+2)=>prism(pts.map(([y,u])=>[y,Z-u]),x,w);
  const local=cube([armW+2*earW+2*fit+3,D+70,H+L+45],[x,0,(H+L)/2]),b=inter(base,local),l=inter(lid,local),pin=xcyl(1.5,armW+2*fit,x,S,strikeZ);
  const at=d=>orient(a.s,d,pivotY,pivotZ);
  const leaf=inter(a.s,ip([[S-7,T-.5],[root,T-.5],[root,T-3.5],[S-2.7,T-1.6+engagement-flexThickness],[S-7,T-1.6+engagement-flexThickness]])),rigid=sub(a.s,leaf);
  let rigidOverlap=0,flexDeflection=0,blocked=false;
  for(let d=0;d<=30;d+=.25){const p1=orient(pin,-d,pivotY,pivotZ);rigidOverlap=Math.max(rigidOverlap,v(rigid,p1));let f=0;while(f<=15&&v(orient(leaf,-f,root,Z-rootU),p1)>.01)f+=.25;if(f>15)blocked=true;flexDeflection=Math.max(flexDeflection,Math.sin(f*Math.PI/180)*5.3);}
  let sweep=0,minZ=Infinity;
  for(let d=0;d<=30;d+=.5){const r=at(d);sweep=Math.max(sweep,v(r,b),v(r,l));minZ=Math.min(minZ,r.boundingBox().min[2]);}
  const latchLift=v(orient(a.s,.8,hingeY,hingeZ),pin),penetration=v(a.s,pin);
  const hold=at(30);let open=0,holdThrough=0;
  for(const d of samples){
   const swept=orient(hold,d,hingeY,hingeZ);open=Math.max(open,v(b,swept),v(pin,swept));
   if(d<=15){const returning=Math.max(...Array.from({length:31},(_,i)=>{const pose=orient(at(i),d,hingeY,hingeZ);return Math.max(v(b,pose),v(pin,pose));}));if(returning>.01)holdThrough=d;}
  }
  for(const d of samples.filter(q=>q>holdThrough)){const rest=orient(a.s,d,hingeY,hingeZ);open=Math.max(open,v(b,rest),v(pin,rest));}
  let lo=0,hi=.8;for(let i=0;i<12;i++){const d=(lo+hi)/2;if(v(orient(a.s,d,hingeY,hingeZ),pin)>.002)hi=d;else lo=d;}
  const freeTravel=(strikeY-hingeY)*Math.sin(hi*Math.PI/180);
  tests.resting.push({angle:0,freeTravel,stackOneSided:freeTravel+p.pinClearance+p.rockerClearance/2+p.strikerClearance/2,stackFixedStriker:freeTravel+p.pinClearance+p.rockerClearance/2});
  const contact=inter(orient(a.s,hi+.02,hingeY,hingeZ),pin).boundingBox();const pivotAt=orient(xcyl(.01,.02,x,pivotY,pivotZ),hi+.02,hingeY,hingeZ).boundingBox();tests.snap.push({rigidOverlap,flexDeflection,blocked,sweep,minZ,latchLift,stop:v(at(-2),l),contactBias:contact.min[1]-pivotAt.max[1],penetration,open,engagement,holdThrough,projection:a.s.boundingBox().max[1]-front});
 }
 tests.holdThrough=Math.max(...tests.snap.map(x=>x.holdThrough));
 for(const d of samples){const l=orient(lid,d,hingeY,hingeZ);let overlap=v(base,l);if(top)overlap=Math.max(overlap,v(base,orient(top,d,hingeY,hingeZ)));if(labelPlate){const m=orient(labelPlate,d,hingeY,hingeZ),q=Math.max(v(base,m),...hookParts.map(h=>v(m,orient(orient(h.s,30,pivotY,pivotZ),d,hingeY,hingeZ))));tests.identification.openPlateOverlap=Math.max(tests.identification.openPlateOverlap,q);overlap=Math.max(overlap,q);}tests.lidOpen.push([d,overlap]);tests.jigOverlap.push(v(baseJig,lidJig===lid?l:orient(lidJig,d,hingeY,hingeZ)));}
 }else if(pull){
 // V5 pivot and its spring move with the lid, while the striker stays on the base.
 // Validate the actual generated solids, rather than the prototype coupon.
 const v=(a,b)=>inter(a,b).volume();
 const openSamples=[...Array.from({length:10},(_,i)=>i*.025),...Array.from({length:40},(_,i)=>(i+1)*.25),...Array.from({length:34},(_,i)=>15+i*5)];
 tests.pull=true;tests.resting=[];tests.holdThrough=0;
 for(const a of hookParts){
  const at=d=>orient(a.s,d,pivotY,pivotZ);
  const local=cube([armW+2*earW+2*fit+3,D+70,H+L+45],[a.x,0,(H+L)/2]);
  const b=inter(base,local),l=inter(lid,local),pin=xcyl(1.5,armW+2*fit,a.x,strikeY,strikeZ);
  const rAt=(d,ang)=>orient(at(d),ang,hingeY,hingeZ);
  const volume=(d,ang)=>v(rAt(d,ang),pin);
  const clear=(d,ang)=>Math.max(v(rAt(d,ang),b),volume(d,ang));
  const lvol=d=>v(at(d),l);
  tests.hookClosed.push([v(a.s,b),inter(a.s,b).boundingBox(),lvol(0),inter(a.s,l).boundingBox(),v(a.s,pin)]);
  tests.release.push(Math.max(...Array.from({length:43},(_,i)=>Math.max(clear(i*.5,0),lvol(i*.5)))));
  const lock=volume(0,.8);tests.lockedLift.push(lock);
  tests.stop.push(lvol(-2));
  let outStop=24;for(let d=releaseAngle;d<=24;d+=.25)if(lvol(d)>.002){outStop=d;break;}
  tests.endStop.push({atRelease:lvol(releaseAngle),at24:lvol(24)});
  let lo=0,hi=.8;for(let j=0;j<12;j++){const d=(lo+hi)/2;if(volume(0,d)>.002)hi=d;else lo=d;}
  const freeTravel=(strikeY-hingeY)*Math.sin(hi*Math.PI/180);
  tests.resting.push({angle:0,pinOverlap:volume(0,0),lidOverlap:lvol(0),freeTravel,stackOneSided:freeTravel+p.pinClearance+p.rockerClearance/2+p.strikerClearance/2,stackFixedStriker:freeTravel+p.pinClearance+p.rockerClearance/2});
  let springOverlap=0,penGuideOverlap=0,lengths=[];
  for(let d=0;d<=outStop;d+=.5){
   const b1=transformYZ(springB,d),dy=b1[0]-springA[0],dz=b1[1]-springA[1],len=Math.hypot(dy,dz),theta=Math.atan2(-dy,dz)*180/Math.PI,center=[a.x,(springA[0]+b1[0])/2,(springA[1]+b1[1])/2];
   const env=(length,rad)=>tr(rot(t(M.cylinder(length,rad,rad,48,true)),[theta,0,0]),center);
   const active=sub(env(len-1.6,springOD/2),env(len+EPS,springID/2));
   springOverlap=Math.max(springOverlap,v(active,l),v(active,at(d)));
   if(pen)penGuideOverlap=Math.max(penGuideOverlap,v(penGuide(a.x),sub(env(len,springOD/2),env(len+EPS,springID/2))));
   lengths.push(len);
  }
  tests.spring.push({closed:lengths[0],released:lengths[releaseAngle*2],min:Math.min(...lengths),actualStop:outStop,overlap:springOverlap,preload:springRate==null?null:(springFree-lengths[0])*springRate,releaseForce:springRate==null?null:(springFree-lengths[releaseAngle*2])*springRate,type:p.springType,...(pen?{penGuideOverlap,penGuideVolume:v(l,penGuide(a.x))}: {})});
  let sweep=[],blocked=0,maxRequired=0,camOverlap=0,holdThrough=0,releasePath=0,returnPath=0,snapAt=0,snapFound=false;
  // Released rocker must remain clear while the lid opens; after the full
  // return sweep is clear, the spring may return the rocker to its closed pose.
  for(const ang of openSamples){
   const released=clear(releaseAngle,ang);
   releasePath=Math.max(releasePath,released);

   if(ang<=15){
    const returnOverlap=Math.max(...Array.from({length:22},(_,i)=>clear(i,ang)));
    if(returnOverlap>.01){holdThrough=ang;snapFound=true;}else if(!snapFound)snapAt=ang;
   }
   if(ang>0&&ang<=15){
    let d=0;
    if(volume(0,ang)>.002){
     if(volume(releaseAngle,ang)>.002){blocked++;sweep.push([ang,null]);continue;}
     let lo=0,hi=releaseAngle;for(let j=0;j<9;j++){const m=(lo+hi)/2;if(volume(m,ang)>.002)lo=m;else hi=m;}d=Math.min(releaseAngle,hi+.15);
    }
    camOverlap=Math.max(camOverlap,clear(d,ang),lvol(d));maxRequired=Math.max(maxRequired,d);sweep.push([ang,d]);
   }
  }
  for(const ang of openSamples.filter(x=>x>holdThrough))returnPath=Math.max(returnPath,clear(0,ang));
  tests.holdThrough=Math.max(tests.holdThrough,holdThrough);
  tests.closing.push({blocked,maxRequired,camOverlap,snapAt,sweep:[[0,0],...sweep],releasePath,returnPath,holdThrough});
 }
 for(const ang of openSamples){
  const opened=orient(lid,ang,hingeY,hingeZ);
  let overlap=v(base,opened);if(top)overlap=Math.max(overlap,v(base,orient(top,ang,hingeY,hingeZ)));
  if(labelPlate){const o=orient(labelPlate,ang,hingeY,hingeZ);const q=Math.max(v(base,o),...hookParts.map(h=>v(o,orient(orient(h.s,releaseAngle,pivotY,pivotZ),ang,hingeY,hingeZ))));tests.identification.openPlateOverlap=Math.max(tests.identification.openPlateOverlap,q);overlap=Math.max(overlap,q);}
  tests.lidOpen.push([ang,overlap]);tests.jigOverlap.push(v(baseJig,orient(lidJig,ang,hingeY,hingeZ)));
 }
 }else{
 for(let a of hookParts){
  const pin=xcyl(1.5,armW+sideGap*2,a.x,strikeY,strikeZ);
  tests.hookClosed.push([inter(a.s,base).volume(),inter(a.s,base).boundingBox(),inter(a.s,lid).volume(),inter(a.s,lid).boundingBox(),inter(a.s,pin).volume()]);
  let max=0;for(let deg=0;deg<=releaseAngle;deg+=1){let arm=orient(a.s,-deg,pivotY,pivotZ);max=Math.max(max,inter(arm,base).volume(),inter(arm,lid).volume(),inter(arm,pin).volume());}tests.release.push(max);
  tests.lockedLift.push(inter(a.s,orient(pin,.8,hingeY,hingeZ)).volume());
  tests.stop.push(inter(orient(a.s,2,pivotY,pivotZ),base).volume());
  let lo=0,hi=2;for(let i=0;i<9;i++){let b=(lo+hi)/2;if(inter(orient(a.s,b,pivotY,pivotZ),base).volume()>.002)hi=b;else lo=b;}
  tests.resting=tests.resting||[];const rest=orient(a.s,lo,pivotY,pivotZ);
  let ll=0,lh=.8;for(let i=0;i<11;i++){let b=(ll+lh)/2;if(inter(rest,orient(pin,b,hingeY,hingeZ)).volume()>.002)lh=b;else ll=b;}
  const contact=inter(rest,orient(pin,lh+.025,hingeY,hingeZ)).boundingBox();
  const freeTravel=(strikeY-hingeY)*Math.sin(lh*Math.PI/180);
  const travelAt=angle=>{const h=orient(a.s,angle,pivotY,pivotZ);let l=0,r=.8;for(let i=0;i<13;i++){const d=(l+r)/2;if(inter(h,orient(pin,d,hingeY,hingeZ)).volume()>.002)r=d;else l=d;}return (strikeY-hingeY)*Math.sin(r*Math.PI/180);};
  tests.resting.push({stackOneSided:freeTravel+p.pinClearance+p.rockerClearance/2+p.strikerClearance/2,stackFixedStriker:freeTravel+p.pinClearance+p.rockerClearance/2,travelOut:travelAt(lo-.2),travelIn:travelAt(lo+.2),angle:lo,pinOverlap:inter(rest,pin).volume(),lidOverlap:inter(rest,lid).volume(),freeTravel,loadContactY:contact.min[1]-pivotY});
  tests.endStop.push({atRelease:inter(orient(a.s,-releaseAngle,pivotY,pivotZ),base).volume(),at24:inter(orient(a.s,-24,pivotY,pivotZ),base).volume(),sweep:[17,18,19,20,21,22,23,24].map(d=>[d,inter(orient(a.s,-d,pivotY,pivotZ),base).volume(),inter(orient(a.s,-d,pivotY,pivotZ),base).boundingBox()])});
  let lengths=[],springOverlap=0,actualStop=24,springInterference=null,seatContact=0,penGuideOverlap=0;
  for(let deg=0;deg<=24;deg+=.5){
    const b=transformYZ(springB,-deg),dy=b[0]-springA[0],dz=b[1]-springA[1],len=Math.hypot(dy,dz);
    lengths.push(len);const moving=orient(a.s,-deg,pivotY,pivotZ);
    if(inter(moving,base).volume()>.01){actualStop=Math.min(actualStop,deg);break;}
    // Conservative coil envelope excluding the final 0.8 mm seating allowance at each end.
    const center=[a.x,(springA[0]+b[0])/2,(springA[1]+b[1])/2],theta=-Math.atan2(dy,dz)*180/Math.PI;
    const coilEnvelope=(len,od)=>tr(rot(t(M.cylinder(len,od/2,od/2,48,true)),[theta,0,0]),center);
    // Pen springs are unstandardized. Test measured OD / calculated ID as a solid annulus,
    // with an explicit full-length check against the center guide even inside seating allowance.
    const envelope=plastic?plasticSolid(a.x,springA,b,len):pen?sub(coilEnvelope(len-1.6,springOD),coilEnvelope(len+EPS,springID)):tr(rot(t(M.cylinder(len-1.6,springOD/2,springOD/2,36,true)),[theta,0,0]),center);
    if(pen)penGuideOverlap=Math.max(penGuideOverlap,inter(penGuide(a.x),sub(coilEnvelope(len,springOD),coilEnvelope(len+EPS,springID))).volume());
    // TPU end pads are deliberately seated against the tapered pockets. Their small
    // elastic contact area is distinct from interference in the active flexing bow.
    let active=envelope;
    if(plastic){
      seatContact=Math.max(seatContact,inter(envelope,base).volume(),inter(envelope,moving).volume());
      const a2=.65,b2=len-.65,mid=(a2+b2)/2,theta=Math.atan2(dz,dy)*180/Math.PI;
      const window=tr(rot(cube([14,b2-a2,8],[0,mid,0]),[theta,0,0]),[a.x,springA[0],springA[1]]);
      active=inter(envelope,window);
    }
    const ib=inter(active,base),im=inter(active,moving);if(Math.max(ib.volume(),im.volume())>springOverlap){springOverlap=Math.max(ib.volume(),im.volume());springInterference={deg,base:ib.volume(),baseBounds:ib.boundingBox(),arm:im.volume(),armBounds:im.boundingBox()};}
  }
  tests.spring.push({closed:lengths[0],released:lengths[releaseAngle*2],min:Math.min(...lengths),actualStop,overlap:springOverlap,seatContact,springInterference,preload:springRate==null?null:(springFree-lengths[0])*springRate,releaseForce:springRate==null?null:(springFree-lengths[releaseAngle*2])*springRate,type:p.springType,...(pen?{penGuideOverlap,penGuideVolume:inter(base,penGuide(a.x)).volume(),guideOD:springID-.8,guideTipOD:springID-1.3,seatOD:springOD+.7,innerDiameter:springID}: {})});
  // On the actual lid hinge arc, determine the closest collision-free outward angle.
  // First contact with upper ramp may require no manual release; closed throat is a separate snap state.
  let sweep=[],maxRequired=0,blocked=0,camOverlap=0,camDirectionViolations=0;
  for(let d of [...Array.from({length:13},(_,i)=>i*.025),...Array.from({length:39},(_,i)=>(i+2)*.25)]){
    const movingPin=orient(pin,d,hingeY,hingeZ);
    const volume=deg=>inter(orient(a.s,-deg,pivotY,pivotZ),movingPin).volume();
    if(volume(0)<.01){sweep.push([d,0]);camOverlap=Math.max(camOverlap,inter(a.s,orient(lid,d,hingeY,hingeZ)).volume());continue;}
    if(volume(releaseAngle)>.01){blocked++;sweep.push([d,null]);continue;}
    let l=0,h=releaseAngle;for(let k=0;k<8;k++){let mid=(l+h)/2;if(volume(mid)>.01)l=mid;else h=mid;}
    maxRequired=Math.max(maxRequired,h);sweep.push([d,h]);const pose=orient(a.s,-Math.min(releaseAngle,h+.18),pivotY,pivotZ);camOverlap=Math.max(camOverlap,inter(pose,orient(lid,d,hingeY,hingeZ)).volume(),inter(pose,base).volume());if(volume(Math.min(releaseAngle,h+.18))>volume(Math.max(0,l-.18))+.002)camDirectionViolations++;
  }
  let snapAt=0;for(let d=0;d<=.15;d+=.025){let allClear=true;const moving=orient(pin,d,hingeY,hingeZ);for(let r=0;r<=releaseAngle;r+=.5){if(inter(orient(a.s,-r,pivotY,pivotZ),moving).volume()>.01){allClear=false;break;}}if(allClear)snapAt=d;else break;}
  tests.closing.push({blocked,maxRequired,camOverlap,camDirectionViolations,snapAt,sweep});

 }
 for(let a of [...Array.from({length:20},(_,i)=>i*.5),...Array.from({length:18},(_,i)=>(i+1)*10)]){
  const open=orient(lid,a,hingeY,hingeZ);
  let v=inter(base,open).volume();if(top)v=Math.max(v,inter(base,orient(top,a,hingeY,hingeZ)).volume());tests.jigOverlap.push(inter(baseJig,orient(lidJig,a,hingeY,hingeZ)).volume());
  if(labelPlate){const moving=orient(labelPlate,a,hingeY,hingeZ),collision=Math.max(inter(base,moving).volume(),...hookParts.map(h=>inter(moving,orient(h.s,-releaseAngle,pivotY,pivotZ)).volume()));tests.identification.openPlateOverlap=Math.max(tests.identification.openPlateOverlap,collision);v=Math.max(v,collision);}
  for(let h of hookParts)v=Math.max(v,inter(open,orient(h.s,-releaseAngle,pivotY,pivotZ)).volume());
  tests.lidOpen.push([a,v]);
 }
 }
 }
 return {params:p,parts,coupons,section,hardware,springs,releaseAngle,topScrews,labels,labelWarnings,hinge:{y:hingeY,z:hingeZ},pivot:{y:pivotY,z:pivotZ},tests};
 }finally{clear();}
}
