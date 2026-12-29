const mod=import('./geometry.mjs?v=2.11');
self.onmessage=async e=>{const {request,params}=e.data;try{const {generate}=await mod;const model=generate(params,true),buffers=[...model.parts,...model.coupons,...model.section].flatMap(p=>[p.vertices.buffer,p.indices.buffer]);self.postMessage({request,model},[...new Set(buffers)]);}catch(err){self.postMessage({request,error:err.message});}};
mod.then(()=>self.postMessage({ready:true})).catch(e=>self.postMessage({error:e.message}));
