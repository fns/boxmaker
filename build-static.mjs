// Build an explicitly allowlisted, browser-only distribution. No bridge or native PHP endpoint.
import {mkdirSync,cpSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url)),dest=join(root,'dist');
if(existsSync(dest))throw new Error('dist/ already exists; move or remove your old build first.');
mkdirSync(dest);
const entries=[
  'index.html','app.mjs','bom.mjs','export.mjs','geometry.mjs','hardware-drawings.mjs',
  'model-config.mjs','plastic.mjs','plates.mjs','style.css','worker.mjs',
  'LICENSE','THIRD_PARTY_NOTICES.md','licenses',
  'node_modules/three/build/three.module.js','node_modules/three/build/three.core.js',
  'node_modules/three/examples/jsm/controls/OrbitControls.js','node_modules/three/LICENSE',
  'node_modules/manifold-3d/manifold.js','node_modules/manifold-3d/manifold.wasm','node_modules/manifold-3d/LICENSE',
  'node_modules/fflate/esm/browser.js','node_modules/fflate/LICENSE'
];
for(const file of entries){const output=join(dest,file);mkdirSync(dirname(output),{recursive:true});cpSync(join(root,file),output,{recursive:true});}
const app=join(dest,'app.mjs'),html=join(dest,'index.html');
writeFileSync(app,readFileSync(app,'utf8').replace('const STATIC_ONLY=false','const STATIC_ONLY=true'));
writeFileSync(html,readFileSync(html,'utf8').replace('id="sendSlicer" class="slicer-button"','id="sendSlicer" hidden style="display:none" class="slicer-button"'));
writeFileSync(join(dest,'.htaccess'),'AddType application/javascript .mjs\nAddType application/wasm .wasm\n');
console.log('Public browser-only build written to dist/. Serve this directory only.');
