export const HEATSET={len:5.7,od:4.6,pilotNominal:4.0,depth:6.7,wallMin:1.6,span:30,headGap:.3};
export const RECESSED={af:5.5,height:4,seatAF:5.75,depth:5.2,span:30,headGap:.3};
export const GRID_Z={unit:7,lip:4.4,plate:4.65};
export const SNAP_TESTED_ENGAGEMENT=.45; // Middle of the three physically tested coupons, 2027-01-01.
export const snapCouponTested=engagement=>Math.abs(Number(engagement)-SNAP_TESTED_ENGAGEMENT)<1e-8;
export const defaults={mode:'grid',nx:3,ny:2,innerX:127.6,innerY:85.6,baseH:38,lidH:14,heightMode:'mm',binZ:7,binLip:true,binClearance:1,wall:3.2,floor:3.2,corner:5,chamfer:.6,fit:.3,pinClearance:.2,rockerClearance:.25,strikerClearance:.15,closureLands:true,landClearance:0,lockPlay:.05,gridFit:.15,feet:false,topGrid:false,insideGrid:true,ribs:true,bumper:true,sealEnabled:false,sealDiameter:1.75,latchStyle:'pull',snapEngagement:SNAP_TESTED_ENGAGEMENT,springType:'metal',penSpringOD:4.3,penSpringWire:.4,lowProfile:false,fastener:'nyloc',insertPilot:4.2,hinges:0,latches:0,divX:0,divY:0,dividerClearance:.3,bedX:250,bedY:220,bedZ:270,material:'ABS/ASA',baseColor:'#40525c',lidColor:'#667983',latchColor:'#ed8e44',name:'Rugged Box',labelFront:false,labelRear:false,labelLeft:false,labelRight:false,labelTop:false,labelSlot:false,topText:false,labelWidth:40,labelHeight:12,labelSlotThickness:.5,labelFit:.12,labelTextMode:'press-in',labelText:'BOX 01',labelColor:'#e7e4dc'};
export function parameters(input={}){
 const p={...defaults,...input}, n=(k,l,h,int=false)=>{let v=Number(p[k]);if(!Number.isFinite(v)||v<l||v>h||(int&&v%1))throw Error(k+': '+l+'–'+h+(int?' egész':'')+' közötti érték szükséges.');return v;};
 p.wall=n('wall',2.8,6);p.floor=n('floor',3,6);p.lidH=n('lidH',13,60);p.corner=n('corner',3.5,10);p.chamfer=n('chamfer',.4,1.2);if(!['metal','pen','plastic'].includes(p.springType))p.springType='metal';if(p.springType==='pen'){p.penSpringOD=n('penSpringOD',4.0,4.5);p.penSpringWire=n('penSpringWire',.30,.50);if(p.penSpringOD-2*p.penSpringWire<3.2-1e-8)throw Error('Pen spring inner diameter must be at least 3.2 mm (OD − 2 × wire).');}if(!['nyloc','recessed','insert'].includes(p.fastener))p.fastener='nyloc';p.insertPilot=n('insertPilot',4.0,4.4);p.fit=n('fit',.2,.65);p.pinClearance=n('pinClearance',.15,.85);p.rockerClearance=n('rockerClearance',.15,.85);p.strikerClearance=n('strikerClearance',.05,.85);p.landClearance=n('landClearance',0,.3);p.lockPlay=n('lockPlay',.03,.5);p.gridFit=n('gridFit',.05,.22);
 p.sealEnabled=p.sealEnabled===true||p.sealEnabled===1;p.sealDiameter=n('sealDiameter',1.5,2.5);
 if(p.sealEnabled&&(!p.closureLands||p.landClearance>.05))throw Error('Seal requires hard closure lands with 0–0.05 mm relief to limit compression.');
 if(p.sealEnabled&&(p.wall-p.chamfer-1.4-p.sealDiameter*1.25<.8||p.sealDiameter*.8-p.fit<.55))throw Error('Seal needs a thicker wall or smaller cord. Required wall: '+(p.chamfer+1.4+p.sealDiameter*1.25+.8).toFixed(2)+' mm.');
 p.snapEngagement=n('snapEngagement',.25,.65);
 if(p.latchStyle==='snap'&&(p.fastener!=='nyloc'||p.lowProfile))throw Error('Flat snap latch requires standard external Nyloc nuts and standard profile.');
 if(!['pull','push','snap'].includes(p.latchStyle))throw Error('Choose a latch mechanism.');
 if(p.latchStyle==='pull'&&(p.fastener!=='nyloc'||p.lowProfile||p.springType==='plastic'))throw Error('V5 pull release currently uses standard profile, Nyloc nuts and a coil spring. Select the legacy push latch for recessed nuts, inserts, low profile or printed TPU spring.');
 p.nx=n('nx',1,7,true);p.ny=n('ny',1,7,true);p.innerX=n('innerX',43,320);p.innerY=n('innerY',43,320);
 const ix=p.mode==='grid'?p.nx*42+1.6:p.innerX, iy=p.mode==='grid'?p.ny*42+1.6:p.innerY;
 const nx=Math.floor((ix-1.6+1e-6)/42),ny=Math.floor((iy-1.6+1e-6)/42);
 if((p.feet||p.topGrid||p.insideGrid)&&(!nx||!ny))throw Error('A Gridfinityhez legalább 43,6 × 43,6 mm belső méret szükséges.');
 if(!['mm','z'].includes(p.heightMode))p.heightMode='mm';
 if(p.heightMode==='z'&&(!nx||!ny))throw Error('Z-unit bin sizing requires at least one full Gridfinity cell (43.6 mm internal X and Y).');
 p.binZ=n('binZ',1,34,true);p.binClearance=n('binClearance',.5,5);
 const lip=p.binLip?GRID_Z.lip:0, binHeight=p.binZ*GRID_Z.unit+lip, gridDepth=p.insideGrid?GRID_Z.plate:0;
 // A top stacking plate uses countersunk through screws; allow for actual tip or nut inside roof.
 const topHardware=p.topGrid?Math.max(2.4,(p.floor+3>7.5?12:10)-p.floor-3):0;
 const minBase=24,required=binHeight+p.binClearance+topHardware-gridDepth-p.fit-p.lidH;
 if(p.heightMode==='z')p.baseH=Math.max(minBase,Math.ceil(required*100-1e-8)/100);
 p.baseH=n('baseH',24,180);
 p.labelWidth=n('labelWidth',16,150);p.labelHeight=n('labelHeight',8,60);p.labelSlotThickness=n('labelSlotThickness',.2,1.2);p.labelFit=n('labelFit',.05,.35);
 for(const k of ['labelFront','labelRear','labelLeft','labelRight','labelTop','labelSlot','topText'])p[k]=p[k]===true||p[k]===1;
 if((p.labelTop||p.topText)&&p.topGrid)throw Error('Top identification requires Top stacking sockets to be disabled.');
 if(p.labelTop&&p.topText)throw Error('Choose either a top adhesive label recess or a press-in text plate.');
 if(typeof p.labelText!=='string'||[...p.labelText].length>32||/[\u0000-\u001f\u007f]/.test(p.labelText))throw Error('Label text can contain up to 32 printable characters.');
 if(!['press-in','deboss'].includes(p.labelTextMode))p.labelTextMode='press-in';
 p.labelText=p.labelText.normalize('NFC').trim();if(p.topText&&!p.labelText)throw Error('Enter text for the top identification plate.');
 if(!/^#[0-9a-f]{6}$/i.test(p.labelColor))p.labelColor=defaults.labelColor;

 const closedClearance=p.baseH+gridDepth+p.fit+p.lidH-topHardware;
 const W=ix+2*p.wall,D=iy+2*p.wall,footRamp=p.feet?Math.max((W-(nx*42-.5))/2,(D-(ny*42-.5))/2):0,baseFloor=Math.max(p.floor,footRamp+.5),H=p.baseH+baseFloor+(p.insideGrid?4.65:0),L=p.lidH+p.floor,gap=p.fit;
 const hc=n('hinges',0,4,true)||Math.max(1,Math.min(4,Math.ceil(W/85)));
 const lc=n('latches',0,4,true)||Math.max(1,Math.min(4,Math.ceil(W/145)));
 const spread=(count,span)=>count===1?[0]:Array.from({length:count},(_,i)=>-W/2+span/2+5+(W-span-10)*i/(count-1));
 const pinSpan=p.fastener!=='nyloc'?36:26;
 if(W<hc*pinSpan+(hc-1)*7+10||W<lc*pinSpan+(lc-1)*8+10)throw Error('A kiválasztott zsanér/retesz darabszám nem fér el ezen a szélességen.');
 if(!['ABS/ASA','PETG','PLA'].includes(p.material))p.material='ABS/ASA';
 p.divX=n('divX',0,5,true);p.divY=n('divY',0,5,true);p.dividerClearance=n('dividerClearance',.15,.8);p.bedX=n('bedX',100,500);p.bedY=n('bedY',100,500);p.bedZ=n('bedZ',60,500);
 if((p.divX||p.divY)&&p.dividerClearance+1e-8<(p.closureLands?p.landClearance:p.fit)+.05)throw Error('Divider gap must exceed closure land relief (or joint clearance if lands are off) by at least 0.05 mm. Increase divider gap or reduce relief.');
 if(p.heightMode==='z'&&(p.divX||p.divY))throw Error('Z-unit bin sizing requires unobstructed space; disable fixed dividers.');
 if(p.insideGrid&&(p.divX||p.divY))throw Error('Gridfinity belső és fix osztók egyszerre nem használhatók.');
 return {...p,binHeight,closedClearance,topHardware,ix,iy,nx,ny,W,D,H,L,gap,footRamp,baseFloor,hc,lc,hxs:spread(hc,pinSpan),lxs:spread(lc,pinSpan)};
}
export function printMesh(part){
 const v=part.vertices.slice(), type=part.printPose||part.pose;
 for(let i=0;i<v.length;i+=3){let x=v[i],y=v[i+1],z=v[i+2];if(type==='lid'){v[i+1]=-y;v[i+2]=-z;}else if(type==='pull-latch'){v[i]=x;v[i+1]=z;v[i+2]=-y;}else if(type==='latch'){v[i]=y;v[i+1]=z;v[i+2]=x;}}
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++) {let j=i%3;min[j]=Math.min(min[j],v[i]);max[j]=Math.max(max[j],v[i]);}
 for(let i=0;i<v.length;i++)v[i]-=min[i%3];
 return {...part,vertices:v,size:max.map((a,i)=>a-min[i])};
}
