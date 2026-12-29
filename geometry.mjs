import {PLASTIC,plasticProfiles} from './plastic.mjs';
import Module from './node_modules/manifold-3d/manifold.js';
import {defaults,parameters,printMesh,HEATSET,RECESSED} from './model-config.mjs?v=2.16';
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
export function generate(input={},verify=false){
 const p=parameters(input),s=scope(),{t,tr,rot,un,sub,inter,cube,slab,hull,loft,cylinder,xcyl,prism,sphere,orient,clear,poly,extr}=s;
 const {W,D,H,L,wall:w,floor:f,corner:r,gap,fit,nx,ny}=p, rear=-D/2,front=D/2, hingeY=rear-7.5,hingeZ=H+gap/2,lidZ=H+gap,roof=lidZ+L;
 const lockFront=front-(p.lowProfile?.6:0);
 const pivotY=lockFront+6.2,pivotZ=H-12,strikeY=lockFront+8.4-(p.lowProfile?1.0:0),strikeZ=lidZ+6.4, armW=12, sideGap=fit, earW=5.8, boreR=1.5+p.pinClearance/2;
 const insert=p.fastener==='insert',recessed=p.fastener==='recessed',receiverMode=insert||recessed;
 const hexPoints=(y,z,af,theta=0)=>Array.from({length:6},(_,i)=>[y+af/Math.sqrt(3)*Math.cos(i*Math.PI/3+theta),z+af/Math.sqrt(3)*Math.sin(i*Math.PI/3+theta)]);
 const releaseAngle=17, springZ=pivotZ-9.5,plastic=p.springType==='plastic',pen=p.springType==='pen',springA=[lockFront+(plastic?.10:.20),springZ],springB=[lockFront+(plastic?9.20:8.60),springZ],springOD=pen?p.penSpringOD:4.5,springWire=pen?p.penSpringWire:.5,springID=springOD-2*springWire,springFree=plastic?PLASTIC.free:10,springSolid=plastic?PLASTIC.minWorking:pen?null:3.75,springRate=plastic||pen?null:1.511;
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
 // Short front locator pads. Sloped top; no interference at the rear hinge axis.
 const tabH=1.5,tabT=p.heightMode==='z'?.8:1.2;
 for(const x of [-(W/2-w-9),W/2-w-9]){
  const y=front-w-(p.heightMode==='z'?.55:p.fit+.65);
  bplus.push(prism([[y-tabT/2,H-1.3],[y+tabT/2,H-1.3],[y+tabT/2,H+tabH-.6],[y+.1,H+tabH],[y-tabT/2,H+tabH-.6]],x,10));
  // Root reaches into the wall ring.
  bplus.push(cube([10,p.heightMode==='z'?1.2:1.9,1.3],[x,front-w+(p.heightMode==='z'?.3:-.2),H-.65]));
 }
 // Four hard closure lands at the rim, eliminating nominal downward seam travel.
 // They share the wall centerline and rise to the underside of the closed lid.
 if(p.closureLands)for(const sy of [-1,1])for(const joint of (sy===1?p.lxs:p.hxs))for(const x of [joint-7,joint+7]){
  const height=Math.max(0,gap-p.landClearance);
  bplus.push(cube([7,1.2,height+.8],[x,sy*(D/2-w/2),H+(height-.8)/2]));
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
 hardware.sort((a,b)=>(a.role==='hinge')-(b.role==='hinge'));
 base=un(base,bplus);lid=un(lid,lplus);
 if(springHoles.length)base=sub(base,springHoles);
 // Custom partitions, anchored to floor and inner shell; exclusive with the inside grid.
 if(p.divX||p.divY){
  const parts=[];
  for(let i=1;i<=p.divX;i++)parts.push(cube([2,p.iy+.6,p.baseH-2],[(-p.ix/2+p.ix*i/(p.divX+1)),0,bf+(p.baseH-2)/2-.1]));
  for(let i=1;i<=p.divY;i++)parts.push(cube([p.ix+.6,2,p.baseH-2],[0,(-p.iy/2+p.iy*i/(p.divY+1)),bf+(p.baseH-2)/2-.1]));
  base=un(base,parts);
 }
 let top=null,topScrews=[];
 if(p.topGrid){
  // Separate top socket panel prints with sockets up; no 42 mm ceiling bridges.
  const bz=roof+.03, thick=3.0;
  top=gridBlock(bz,thick,true);
  // Four (or two on tiny plates) through fasteners centered in corner cell sockets.
  const xs=nx>1?[-(nx-1)*21,(nx-1)*21]:[-10,10],ys=ny>1?[-(ny-1)*21,(ny-1)*21]:[-10,10];
  for(const x of xs)for(const y of ys){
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
  return {name,color,pose,vertices,indices,volume:solid.volume(),bounds:solid.boundingBox(),components};
 };
 try{
 const parts=[mesh(base,'Base',p.baseColor),mesh(lid,'Lid',p.lidColor,'lid'),...hookParts.map((a,i)=>mesh(a.s,'Latch '+(i+1),p.latchColor,'latch'))];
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
 const baseJig=un(trim(base,baseCutH,hx),trim(base,baseCutL,lx),cube([17,D-1,3.2],[0,0,bottom+1.6]));
 const lidJig=un(trim(lid,cutH,hx),trim(lid,cutL,lx),cube([17,D-1,Math.min(f,3.2)],[0,0,roof-Math.min(f,3.2)/2]));
 const hookJig=tr(hookParts[0].s,[-lx,0,0]);
 const coupons=[mesh(baseJig,'V2 Base motion coupon',p.baseColor),mesh(lidJig,'V2 Lid motion coupon',p.lidColor,'lid'),mesh(hookJig,'V2 Push latch coupon',p.latchColor,'latch')];
 if(plastic)coupons.push(mesh(tr(plasticParts[0],[-lx,0,0]),'TPU bow spring coupon','#40a295','spring'));
 // True closed-solid sectional view; it is visualization only, never exported as a print part.
 const half=cube([50,D+50,H+L+40],[receiverMode?25:-25,0,(H+L)/2]);
 const section=[mesh(inter(baseJig,half),'Base section',p.baseColor),mesh(inter(lidJig,half),'Lid section',p.lidColor,'lid'),mesh(inter(hookJig,half),'Rocker section',p.latchColor,'latch')];
 const projections=hookParts.map(a=>({closed:Math.max(a.s.boundingBox().max[1],pivotY+(p.lowProfile?6.3:7.2),strikeY+(recessed?5.8:insert?5.3:4.7))-front,released:Math.max(orient(a.s,-releaseAngle,pivotY,pivotZ).boundingBox().max[1],pivotY+(p.lowProfile?6.3:7.2),strikeY+(recessed?5.8:insert?5.3:4.7))-front}));
 const tests={springSupport,pivotSupport,projection:projections,gridFitOverlap:p.insideGrid?inter(gridBlock(bf,0,false),tr(foot(gridPts[0][0],gridPts[0][1]),[0,0,bf+4.75])).volume():0,closedBounds:inter(base,lid).boundingBox(),closedOverlap:inter(base,lid).volume(),hookClosed:[],release:[],lidOpen:[],lockedLift:[],stop:[],endStop:[],spring:[],closing:[],jigOverlap:[],insertSeats:[]};
 if(verify){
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
  for(let h of hookParts)v=Math.max(v,inter(open,orient(h.s,-releaseAngle,pivotY,pivotZ)).volume());
  tests.lidOpen.push([a,v]);
 }
 }
 return {params:p,parts,coupons,section,hardware,springs,releaseAngle,topScrews,hinge:{y:hingeY,z:hingeZ},pivot:{y:pivotY,z:pivotZ},tests};
 }finally{clear();}
}
