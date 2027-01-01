export const SUPPLIERS={
 bolt30:'https://www.svx.hu/koto-es-rogzitoelemek-csavarok-din-912/csavar-din-912-8-8-zn-m3x30_9847/',
 insert:'https://cnckitchen.store/products/heat-set-insert-m3-x-5-7-100-pieces',
 threadlocker:'https://next.henkel-adhesives.com/us/en/products/industrial-adhesives/central-pdp.html/loctite-222/BP000340.html',
 insertGuide:'https://cnckitchen.com/s/CNCKitchen_Heat-Set-Insert-Dimensions-and-Design-Guidelines.pdf',
 nyloc:'https://www.csavarpont.hu/Onzaro-anya-M3-8-minoseg-horganyzott-Din-985',
 csk10:'https://www.csavarpont.hu/spd/bk_s_3_10_sav/Belso-kulcsnyilasu-sullyesztett-feju-csavar-Din-79',
 csk12:'https://www.csavarpont.hu/spd/bk_s_3_12_sav/Belso-kulcsnyilasu-sullyesztett-feju-csavar-Din-79',
 nut:'https://shop.aluprofiltechnika.com/kotoelemek-2/anyak/din-934/m3-din-934-hatlapu-anya-horganyzott-8-as-osztaly-m3din934',
 spring:'https://www.mateza.eu/e-shop/coil-spring-compression-d-d-4-5-0-5-mm-l-10-mm',
 stainless:'https://www.leespring.com/compression-specific-new/433341',
};
export function hardwareBOM(m){
 const p=m.params,roles={hinge:'hinge pins',pivot:'latch pivots',strike:'striker pins'},groups={};
 for(const h of m.hardware){const k=h.role+':'+h.len;groups[k]=(groups[k]||0)+1;}
 const items=Object.entries(groups).map(([k,n])=>{const [r,len]=k.split(':');return {qty:n,label:'M3 × '+len+' — '+roles[r]+' (DIN 912)',url:len==='30'?SUPPLIERS.bolt30:null};});
 if(p.fastener==='insert'){
  items.push({qty:m.hardware.length,label:'CNC Kitchen M3 × 5.7 standard brass heat-set insert',url:SUPPLIERS.insert,note:'Ø4.6 mm OD; actual hole Ø4.0 nominal; '+p.insertPilot.toFixed(1)+' mm CAD pilot × 6.7 mm. Heat-set flush in wider ear before assembly.'});
  items.push({qty:1,label:'Removable low-strength metal threadlocker (e.g. LOCTITE 222, small amount)',url:SUPPLIERS.threadlocker,note:'Only on clean metal mating threads, not plastic; secure pin with 0.3 mm nominal head clearance. No clamp force.'});
 }else items.push({qty:m.hardware.length,label:'M3 self-locking nut (DIN 985)'+(p.fastener==='recessed'?' — recessed hex seat':''),url:SUPPLIERS.nyloc,note:p.fastener==='recessed'?'Nominal 5.5 mm AF × 4 mm high; CAD hex AF 5.75 × 5.2 deep. Nylon faces outward; 0.9 mm screw tip beyond nylon, 0.3 mm nominal head gap.':undefined});
 if(p.latchStyle!=='snap'&&p.springType==='metal')items.push({qty:p.lc,label:'Ø4.5 × 10 compression spring · wire Ø0.5',url:SUPPLIERS.spring,note:'1.81 N/mm; min. working length 5.1 mm. Mateza PRUZTL 0,5x04,5-10.'});
 if(p.latchStyle!=='snap'&&p.springType==='pen')items.push({qty:p.lc,label:'Reused click-pen spring · Ø'+p.penSpringOD.toFixed(2)+' × 10 mm free · wire Ø'+p.penSpringWire.toFixed(2),url:null,note:'Measured OD '+p.penSpringOD.toFixed(2)+' mm, ID '+(p.penSpringOD-2*p.penSpringWire).toFixed(2)+' mm; ID ≥3.2 mm. Keep original flat end; deburr the cut end and seat on '+(p.latchStyle==='pull'?'lid':'base')+' guide. Check real compression and return force.'});
 if(m.tests.seal)items.push({qty:1,label:'Flexible seal cord Ø'+m.tests.seal.diameter.toFixed(2)+' mm · cut length ~'+m.tests.seal.length.toFixed(1)+' mm',url:null,note:'TPU filament or soft silicone cord; trim to fit continuous groove, clean butt join; no waterproof rating.'});
 for(const len of [...new Set(m.topScrews.map(x=>x.len))])items.push({qty:m.topScrews.filter(x=>x.len===len).length,label:'M3 × '+len+' countersunk screw (DIN 7991)',url:len===10?SUPPLIERS.csk10:SUPPLIERS.csk12});
 if(m.topScrews.length)items.push({qty:m.topScrews.length,label:'M3 plain nut (DIN 934) — top plate only',url:SUPPLIERS.nut});
 for(const q of m.labels||[]){
  const size=(q.usableWidth??q.width).toFixed(1)+' × '+(q.usableHeight??q.height).toFixed(1)+' mm';
  if(q.kind==='adhesive')items.push({qty:1,label:q.face+' adhesive label · '+size,url:null,note:'Nominal 0.20 mm shallow pocket. Use the actual calculated sticker size.'});
  if(q.kind==='slot')items.push({qty:1,label:'Front removable card · '+size+' · '+q.cardThickness.toFixed(2)+' mm thick',url:null,note:'Non-printed label; use paper/card or flexible plastic sheet. Nominal guide gap '+q.slotGap.toFixed(2)+' mm. Verify actual thickness and printed fit.'});
 }
 return items;
}
export function bomText(m){return ['BoxMaker non-printed hardware BOM','AI-assisted design and development; verify physical fit and hardware before use.',...hardwareBOM(m).map(x=>x.qty+' × '+x.label+(x.url?' — '+x.url:'')+(x.note?' · '+x.note:'')),m.params.latchStyle==='snap'?'No spring; integral snap flexure.':m.params.springType==='plastic'?'Printed TPU 95A spring: '+m.params.lc+' (not purchased).':m.params.springType==='pen'?'Salvaged spring; verify free return and no coil bind at the measured release stop. No catalogue spring rate assumed.':'Stainless spring alternative: '+SUPPLIERS.stainless].join('\n');}
