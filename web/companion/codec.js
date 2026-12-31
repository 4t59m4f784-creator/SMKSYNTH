import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
// Experimental read-only document codec. Never writes to hardware.
import {inventory} from '../backup/bank.js';
import {parseFile} from '../backup/file.js?v=1.5.1';
import {digest} from '../backup/client.js?v=1.5.1';
export const BLOCK=16384, PREFIX=[13416,14448,14460,14476];
export const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
const dv=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
const magic=(a,o=0)=>String.fromCharCode(...a.subarray(o,o+4));
const expect=(b,m)=>{if(!b)throw Error(m);};
export const patchName=p=>new TextDecoder().decode(p.slice(63,73)).replace(/[\x00-\x1f\x7f-\xff]/g,' ').trim()||'INIT';
export function patchEngine(p){return magic(p,74)==='OVE\x01'&&p[79]===(p[78]^165)?p[78]===2?'DRUM-X':p[78]===1?'VOICE (legacy)':'ANALOG':'ANALOG';}
export function patternInfo(r){
 if(!r)return null;
 const p=bytes(r.data),s=bytes(r.scene),v=dv(p);
 return {lengths:Array.from({length:4},(_,i)=>v.getUint16(4+i*8,true)),sceneValid:magic(s)==='PSN2',mixMute: s[356]&15,mixSolo:s[357]&15,mixLevels:Array.from(s.slice(332,336)),bpm:p.length===14476&&magic(p,14460)==='KBD2'&&p[14473]===0xa3&&p[14475]>=40&&p[14475]<=240?p[14475]:null,
 parts:Array.from({length:4},(_,i)=>{const patch=s.slice(12+i*80,92+i*80);return {name:magic(s)==='PSN2'?patchName(patch):'Scene unavailable',engine:magic(s)==='PSN2'?patchEngine(patch):'Unknown'};})};
}
function canonicalPattern(r,slot){
 if(r===null)return null;
 expect(r&&r.slot===slot&&typeof r.data==='string'&&typeof r.scene==='string',ui('Invalid pattern slot'));
 const p=bytes(r.data),s=bytes(r.scene);
 expect(PREFIX.includes(p.length)&&magic(p)==='SEQ4'&&s.length===380,ui('Invalid pattern record'));
 for(let t=0;t<4;t++){const o=4+t*8;expect(dv(p).getUint16(o,true)<=256&&p[o+2]<=6,ui('Invalid sequence length or division'));}
 return {slot,data:b64(p),scene:b64(s),...(typeof r.tag==='string'&&r.tag.trim()?{tag:r.tag.trim().slice(0,32)}:{})};
}
function canonicalPreset(r){expect(r&&typeof r.data==='string',ui('Invalid preset'));const p=bytes(r.data);expect(p.length===80,ui('Invalid patch length'));return {data:b64(p),name:patchName(p),engine:patchEngine(p),...(typeof r.notes==='string'&&r.notes.trim()?{notes:r.notes.trim().slice(0,400)}:{}),category:typeof r.category==='string'?r.category.slice(0,40):'Uncategorized'};}
export function fromBank(bank,name='Backup',source={}){
 bank=Uint8Array.from(bank);const i=inventory(bank),patterns=Array(16).fill(null),presets=[];
 let globals=null;
 for(const r of i.records){
  if(r.type==='pattern')patterns[r.slot]=canonicalPattern(r,r.slot);
  if(r.type==='preset')presets.push({...canonicalPreset(r),slot:r.slot});
  if(r.type==='globals')globals=r.data;
 }
 // Keep both actual valid favorite sector copies for simulation; no write or export to physical flash.
 const favorites=[];for(let j=0;j<2;j++){
  const off=0x44000+j*4096,sec=bank.subarray(off,off+4096),n=dv(sec).getUint32(4,true);
  if(magic(sec)==='DNGY'&&[700,708].includes(n)){
   const candidate=sec.slice(12,12+n);
   // verify separately, allowing the existing inventoried bank to ignore damaged redundant copies.
   if((magic(candidate)==='PFV1'&&n===700||magic(candidate)==='PFV2'&&n===708)&&crc(candidate)===dv(sec).getUint32(8,true)) favorites[j]=b64(candidate);
  }
 }
 return {name,source,patterns,presets,globals,favorites,warnings:i.warnings};
}
import {crc32 as crc} from '../backup/bank.js';
export async function fromBackup(file){
 const parsed=await parseFile(file),j=JSON.parse(await file.text());
 return fromBank(parsed.bank,file.name,{model:j.model,firmware:j.firmware,sha256:parsed.sha});
}
export function fromSession(input,name='Factory demos'){
 const a=new Uint8Array(input),patterns=Array(16).fill(null),presets=[],favorites=[];
 expect([19*BLOCK,21*BLOCK].includes(a.length),ui('Invalid simulator session'));
 for(let i=0;i<16;i++){const o=(i+1)*BLOCK;if(!a[o])continue;const n=dv(a).getUint32(o+4,true),m=dv(a).getUint32(o+8,true);expect(PREFIX.includes(n)&&m===380,ui('Invalid simulator slot'));patterns[i]=canonicalPattern({slot:i,data:b64(a.slice(o+16,o+16+n)),scene:b64(a.slice(o+16+n,o+16+n+m))},i);}
 for(let j=0;j<2;j++){const o=(j+1)*4096;if(!a[o])continue;expect(magic(a,o+4)==='BOVP',ui('Invalid preset sector'));for(let i=0;i<50&&j*50+i<99;i++)if(a[o+8+i])presets.push({...canonicalPreset({data:b64(a.slice(o+60+i*80,o+140+i*80))}),slot:j*50+i});}
 for(let j=0;j<2;j++){const o=(17+j)*BLOCK,n=dv(a).getUint32(o,true);if([700,708].includes(n))favorites[j]=b64(a.slice(o+4,o+4+n));}
 const simProfiles=[];for(let j=0;j<2&&a.length===21*BLOCK;j++){const o=(19+j)*BLOCK,n=dv(a).getUint32(o,true);if(n===1000&&magic(a,o+4)==='SMM1')simProfiles[j]=b64(a.slice(o+4,o+4+n));}
 return {name,source:{model:'SMK-37',firmware:'factory'},patterns,presets,globals:a[0]?b64(a.slice(4,71)):null,favorites,simProfiles,warnings:[]};
}
function settings(doc){
 const g=doc.globals?bytes(doc.globals):new Uint8Array(67);
 if(!doc.globals){g[0]=7;g[2]=120;g[35]=1;}
 expect(g.length===67&&g[0]===7,ui('Unsupported global settings'));return g;
}
function program(a,slot,p){
 expect(Number.isInteger(slot)&&slot>=0&&slot<99,ui('Invalid preset slot'));
 const o=(Math.floor(slot/50)+1)*4096,i=slot%50;
 a[o]=1;a.set([66,79,86,80],o+4);a[o+8+i]=1;a.set(p,o+60+i*80);
}
export function session(doc,{startSlot=0,tempo='master',bpm=null,preset=null,preserveGlobals=false,simPreferences=null,monitorPreview=false}={}){
 const a=new Uint8Array((simPreferences?21:19)*BLOCK),g=settings(doc);
 if(preset){
  // Isolated preview: pure part A, default routing, no imported patterns or favorites.
  g.fill(0);g[0]=7;g[2]=120;g[7]=0;g[12]=100;g[35]=1;
  // Part A send to shared FX; disable fx_keep so the preset's own FX are loaded at boot.
  g[16]=127;g[20]=127;g[24]=127;program(a,0,bytes(preset.data));
 }else{
  expect(Number.isInteger(startSlot)&&startSlot>=0&&startSlot<16,ui('Invalid start slot'));
  g[6]=startSlot;if(!preserveGlobals)g[35]=1; // Internal clock for isolated preview only.
  const saved=patternInfo(doc.patterns[startSlot])?.bpm;
  if(!preserveGlobals&&tempo==='pattern'&&saved)g[2]=saved;
  if(!preserveGlobals&&tempo==='manual'){expect(Number.isInteger(bpm)&&bpm>=40&&bpm<=240,ui('BPM must be 40–240'));g[2]=bpm;}
  for(const r of doc.patterns){if(!r)continue;const p=bytes(r.data),s=bytes(r.scene),o=(r.slot+1)*BLOCK;if(monitorPreview&&magic(s)==='PSN2'){const off=s[357]?(~s[357]&15):s[356]&15;for(let t=0;t<4;t++)if(off&(1<<t))s[332+t]=0;s[356]=s[357]=0;}a[o]=1;dv(a).setUint32(o+4,p.length,true);dv(a).setUint32(o+8,s.length,true);a.set(p,o+16);a.set(s,o+16+p.length);}
  for(const r of doc.presets||[])program(a,r.slot,bytes(r.data));
  for(let j=0;j<2;j++){if(!doc.favorites?.[j])continue;const p=bytes(doc.favorites[j]),o=(17+j)*BLOCK;dv(a).setUint32(o,p.length,true);a.set(p,o+4);}
 }
 if(simPreferences){
  const profiles=validateProfiles(doc.simProfiles||[]),fallback=simPreferences.defaultData;
  for(let j=0;j<2;j++){const src=profiles[j]||(j===0&&!profiles.some(Boolean)?fallback:null);if(!src)continue;const data=bytes(src);
    expect(data.length===1000&&magic(data)==='SMM1',ui('Invalid virtual configuration'));
    data[10]=0x5a;data[11]=(simPreferences.theme==='zoom'?1:0)|(simPreferences.tempo==='pattern'?2:0);
    const o=(19+j)*BLOCK;dv(a).setUint32(o,data.length,true);a.set(data,o+4);
  }
 }
 a[0]=1;a.set(g,4);return a.buffer;
}
export function libraryPresets(doc){
 const out=doc.presets.map(p=>({...p,origin:'User slot '+(p.slot+1)}));
 for(const r of doc.patterns){if(!r||!patternInfo(r).sceneValid)continue;const s=bytes(r.scene);for(let t=0;t<4;t++){const data=b64(s.slice(12+80*t,92+80*t));out.push({...canonicalPreset({data}),origin:'P'+String(r.slot+1).padStart(2,'0')+' · '+String.fromCharCode(65+t)});}}
 return out;
}
const encoder=new TextEncoder();
export async function makeFile(kind,payload){
 const body={format:'smksynth-companion-experimental',version:1,kind,payload};return {...body,sha256:await digest(encoder.encode(JSON.stringify(body)))};
}
export async function readFile(file){
 expect(file.size<=2*1024*1024,ui('File too large'));const j=JSON.parse(await file.text());
 if(j.format==='smksynth-authoring-backup')return {kind:'project',doc:await fromBackup(file)};
 expect(j.format==='smksynth-companion-experimental'&&j.version===1,ui('Unrecognized file'));
 const {format,version,kind,payload}=j,body={format,version,kind,payload};
 expect(await digest(encoder.encode(JSON.stringify(body)))===j.sha256,ui('SHA-256 mismatch'));
 return decodePayload(kind,payload);
}
// Share structural validation with the local working session. Imported files
// still pass the format and SHA-256 checks above before reaching this point.
export function decodePayload(kind,payload){
 if(kind==='project'){
  expect(payload?.patterns?.length===16&&typeof payload.name==='string',ui('Invalid project'));
  const patterns=payload.patterns.map((r,i)=>canonicalPattern(r,i));
  const doc={name:payload.name.slice(0,150),source:payload.source||{},patterns,presets:validatePresets(payload.presets||[]),globals:payload.globals||null,favorites:validateFavorites(payload.favorites||[]),simProfiles:validateProfiles(payload.simProfiles||[]),warnings:[]};
  settings(doc);return {kind,doc};
 }
 if(kind==='preset')return {kind,presets:[canonicalPreset(payload)]};
 if(kind==='collection'){const list=Array.isArray(payload)?payload:payload?.presets;expect(Array.isArray(list)&&list.length<=999,ui('Invalid collection'));return {kind,presets:list.map(canonicalPreset),meta:Array.isArray(payload)?{}:{name:String(payload.name||'').slice(0,120),author:String(payload.author||'').slice(0,120),description:String(payload.description||'').slice(0,500)}};}
 throw Error(ui('Unsupported document type'));
}
function validatePresets(items){
 expect(Array.isArray(items)&&items.length<=99,ui('Invalid preset bank'));const used=new Set();
 return items.map(p=>{expect(Number.isInteger(p.slot)&&p.slot>=0&&p.slot<99&&!used.has(p.slot),ui('Duplicate/invalid preset slot'));used.add(p.slot);return {...canonicalPreset(p),slot:p.slot};});
}
function validateFavorites(items){
 expect(Array.isArray(items)&&items.length<=2,ui('Invalid favorites'));return items.map(r=>{if(!r)return null;const p=bytes(r);expect((p.length===700&&magic(p)==='PFV1')||(p.length===708&&magic(p)==='PFV2'),ui('Invalid favorite sector'));return b64(p);});
}
// Keep original program slots, allocate imported collection entries only in virtual free slots.
export function editorDocument(doc,extras=[]){
 const presets=validatePresets(doc.presets||[]),used=new Set(presets.map(p=>p.slot)),data=new Set(presets.map(p=>p.data));
 for(const p of extras){if(data.has(p.data))continue;let slot=-1;for(let i=70;i<99;i++)if(!used.has(i)){slot=i;break;}if(slot<0)for(let i=0;i<70;i++)if(!used.has(i)){slot=i;break;}
  expect(slot>=0,ui('The virtual bank is full; remove imported sounds before opening the editor.'));used.add(slot);data.add(p.data);presets.push({...canonicalPreset(p),slot});}
 return {...doc,presets};
}
function validateProfiles(items){expect(Array.isArray(items)&&items.length<=2,ui('Invalid simulator profiles'));return items.map(s=>{if(!s)return null;const p=bytes(s);expect(p.length===1000&&magic(p)==='SMM1',ui('Invalid simulator profile'));return b64(p);});}
export function simulatorPreferences(doc){const list=validateProfiles(doc.simProfiles||[]).filter(Boolean).map(bytes);if(!list.length)return null;let p=list[0];for(const q of list)if((dv(q).getUint32(4,true)-dv(p).getUint32(4,true)|0)>0)p=q;
 if(![0x5a,0x5b].includes(p[10])||p[11]>3)return null;
 return {theme:p[11]&1?'zoom':'obervave',tempo:p[11]&2?'pattern':'master'};
}
export function scenePreset(record,part){expect(record&&patternInfo(record).sceneValid&&Number.isInteger(part)&&part>=0&&part<4,ui('Invalid scene part'));return canonicalPreset({data:b64(bytes(record.scene).slice(12+80*part,92+80*part))});}
export const projectPayload=doc=>({name:doc.name,source:doc.source,patterns:doc.patterns,globals:doc.globals,presets:doc.presets||[],favorites:doc.favorites||[],simProfiles:doc.simProfiles||[]});
export const presetPayload=r=>canonicalPreset(r);

export function factoryCatalog(obj){
 expect(obj?.format==='smksynth-factory-patch80'&&obj.version==='1.4.3'&&obj.presets?.length===99,ui('Invalid factory catalog'));
 return obj.presets.map((p,i)=>{expect(p.slot===i,ui('Invalid factory position'));return {...canonicalPreset(p),slot:i,origin:i<70?'Factory':'INIT',kind:i<70?'factory':'init'};});
}
export function instrumentCatalog(doc,factory){
 const user=new Map(doc.presets.map(p=>[p.slot,p]));
 return factory.map(p=>user.has(p.slot)?{...user.get(p.slot),origin:'User override',kind:'user',factoryName:p.name}:{...p});
}
