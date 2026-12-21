import fs from 'node:fs';
import assert from 'node:assert/strict';
import {readFile,session,fromSession,bytes,patternInfo} from './dist/companion/codec.js';
import {selectSaveTarget} from './dist/companion/library-model.js';
const base=new URL('./dist/companion/',import.meta.url);
for(const name of fs.readdirSync(new URL('included/',base))){
 const data=fs.readFileSync(new URL('included/'+name,base)), file=JSON.parse(data);
 const r=await readFile(new Blob([data]));
 const rows=[{id:'original',name:file.payload.name,file}];
 assert.equal(selectSaveTarget(rows,file.payload.name,file,false),'original');
 assert.equal(selectSaveTarget(rows,file.payload.name,{...file,sha256:'different'},false),null);
 if(r.kind==='project'){
  assert.equal(r.doc.patterns.filter(p=>p.tag&&patternInfo(p).sceneValid).length,16);
  assert.equal(r.doc.presets.length,15);
  const opts={theme:'zoom',tempo:'pattern',defaultData:JSON.parse(fs.readFileSync(new URL('sim-preferences.json',base))).data};
  const sim=fromSession(session(r.doc,{preserveGlobals:true,simPreferences:opts}));
  const g=bytes(r.doc.globals);g[6]=0;
  assert.deepEqual(bytes(sim.globals),g);
  assert.equal(sim.patterns.length,16);assert.equal(sim.simProfiles.map(p=>p&&bytes(p)[11])[0],3);
 }else{assert.equal(r.presets.length,19);assert.equal(r.presets.filter(p=>p.notes).length,1)}
}
class E{children=[];value='';style={setProperty(){}};dataset={};classList={toggle(){},add(){},remove(){}};add(){} append(...c){this.children.push(...c)} replaceChildren(...c){this.children=c}setAttribute(){}querySelector(){return new E} querySelectorAll(){return []}addEventListener(){}focus(){}select(){}showModal(){this.open=true}close(){this.open=false} scrollIntoView(){}}
let els=Object.fromEntries([...fs.readFileSync(new URL('index.html',base),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E]));
Object.assign(global,{window:global,addEventListener(){},Option:E,location:{hash:'#library'},confirm:()=>true,document:{body:new E,getElementById:i=>els[i],querySelectorAll:()=>[],querySelector:()=>new E,createElement:()=>new E,addEventListener(){}},fetch:async f=>new Response(fs.readFileSync(new URL(f,base)))});
await import('./dist/companion/app.js');
const wait=async test=>{for(let i=0;i<100&&!test();i++)await new Promise(r=>setTimeout(r,10));assert.ok(test(),els.status.textContent)};
await wait(()=>els.includedCards.children.length===2);
for(const card of els.includedCards.children)await card.children.at(-1).children[0].onclick();
assert.equal(els.collectionName.value,'Padrini SMK 1');
assert.equal(els.projectTitle.textContent,'Padrini SMK - Patterns and Presets');
assert.match(els.tagPattern.textContent,/Influences 1/);
els.librarySearch.value='Pulse Organ Beat';els.librarySearch.oninput();await wait(()=>els.includedCards.children.length===1);
assert.equal(els.includedCards.children[0].className,'included-project');
console.log('P13 passed: original documents, tags, saved copies, simulator globals, library actions and search');
const source=fs.readFileSync(new URL('app.js',base),'utf8');
assert.doesNotMatch(source+fs.readFileSync(new URL('index.html',base),'utf8'),/\bshare\b|shareDialog|shareBank|navigator\.canShare/i);
let output;const nativeFetchForTest=URL.createObjectURL.bind(URL);let attachment;URL.createObjectURL=b=>{attachment=b;return nativeFetchForTest(b)};
E.prototype.click=function(){output={name:this.download,url:this.href}};
await els.exportCurrentCollection.onclick();
assert.equal(output.name,'Padrini_SMK_1.smkbank');
const exported=await readFile(attachment);
const original=await readFile(new Blob([fs.readFileSync(new URL('included/Padrini_SMK_1.smkbank',base))]));
assert.deepEqual(exported,original);
console.log('P15 passed: no Share, full export round-trip including metadata and notes.');
