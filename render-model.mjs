import {generate} from './geometry.mjs?v=2.15';
let raw='';for await(const chunk of process.stdin){raw+=chunk;if(raw.length>12000)throw Error('Request too large');}
try{
 const started=performance.now(),p=JSON.parse(raw),model=generate(p,true);
 const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
 for(const part of [...model.parts,...model.coupons,...model.section]){part.vertices=encode(part.vertices);part.indices=encode(part.indices);}
 process.stdout.write(JSON.stringify({model,renderMs:Math.round(performance.now()-started)}));
}catch(err){process.stdout.write(JSON.stringify({error:err.message}));}
