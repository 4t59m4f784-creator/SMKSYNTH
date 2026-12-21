// Run with the SMKSYNTH tests/backup_server.c executable and build/b2-fixture-bank.bin.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {digest} from './dist/backup/client.js';
import {inventory} from './dist/backup/bank.js';
import {eligible,recoverC2} from './dist/companion/restore.js';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'c2-recovery-')),flash=path.join(dir,'flash.bin');
const target=fs.readFileSync(process.argv[3]);
function server(){
 const proc=spawn(process.argv[2],[flash],{stdio:['pipe','pipe','inherit']});
 const replies=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 const link={close(){},fail:false,commands:[],send(w){
  this.commands.push(w[7]);if(this.fail&&w[7]===9)return false;
  proc.stdin.write(Buffer.from(w.slice(1,-1)).toString('hex')+'\n');return true;
 },async read(){const {value}=await replies.next();return Array.from(Buffer.from(value,'hex'));}};
 return {link,id:{text:'SMK-37 Pro_19792',model:'SMK-37 Pro'},close:()=>new Promise(resolve=>{proc.once('exit',resolve);proc.stdin.end();})};
}
const docs=new Map();
const save=async(name,payload)=>{
 const id=crypto.randomUUID();
 docs.set(id,{id,name,file:{kind:'backup',payload,sha256:payload.sha256}});return id;
};
const load=async id=>structuredClone(docs.get(id));
const row=await load(await save('Original C2',{format:'smksynth-authoring-backup',version:1,layout:'SMK16P1',model:'SMK-37 Pro',firmware:'19792',snapshot:'saved-flash-only',verification:'compressed-read+independent-sector-crc',reason:'manual',sha256:await digest(target),bank:target.toString('base64'),...inventory(Uint8Array.from(target))}));
let device=server(),pending=null,started=0;
const marker={set:s=>pending=s,get:()=>pending,clear:()=>pending=null};
const run=(options={})=>recoverC2({device,row,load,save,marker,progress(){},cancel:()=>false,writing(){started++},confirm:async()=>'RESTAURAR',...options});
try{
 assert(!eligible({...row,file:{...row.file,kind:'collection'}}));
 await assert.rejects(run({device:{id:{model:'SMK-37 Elite'}}}),/C2/);
 await assert.rejects(run({load:async()=>{const x=structuredClone(row);x.file.payload.bank=x.file.payload.bank.slice(0,-8);return x;}}));
 await assert.rejects(run({save:async()=>null}),/not saved/);
 assert.equal(await run({confirm:async()=>''}),'cancelled');
 assert.equal(await run({confirm:async()=>'RESTORE'}),'cancelled');
 const undo=[...docs.values()].at(-1);assert.equal(undo.file.payload.reason,'pre-restore');
 await assert.rejects(run({confirm:async()=>{docs.delete([...docs.keys()].at(-1));return 'RESTAURAR';}}),/original/);
 assert.equal(started,0);assert(!device.link.commands.some(c=>c>=8&&c<=11));
 device.link.fail=true;await assert.rejects(run(),/USB/);assert.equal(pending,row.file.sha256);
 await device.close();device=server();
 const count=docs.size;
 await assert.rejects(run({row:undo}),/same original/);
 assert.equal(await run({confirm:async({resume})=>{assert(resume);return 'RESTAURAR';}}),'complete');
 assert.equal(docs.size,count);assert.equal(pending,null);
 assert.equal(await run(),'complete');assert.equal(started,2);
 await device.close();device=server();
 assert.deepEqual(fs.readFileSync(flash).subarray(0x57000,0x9d000),target);
 assert.equal(await run(),'identical');assert.equal(docs.size,count);
 assert(!device.link.commands.some(c=>c>=8&&c<=11));
 assert.equal(await run({row:undo}),'complete');
 await device.close();device=server();
 assert.deepEqual(fs.readFileSync(flash).subarray(0x57000,0x9d000),Buffer.from(undo.file.payload.bank,'base64'));
 console.log('PASS P16: C2 client to C firmware, no-write checks, failed backups, wrong confirmation, interrupted transfer, wrong target refused, resume, verified completion, reboot, identical bank and rollback.');
 // Run the dialog controller against the same firmware server and a memory Library.
 const {registerHooks}=await import('node:module');
 const base=new URL('./dist/companion/',import.meta.url);
 const html=fs.readFileSync(new URL('index.html',base),'utf8');
 global.testAdapters={load,save,list:async()=>[...docs.values()],device};
 registerHooks({load(url,ctx,next){
  if(url.includes('/companion/storage.js?'))return {format:'module',shortCircuit:true,source:'export const {load:get,save:saveBackup,list}=global.testAdapters;export const categories=async()=>[];'};
  if(url.endsWith('/install/protocol.js'))return {format:'module',shortCircuit:true,source:'export class Updater{async find(){return global.testAdapters.device}}'};
  return next(url,ctx);
 }});
class E{children=[];value='';style={setProperty(){}};dataset={};classList={toggle(){},add(){},remove(){}};add(){} append(...c){this.children.push(...c)} replaceChildren(...c){this.children=c}setAttribute(){}removeAttribute(){}click(){if(!this.disabled)this.onclick()}querySelector(){return new E} querySelectorAll(){return []}addEventListener(){}focus(){}select(){}showModal(){this.open=true}close(){this.open=false} scrollIntoView(){}}
let els=Object.fromEntries([...fs.readFileSync(new URL('index.html',base),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E]));
Object.assign(global,{window:global,addEventListener(){},Option:E,location:{hash:'#library'},confirm:()=>true,document:{body:new E,getElementById:i=>els[i],querySelectorAll:()=>[],querySelector:()=>new E,createElement:()=>new E,addEventListener(){}},fetch:async f=>new Response(fs.readFileSync(new URL(f,base)))});
 global.localStorage={setItem:(_,s)=>marker.set(s),getItem:()=>marker.get(),removeItem:()=>marker.clear()};
 Object.assign(navigator,{requestMIDIAccess:async()=>({inputs:new Map()})});
 await import('./dist/companion/app.js');
 const wait=async test=>{for(let i=0;i<1000&&!test();i++)await new Promise(r=>setTimeout(r,5));assert.ok(test(),els.restoreStatus.textContent)};
 await wait(()=>els.libraryList.children.length>0);
 const buttons=els.libraryList.children[0].children.find(x=>x.children[0]?.textContent==="Original C2").children.at(-1).children;
 buttons.find(e=>e.textContent==='Restore…').click();
 assert(els.recovery.open);assert(els.restoreWrite.disabled);
 const result=els.restoreCheck.onclick();
 await wait(()=>els.restoreConsent.hidden===false);
 els.restorePhrase.value='RESTORE';els.restorePhrase.oninput();assert(els.restoreWrite.disabled);
 els.restorePhrase.value='RESTAURAR';els.restorePhrase.oninput();assert(!els.restoreWrite.disabled);
 els.restoreWrite.click();await result;
 assert.equal(els.restoreTitle.textContent,'Restore verified',els.restoreStatus.textContent);
 console.log('PASS: Library row, C2 check, typed confirmation and verified result (simulated DOM).');
}finally{await device.close();fs.rmSync(dir,{recursive:true,force:true});}
