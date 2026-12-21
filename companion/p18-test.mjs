import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'c3-save-')),flash=path.join(dir,'flash.bin');
function server(){
 const proc=spawn(process.argv[2],[flash],{stdio:['pipe','pipe','inherit']});
 const replies=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 const link={close(){},fail:false,commands:[],send(w){
  this.commands.push(w[7]);if(w[7]===6){const off=w[10]|w[11]<<7|w[12]<<14;assert(off>=0x42000&&off<0x44000);}this.last=w[7];if(this.fail&&w[7]===9)return false;
  proc.stdin.write(Buffer.from(w.slice(1,-1)).toString('hex')+'\n');return true;
 },async read(){const {value}=await replies.next();if(this.last===18&&this.drop)return null;return Array.from(Buffer.from(value,'hex'));}};
 return {link,id:{text:'SMK-37 Pro_19793',model:'SMK-37 Pro'},close:()=>new Promise(resolve=>{proc.once('exit',resolve);proc.stdin.end();})};
}
const docs=new Map();
const save=async file=>{
 assert.equal(file.kind,'recovery');const id='recovery:'+file.sha256;
 docs.set(id,{id,name:file.payload.name,file,updatedAt:Date.now()});return id;
};
const load=async id=>structuredClone(docs.get(id));
import {saveOne,needsRecovery,recoveredPreset} from './dist/companion/preset-write.js';
import {factoryCatalog,fromBank,instrumentCatalog,readFile} from './dist/companion/codec.js';
const factory=factoryCatalog(JSON.parse(fs.readFileSync('dist/companion/factory-presets.json')));
const sounds=(await readFile(new Blob([fs.readFileSync('dist/companion/included/Padrini_SMK_1.smkbank')]))).presets;
let device=server(),bank={presets:[]},count=0;
const write=(slot,source,opts={})=>saveOne({device,source,target:instrumentCatalog(bank,factory)[slot],factory,save,load,progress(){},cancel:()=>false,writing(){count++},...opts});
try{
 await assert.rejects(write(70,sounds[0],{device:{id:{text:'SMK-37 Pro_19792',model:'SMK-37 Pro'}}}),/requires/);

 await assert.rejects(write(70,sounds[0],{cancel:()=>true}),/cancelled/);
 await assert.rejects(write(70,sounds[0],{target:{...factory[70],kind:'user'}}),/changed/);
 assert.equal(count,0);
 for(const slot of [70,0,49,50,98,70,69,71,72]){
  const sound=sounds[count];device.link.drop=slot===50;
  const r=await write(slot,sound);
  bank=r.bank;assert.equal(bank.presets.find(p=>p.slot===slot).data,sound.data);
  assert.equal(device.link.commands.filter(n=>n===18).length,count);
  assert(!device.link.commands.some(n=>n>=8&&n<=11));
  console.log('Verified',slot+1,sound.name);
 }
 const same=bank.presets[0];await assert.rejects(write(same.slot,same),/identical/);
 assert.equal(docs.size,1);
 const original=await recoveredPreset([...docs.values()][0]);
 assert.equal(original.recoverySlot,70);
 assert.equal(original.data,sounds[0].data);
 const index=count;
 await assert.rejects(write(70,original,{save:async()=>null}),/not saved/);
 await assert.rejects(write(70,original,{load:async()=>null}),/verification/);
 assert.equal(index,count);
 const saved=await write(70,original);bank=saved.bank;
 assert.equal(bank.presets.find(p=>p.slot===70).data,original.data);
 assert.equal(docs.size,2);
 bank=(await write(70,sounds[5])).bank;
 assert.equal(docs.size,2);
 assert.equal(needsRecovery({...factory[0],kind:'user'},factory),false);
 assert.equal(needsRecovery({...factory[74],kind:'user'},factory),false);
 assert.equal(needsRecovery({...sounds[5],name:'INIT',kind:'user'},factory),true);
 assert.equal(device.link.commands.filter(n=>n===6).length,24*count+32+16);
 console.log('P18 PASS: original INIT/factory, user at slot 71, blocked save on storage failure, recovery, dedup, preset-only reads');
 await device.close();device=server();
 const marker={get:()=>null};
 // Run the dialog controller against the same firmware server and a memory Library.
 const {registerHooks}=await import('node:module');
 const base=new URL('./dist/companion/',import.meta.url);
 const html=fs.readFileSync(new URL('index.html',base),'utf8');
 global.testAdapters={load,save,list:async()=>[...docs.values()],device};
 registerHooks({load(url,ctx,next){
  if(url.includes('/companion/storage.js?'))return {format:'module',shortCircuit:true,source:'export const {load:get,save:saveRecovery,list}=global.testAdapters;export const categories=async()=>[];'};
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
 const wait=async test=>{for(let i=0;i<1000&&!test();i++)await new Promise(r=>setTimeout(r,5));assert.ok(test(),els.restoreStatus.textContent)};
 await wait(()=>els.libraryList.children.length>0);
 const prior=fromBank(new Uint8Array(fs.readFileSync(flash).subarray(0x57000,0x9d000)),'USB saved bank',{model:device.id.model,firmware:'19793'});
 app.banks.synth={doc:structuredClone(prior),time:'10:00',changed:false};app.showBank(sounds[0],null);assert(els.writeOne.disabled);
 app.showBank(sounds[0],{bank:prior,time:'10:00'});app.chooseSlot(94);assert(!els.writeOne.disabled);
 els.writeOne.click();assert(els.oneDialog.open);assert.match(els.oneTitle.textContent,/95/);
 await els.oneConfirm.onclick();
 assert.equal(els.oneTitle.textContent,'Slot 95 saved and verified',els.oneInfo.textContent);
 assert.equal(app.banks.synth.doc.presets.find(p=>p.slot===94).data,sounds[0].data);
 assert(els.writeOne.disabled);
 assert.equal(docs.size,2);
 els.oneCancel.click();
 const rec=els.libraryList.children[1];
 const recover=rec.children[2].children.at(-1).children[0];
 await recover.onclick();
 assert.equal(els.writeOne.textContent,'Save A to slot 71…');
 assert(!els.writeOne.disabled);
 console.log('PASS P18 dialog, slot 95 and My Synth, Recovery A/B preselected slot 71');
}finally{await device.close();fs.rmSync(dir,{recursive:true,force:true});}
