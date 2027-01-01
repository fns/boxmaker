import {SUPPLIERS,hardwareBOM} from './bom.mjs?v=2.24';
const line=(x1,y1,x2,y2,ex='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${ex}/>`;
const text=(x,y,t,ex='')=>`<text x="${x}" y="${y}" ${ex}>${t}</text>`;
const rect=(x,y,w,h,ex='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${ex}/>`;
const circ=(x,y,r,ex='')=>`<circle cx="${x}" cy="${y}" r="${r}" ${ex}/>`;
const hex=(cx,cy,r)=>Array.from({length:6},(_,i)=>{const a=(i*60+30)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)].join(',')}).join(' ');
const hd=(x1,x2,y,ref,t)=>line(x1,ref,x1,y+3,'class="extension"')+line(x2,ref,x2,y+3,'class="extension"')+line(x1,y,x2,y,'class="dim" marker-start="url(#arr)" marker-end="url(#arr)"')+text((x1+x2)/2,y-4,t,'text-anchor="middle" class="label"');
const vd=(y1,y2,x,ref,t)=>line(ref,y1,x+3,y1,'class="extension"')+line(ref,y2,x+3,y2,'class="extension"')+line(x,y1,x,y2,'class="dim" marker-start="url(#arr)" marker-end="url(#arr)"')+text(x-5,(y1+y2)/2,t,`class="label" text-anchor="middle" transform="rotate(-90 ${x-5} ${(y1+y2)/2})"`);
function wrap(body,title,id){
 const arr='arrow-'+id;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160" role="img" aria-label="${title}">
 <defs><marker id="${arr}" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M6 3L0 0L0 6Z" fill="#435b60"/></marker></defs>
 <style>text{font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif;font-size:10px;fill:#344950}.label{font-weight:650;font-size:11px}.dim{stroke:#435b60;stroke-width:.85;fill:none}.extension{stroke:#9bada7;stroke-width:.7}.body{fill:#e2e8e4;stroke:#354c53;stroke-width:1.6}.thread{stroke:#617773;stroke-width:.65}.center{stroke:#879b95;stroke-width:.6;stroke-dasharray:6 3 1 3}.tiny{font-size:9px;fill:#697b7c}.note{font-size:9.5px;fill:#53666a}</style>
 <rect width="320" height="160" fill="#fffefa"/>
 ${body.replaceAll('url(#arr)','url(#'+arr+')')}</svg>`;
}
function screw(length=30,csk=false){
 const scale=csk?10:5.7,x0=csk?65:46,head=csk?1.7*scale:3*scale,shaftStart=x0+head,end=csk?x0+length*scale:shaftStart+length*scale,cy=71,hdia=(csk?6:5.5)*scale/2,sh=1.5*scale;
 let b=line(16,cy,310,cy,'class="center"');
 if(csk)b+=`<path class="body" d="M${x0},${cy-hdia} L${shaftStart},${cy-sh} L${end-5},${cy-sh} L${end},${cy-sh+3} L${end},${cy+sh-3} L${end-5},${cy+sh} L${shaftStart},${cy+sh} L${x0},${cy+hdia} Z"/>`;
 else b+=rect(x0,cy-hdia,head,hdia*2,'class="body" rx="1"')+`<path class="body" d="M${shaftStart},${cy-sh} H${end-4} L${end},${cy-sh+2} V${cy+sh-2} L${end-4},${cy+sh} H${shaftStart} Z"/>`;
 const st=csk?shaftStart+2:Math.max(shaftStart,end-18*scale);
 for(let x=st;x<end-2;x+=Math.max(3,scale*.8)){b+=line(x,cy-sh,x+2,cy-sh+3,'class="thread"')+line(x,cy+sh,x+2,cy+sh-3,'class="thread"');}
 b+=hd(csk?x0:shaftStart,end,120,cy+hdia,length+' mm')+vd(cy-hdia,cy+hdia,x0-14,x0,csk?'Ø6 max':'Ø5.5 max');
 b+=hd(x0,shaftStart,24,cy-hdia,csk?'1.7 max':'3 mm');
 b+=line(end-18,cy-sh,end-30,cy-sh-19,'class="dim"')+text(end-32,cy-sh-22,'M3×0.5','class="label" text-anchor="end"');
 const ex=278,er=csk?22:hdia; b+=circ(ex,cy,er,'class="body"')+'<polygon points="'+hex(ex,cy,(csk?2:2.5)*er/(csk?6:5.5)*2/Math.sqrt(3))+'" fill="#fffefa" stroke="#354c53" stroke-width="1.2"/>'+text(ex,cy+er+15,csk?'SW 2':'SW 2.5','class="tiny" text-anchor="middle"');
 b+=text(160,148,csk?'L includes head · DIN 7991 · 90° cone':'L excludes head · DIN 912 / ISO 4762','class="tiny" text-anchor="middle"');
 if(!csk)b+=text(160,136,'Verify actual smooth shank and thread runout','class="note" text-anchor="middle"');
 return b;
}
function spring(pen=false,od=4.5,d=.5){
 const x0=65,x1=205,cy=70,r=od*7,wire=d*14;
 let b=line(x0-17,cy,x1+17,cy,'class="center"');
 let points=[];for(let i=0;i<7;i++){const x=x0+wire/2+(x1-x0-wire)*i/6;points.push([x,cy-r+wire/2],[Math.min(x+8,x1-wire/2),cy+r-wire/2]);}
 b+=`<polyline points="${points.map(x=>x.join(',')).join(' ')}" fill="none" stroke="#607c7b" stroke-width="${wire}" stroke-linecap="round" stroke-linejoin="round"/>`;
 b+=hd(x0,x1,125,cy+r,'10 mm free')+vd(cy-r,cy+r,43,x0,'Ø'+od.toFixed(pen?2:1));
 b+=line(167,cy-r+wire/2,183,16,'class="dim"')+text(185,15,'wire Ø'+d.toFixed(pen?2:1),'class="label"');
 b+=circ(268,cy,r,'class="body"')+circ(268,cy,r-wire,'fill="#fffefa" stroke="#354c53" stroke-width="1.2"')+line(229,cy,307,cy,'class="center"')+line(268,30,268,109,'class="center"');
 b+=text(268,118,'Ø'+(od-2*d).toFixed(pen?2:1)+' ID','class="label" text-anchor="middle"')+text(160,151,pen?'Trim one end · deburr · test actual stroke / return':'7 coils · Mateza min. working length 5.1 mm','text-anchor="middle" class="tiny"');
 return b;
}
function nut(lock){
 const x1=75,x2=147,y1=64,y2=y1+(lock?40:24);
 let b=rect(x1,y1,x2-x1,y2-y1,'class="body" rx="2"')+line(64,(y1+y2)/2,155,(y1+y2)/2,'class="center"');
 if(lock)b+=rect(x1,y1,x2-x1,15,'fill="#8da9a7" stroke="#354c53" stroke-width="1.2"');
 b+=hd(x1,x2,45,y1,'5.5 AF')+vd(y1,y2,55,x1,lock?'4 mm':'2.4 mm');
 b+=`<polygon points="${hex(248,79,42)}" class="body"/>`+circ(248,79,20,'fill="#fffefa" stroke="#354c53" stroke-width="1.3"')+line(201,79,295,79,'class="center"');
 b+=text(248,139,'M3×0.5','text-anchor="middle" class="label"')+text(111,145,lock?'DIN 985 · nylon insert':'DIN 934 · hex nut','text-anchor="middle" class="tiny"');
 return b;
}
function recessedSeat(){
 const face=168,seat=105,cy=75,r=33,shaft=18;
 let b=rect(50,cy-45,face-50,90,'class="body"')+rect(seat,cy-r,face-seat,r*2,'fill="#fffefa" stroke="#354c53" stroke-width="1.2"')+rect(50,cy-shaft,seat-50,shaft*2,'fill="#fffefa" stroke="#354c53" stroke-width="1.1"');
 b+=rect(seat,cy-r+1,48,2*r-2,'fill="#b7c1bd" stroke="#354c53" stroke-width="1.2"')+rect(seat+36,cy-r+1,12,2*r-2,'fill="#8da9a7" stroke="#354c53" stroke-width="1.2"')+rect(50,cy-shaft,face-4-50,2*shaft,'fill="#e2e8e4" stroke="#617773" stroke-width="1"');
 b+=line(40,cy,177,cy,'class="center"')+hd(seat,face,22,cy-r,'5.2 deep')+hd(153,164,132,cy+shaft,'0.9 tip')+text(82,146,'Solid shoulder','class="tiny" text-anchor="middle"');
 let points=Array.from({length:6},(_,i)=>[250+40*Math.cos(i*Math.PI/3),75+40*Math.sin(i*Math.PI/3)].join(',')).join(' ');
 b+=circ(250,75,64,'class="body"')+'<polygon points="'+points+'" fill="#fffefa" stroke="#354c53" stroke-width="1.2"/>'+circ(250,75,18,'class="body"')+vd(75-40*Math.sqrt(3)/2,75+40*Math.sqrt(3)/2,302,270,'5.75 AF')+text(250,151,'M3 DIN 985 nut 5.5 AF × 4','text-anchor="middle" class="tiny"');
 return b;
}
function insert(pilot){
 const x1=75,x2=166,cy=72,rad=36.8,inside=24;
 let b=line(53,cy,190,cy,'class="center"');
 const points=[[x1,cy-31],[x1+8,cy-31],[x1+14,cy-rad],[x1+38,cy-rad],[x1+44,cy-33],[x1+49,cy-rad],[x2-4,cy-rad],[x2,cy-33],[x2,cy+33],[x2-4,cy+rad],[x1+49,cy+rad],[x1+44,cy+33],[x1+38,cy+rad],[x1+14,cy+rad],[x1+8,cy+31],[x1,cy+31]];
 b+='<polygon points="'+points.map(q=>q.join(',')).join(' ')+'" fill="#d6b65c" stroke="#75591d" stroke-width="1.4"/>';
 for(let x=x1+16;x<x1+37;x+=7)b+=line(x,cy-rad,x+5,cy+rad,'stroke="#9e7a24" stroke-width="1.2"');
 for(let x=x1+51;x<x2-2;x+=7)b+=line(x,cy-rad,x-5,cy+rad,'stroke="#9e7a24" stroke-width="1.2"');
 b+=rect(x1,cy-inside,x2-x1,inside*2,'fill="#fffefa" stroke="#75591d" stroke-width=".8"');
 b+=hd(x1,x2,23,cy-rad,'5.7 mm')+vd(cy-rad,cy+rad,57,x1,'Ø4.6');
 b+=circ(251,cy,36.8,'fill="#d6b65c" stroke="#75591d" stroke-width="1.4"')+circ(251,cy,24,'fill="#fffefa" stroke="#75591d" stroke-width="1.2"');
 b+=line(208,cy,293,cy,'class="center"')+line(251,30,251,114,'class="center"')+text(251,123,'M3×0.5','text-anchor="middle" class="label"');
 b+=text(160,139,'Nominal hole Ø4.0 · CAD pilot Ø'+pilot.toFixed(1)+' × 6.7 deep','text-anchor="middle" class="note"');
 b+=text(160,151,'Flush outer face · supplier min. wall 1.6 mm','text-anchor="middle" class="tiny"');
 return b;
}
export function drawings(m){
 const p=m.params,out=[];
 for(const len of [...new Set(m.hardware.map(q=>q.len))]){
  const n=m.hardware.filter(q=>q.len===len).length,id='m3cap'+len;
  out.push({id,title:n+' × M3 × '+len+' socket cap',url:SUPPLIERS.bolt30,svg:wrap(screw(len),titleSafe('M3 × '+len+' DIN 912 socket cap'),id)});
 }
 if(p.fastener==='insert')out.push({id:'m3insert',title:m.hardware.length+' × CNC Kitchen M3 × 5.7 insert',url:SUPPLIERS.insert,svg:wrap(insert(p.insertPilot),'CNC Kitchen M3 × 5.7 heat-set insert','m3insert')});
 else out.push({id:'m3nyloc',title:m.hardware.length+' × M3 Nyloc',url:SUPPLIERS.nyloc,svg:wrap(nut(true),'M3 DIN 985 lock nut','m3nyloc')});
 if(p.fastener==='recessed')out.push({id:'m3hexseat',title:'Printed recessed hex seat · 5.75 AF × 5.2',url:SUPPLIERS.nyloc,svg:wrap(recessedSeat(),'Recessed DIN 985 hex seat and screw tip','m3hexseat')});
 if(p.latchStyle!=='snap'&&p.springType==='metal')out.push({id:'coil',title:p.lc+' × Compression spring',url:SUPPLIERS.spring,svg:wrap(spring(),'4.5 × 10 compression spring wire 0.5','coil')});
 if(p.latchStyle!=='snap'&&p.springType==='pen')out.push({id:'pen-coil',title:p.lc+' × Reused pen spring (target size)',url:null,svg:wrap(spring(true,p.penSpringOD,p.penSpringWire),'Reused pen spring measured OD '+p.penSpringOD.toFixed(2)+' mm × 10 mm free','pen-coil')});
 for(const len of [...new Set(m.topScrews.map(x=>x.len))]){
  const n=m.topScrews.filter(x=>x.len===len).length,id='csk'+len;
  out.push({id,title:n+' × M3 × '+len+' countersunk screw',url:len===10?SUPPLIERS.csk10:SUPPLIERS.csk12,svg:wrap(screw(len,true),'M3 DIN 7991 countersunk screw',id)});
 }
 if(m.topScrews.length)out.push({id:'m3hex',title:m.topScrews.length+' × M3 hex nut',url:SUPPLIERS.nut,svg:wrap(nut(false),'M3 DIN 934 hex nut','m3hex')});
 return out;
}
function titleSafe(s){return s.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}
