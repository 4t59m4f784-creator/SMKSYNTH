import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {recoverRead} from './read-session.js?v=1.5.1';
import {SIZE,crc32} from '../backup/bank.js';
import {expand} from '../backup/client.js?v=1.5.1';
import {fromBank} from './codec.js?v=1.5.1';
const sector=4096;
// Only for display and audition. Backups always use BankClient.export independently.
const known=new Map();
function remember(data){known.set(crc32(data),data.slice());}
remember(new Uint8Array(sector));remember(new Uint8Array(sector).fill(255));
export function seedVerifiedBank(bank){
 if(bank.length!==SIZE)return;
 for(let off=0;off<SIZE;off+=sector)remember(bank.subarray(off,off+sector));
 while(known.size>210)known.delete(known.keys().next().value);
}
export async function readPreview(client,presetsOnly,report,cancel){
 const verified=new Map();
 return recoverRead(client,()=>acquire(client,presetsOnly,report,cancel,verified),cancel,msg=>report(null,msg));
}
async function acquire(client,presetsOnly,report,cancel,verified){
 const source={model:client.model,firmware:client.firmware};
 if(client.firmware==='19614'){
  const raw=await client.export(p=>report(p,ui('Reading legacy bank')),cancel);
  return {raw,doc:fromBank(raw,'USB saved bank',source)};
 }
 const data=new Uint8Array(SIZE).fill(255);
 const offsets=presetsOnly?[0x42000,0x43000]:Array.from({length:SIZE/sector},(_,i)=>i*sector);
 const check=()=>{if(cancel())throw Error(ui('Read cancelled.'));};
 let reused=0;
 check();await client.command(2);
 try{
  for(const [i,off] of offsets.entries()){
   check();const label=(presetsOnly?'Preset sector ':'Sector ')+(i+1)+' / '+offsets.length;
   report(i/offsets.length,'Checking · '+label);
   const c=await client.command(7,off,sector);
   if(c.length!==4)throw Error(ui('Incomplete sector checksum.'));
   const expected=new DataView(c.buffer,c.byteOffset).getUint32(0,true);
   const prior=verified.get(off);
   const cached=prior&&crc32(prior)===expected?prior:known.get(expected);
   if(!presetsOnly&&cached&&crc32(cached)===expected){data.set(cached,off);reused++;continue;}
   for(let j=0;j<sector;j+=512){
    check();data.set(expand(await client.command(6,off+j,512),512),off+j);
    report((i+(j+512)/sector)/offsets.length,'Reading · '+label);
   }
   if(crc32(data.subarray(off,off+sector))!==expected)throw Error(ui('Sector mismatch. Read again.'));
   verified.set(off,data.slice(off,off+sector));
  }
  check();
 }finally{await client.command(4).catch(()=>{});}
 if(presetsOnly){
  // Feed only the two verified preset sectors into the existing parser. Never expose
  // the scratch container as an instrument bank, backup or project.
  data.set(new TextEncoder().encode('SMK37DATASMK16P1'));
  const {presets}=fromBank(data);
  return {doc:{presets,source},reused};
 }
 const doc=fromBank(data,'USB saved bank',source);
 seedVerifiedBank(data);return {raw:data,doc,reused};
}
