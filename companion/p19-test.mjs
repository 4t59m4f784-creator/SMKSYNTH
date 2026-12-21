// Run with the SMKSYNTH tests/backup_server.c executable and build/b2-fixture-bank.bin.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {digest} from './dist/backup/client.js';
import {inventory} from './dist/backup/bank.js';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'c3-patterns-')),flash=path.join(dir,'flash.bin');
const target=fs.readFileSync(process.argv[3]);
function server(){
 const proc=spawn(process.argv[2],[flash],{stdio:['pipe','pipe','inherit']});
 const replies=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 const link={close(){},fail:false,commands:[],send(w){
  this.commands.push(w[7]);if(w[7]===9){const off=w[10]|w[11]<<7|w[12]<<14;assert(off>=4096&&off+512<=0x41000);if(this.fail&&--this.fail<=0){this.fail=1;return false;}}
  proc.stdin.write(Buffer.from(w.slice(1,-1)).toString('hex')+'\n');return true;
 },async read(){const {value}=await replies.next();return Array.from(Buffer.from(value,'hex'));}};
 return {link,id:{text:'SMK-37 Pro_19793',model:'SMK-37 Pro'},close:()=>new Promise(resolve=>{proc.once('exit',resolve);proc.stdin.end();})};
}
const docs=new Map();
const save=async(name,payload)=>{
 const id=crypto.randomUUID();
 docs.set(id,{id,name,file:{kind:'backup',payload,sha256:payload.sha256}});return id;
};
const load=async id=>structuredClone(docs.get(id));
import {transferBank,planBank} from './dist/companion/pattern-bank.js';
import {fromSession} from './dist/companion/codec.js';
const full=JSON.parse(fs.readFileSync('./dist/companion/included/Padrini_SMK_-_Patterns_and_Presets.smkproject')).payload.patterns;
const demo=fromSession(fs.readFileSync('./dist/simulator/factory-session.bin')).patterns;
const image=Buffer.alloc(0x100000,255);target.copy(image,0x57000);fs.writeFileSync(flash,image);
let device=server(),pending,preview;
const queue={get:async()=>structuredClone(pending),save:async r=>pending=structuredClone(r),clear:async()=>pending=null};
const run=(options={})=>transferBank({device,load,save,queue,patterns:full,name:'Test',confirm:async info=>{preview=info;return 'PATTERNS'},writing(){},...options});
async function reboot(patterns){
 await device.close();device=null;
 const actual=fs.readFileSync(flash).subarray(0x57000,0x9d000);
 assert(actual.subarray(0,4096).equals(target.subarray(0,4096)));
 assert(actual.subarray(0x41000).equals(target.subarray(0x41000)));
 assert(actual.equals(planBank(Uint8Array.from(target),patterns).next));
 device=server();
}
try{
 await assert.rejects(run({patterns:Array(16).fill(null)}));
 await assert.rejects(run({patterns:[{...full[0],scene:''},...full.slice(1)]}));
 await assert.rejects(run({save:async()=>null}));
 assert((await run({confirm:async()=>''})).cancelled);
 assert(!device.link.commands.includes(8));
 assert((await run()).verified);assert.equal(preview.rows.length,16);assert(!pending);
 await reboot(full);
 assert((await run({patterns:full.map(r=>({...r,tag:'Local only'}))})).identical);
 assert(!device.link.commands.includes(8));
 device.link.fail=14;
 await assert.rejects(run({patterns:demo}));assert(pending);
 const count=docs.size;assert.equal(preview.rows.filter(r=>r.action==='Clear').length,11);
 await device.close();device=server();
 const saved=pending.sha;pending.sha='0'.repeat(64);await assert.rejects(run());pending.sha=saved;
 assert(!device.link.commands.includes(8));
 assert((await run()).verified);assert(preview.resume);assert(!pending);assert.equal(docs.size,count);
 await reboot(demo);
 console.log('PASS P19 C3 · backup gate, cancel, malformed, 16 pads, no-op, interrupted 5 pads, resume, protected data');
 const marker={get:()=>null};
 // Run the dialog controller against the same firmware server and a memory Library.
 const {registerHooks}=await import('node:module');
 const base=new URL('./dist/companion/',import.meta.url);
 const html=fs.readFileSync(new URL('index.html',base),'utf8');
 global.testAdapters={load,save,queue,list:async()=>[...docs.values()],device};
 registerHooks({load(url,ctx,next){
  if(url.includes('/companion/storage.js?'))return {format:'module',shortCircuit:true,source:'export const {load:get,save:saveBackup,queue:patternQueue,list}=global.testAdapters;export const categories=async()=>[];'};
  if(url.endsWith('/install/protocol.js'))return {format:'module',shortCircuit:true,source:'export class Updater{async find(){return global.testAdapters.device}}'};
  if(url.endsWith('/companion/app.js'))return {...next(url,ctx),source:fs.readFileSync(new URL(url),'utf8')+'\nexport {showBank, chooseSlot, banks};'};
  return next(url,ctx);
 }});
class E{children=[];value='';style={setProperty(){}};dataset={};classList={toggle(){},add(){},remove(){}};add(){} append(...c){this.children.push(...c)} replaceChildren(...c){this.children=c}setAttribute(){}removeAttribute(){}click(){if(!this.disabled)this.onclick()}querySelector(){return new E} querySelectorAll(){return []}addEventListener(){}focus(){}select(){}showModal(){this.open=true}close(){this.open=false} scrollIntoView(){}}
let els=Object.fromEntries([...fs.readFileSync(new URL('index.html',base),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E]));
Object.assign(global,{window:global,addEventListener(){},Option:E,location:{hash:'#library'},confirm:()=>true,document:{body:new E,getElementById:i=>els[i],querySelectorAll:()=>[],querySelector:()=>new E,createElement:()=>new E,addEventListener(){}},fetch:async f=>new Response(fs.readFileSync(new URL(f,base)))});
 global.localStorage={setItem:(_,s)=>marker.set(s),getItem:()=>marker.get(),removeItem:()=>marker.clear()};
 Object.assign(navigator,{requestMIDIAccess:async()=>({inputs:new Map()})});
 const app=await import('./dist/companion/app.js');
 const wait=async test=>{for(let i=0;i<1000&&!test();i++)await new Promise(r=>setTimeout(r,5));assert.ok(test(),els.bankInfo.textContent)};
 await wait(()=>els.libraryList.children.length>0);

 await wait(()=>els.patternsProject.title);
 await els.sendBank.onclick();assert(els.bankDialog.open);
 await els.bankProceed.onclick();
 assert.equal(els.bankHeading.textContent,'Already in sync',els.bankInfo.textContent);
 els.bankExit.click();
 await reboot(demo);
 global.testAdapters.device=device;
 const patterns=app.banks.project.doc.patterns;
 patterns.splice(0,16,...full);
 await els.sendBank.onclick();
 const job=els.bankProceed.onclick();
 await wait(()=>els.bankGrid.children.length===16);
 assert(els.bankProceed.disabled);
 els.bankPhrase.value='PATTERNS';els.bankPhrase.oninput();els.bankProceed.click();
 await job;
 assert.equal(els.bankHeading.textContent,'Pattern bank verified',els.bankInfo.textContent);
 assert(!els.bankExit.disabled);assert(!pending);
 await reboot(full);
 console.log('PASS P19 dialog and confirmation');
}finally{await device?.close();fs.rmSync(dir,{recursive:true,force:true});}
