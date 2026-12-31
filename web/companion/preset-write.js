import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {ReadSession,recoverRead} from './read-session.js?v=1.5.1';
import {BankClient,expand} from '../backup/client.js?v=1.5.1';
import {crc32,SIZE} from '../backup/bank.js';
import {bytes,fromBank,instrumentCatalog,makeFile,presetPayload} from './codec.js?v=1.5.1';
export const isC3=id=>(id?.model==='SMK-37 Elite'&&['SMK-37 Elite_19696','SMK-37 Elite_19697'].includes(id.text))||id?.model==='SMK-37 Pro'&&['SMK-37 Pro_19793','SMK-37 Pro_19794','SMK-37 Pro_19795','SMK-37 Pro_19796','SMK-37 Pro_19845','SMK-37 Pro_19696','SMK-37 Pro_19697'].includes(id.text);
export function expectedBank(bank,slot,raw){
 if(!Number.isInteger(slot)||slot<0||slot>=99||raw.length!==80)throw Error(ui('Invalid preset or slot.'));
 const out=bank.slice(),offset=0x42000+4096*Math.floor(slot/50),j=slot%50;
 const sector=out.subarray(offset,offset+4096),old=crc32(sector);
 const v=new DataView(sector.buffer,sector.byteOffset,4096);
 if(sector.every(b=>b===255)){
  v.setUint32(0,0x59474e44,true);v.setUint32(4,4056,true);
  sector.fill(0,12,4068);v.setUint32(12,0x50564f42,true);
 }
 if(!sector.subarray(4068).every(b=>b===255))throw Error(ui('Unknown preset sector layout.'));
 sector[16+j]=1;sector.set(raw,68+80*j);
 v.setUint32(8,crc32(sector.subarray(12,4068)),true);
 return {out,old};
}
export function needsRecovery(previous,factory){
 return previous.kind==='user'&&!factory.some(p=>p.data===previous.data);
}
export async function recoveredPreset(row){
 const f=row?.file,p=f?.payload;
 if(f?.kind!=='recovery'||!Number.isInteger(p?.slot)||p.slot<0||p.slot>=99||
    (await makeFile('recovery',p)).sha256!==f.sha256)throw Error(ui('Recovery copy failed verification.'));
 return {...presetPayload(p),recoverySlot:p.slot};
}
// C3 arms one write after checking CRCs for all 70 sectors in order.
// Fetch only preset data. This scratch image is never saved as a full snapshot.
async function readPresets(reader,cancel,progress,verifyOffset){
 const scratch=new Uint8Array(SIZE).fill(255);
 scratch.set(new TextEncoder().encode('SMK37DATASMK16P1'));
 const before=verifyOffset===undefined;
 const check=()=>{if(cancel())throw Error(ui('Save cancelled.'));};
 check();await reader.check();
 if((await reader.state())?.pending)throw Error(ui('Finish the pending restore in Library first.'));
 await reader.command(2);
 try{
  for(let off=0;off<SIZE;off+=4096){
   if(!before&&off!==verifyOffset)continue;
   check();
   if(before)progress(ui('Checking keyboard'),.38*off/SIZE);
   const c=await reader.command(7,off,4096);
   if(c.length!==4)throw Error(ui('Missing checksum.'));
   if(off!==0x42000&&off!==0x43000)continue;
   for(let n=0;n<4096;n+=512){
    check();
    scratch.set(expand(await reader.command(6,off+n,512),512),off+n);
   }
   if(crc32(scratch.subarray(off,off+4096))!==new DataView(c.buffer,c.byteOffset).getUint32(0,true))
    throw Error(ui('Preset sector verification failed.'));
  }
 }finally{await reader.command(4);}
 return scratch;
}
export async function saveOne({device,track=()=>{},source,target,factory,save,load,progress,cancel,writing}){
 if(!isC3(device?.id))throw Error(ui('Single-slot save requires SMK-37 Pro/Elite 1.5.0 / 1.5.1.'));
 const raw=bytes(source.data),slot=target.slot;
 if(!Number.isInteger(slot)||slot<0||slot>98||raw.length!==80||source.engine==='VOICE (legacy)')throw Error(ui('Unsupported preset or destination.'));
 if(source.data===target.data)throw Error(ui('The sounds are identical.'));
 const reader=new ReadSession(device.link,device.id.text.split('_')[1],device.id.model);track(reader);
 const before=await recoverRead(reader,()=>readPresets(reader,cancel,progress),cancel,msg=>progress(msg,null));
 const current=instrumentCatalog(fromBank(before),factory)[slot];
 if(current.kind!==target.kind||current.data!==target.data)throw Error(ui('The slot changed. Read the keyboard again and compare B.'));
 const {out,old}=expectedBank(before,slot,raw);
 const offset=0x42000+4096*Math.floor(slot/50);
 let recovery=null;
 if(needsRecovery(current,factory)){
  progress(ui('Saving the previous preset in Recovery'),.44);
  const file=await makeFile('recovery',{slot,...presetPayload(current)});
  const id=await save(file);
  if(!id)throw Error(ui('Recovery copy was not saved.'));
  const stored=await recoveredPreset(await load(id));
  if(stored.recoverySlot!==slot||stored.data!==current.data)throw Error(ui('Incorrect recovery copy.'));
  recovery=stored.name;
 }
 const payload=Uint8Array.of(67,51,80,83,slot,old,old>>>8,old>>>16,old>>>24,...raw);
 let sent=false;
 const writer=new BankClient({
  send(w){
   if(sent||w.length!==124||w[7]!==18||w[10]!==slot||w[11]||w[12]||w[13]!==89||w[14])throw Error(ui('Repeat or unexpected write blocked.'));
   sent=true;return device.link.send(w);
  },read:ms=>device.link.read(ms)
 },device.id.text.split('_')[1],device.id.model);
 if(cancel()||device.link.lost)throw Error(ui('Cancelled before writing.'));
 track(writer);writer.seq=reader.seq;writing();progress(ui('Saving one preset'),.5);
 let error;
 try{
  const ack=await writer.command(18,slot,89,payload);
  if(ack.length!==89||ack.some((x,i)=>x!==payload[i]))throw Error(ui('Unexpected write reply.'));
 }catch(e){error=e;}
 reader.seq=writer.seq;
 if(error?.code===5)throw Error(ui('Flash operation incomplete. Power cycle the SMK for recovery, then read the keyboard before doing anything else.'));
 if(error?.code===2)throw Error(ui('Keyboard busy. Stop playback and release all keys, pads and sustain.'));
 if(error?.code===4)throw Error(ui('The keyboard refused the preset.'));
 if(error?.code===6)throw Error(ui('The preset sector changed or failed verification. Refresh the keyboard.'));
 progress(ui('Checking the saved slot and its neighbors'),.8);
 const readback=await recoverRead(reader,()=>readPresets(reader,()=>false,progress,offset),()=>false,()=>progress(ui('Reconnecting for verification'),null));
 const sector=readback.subarray(offset,offset+4096);
 if(sector.some((b,i)=>b!==out[offset+i]))throw Error(ui('The saved sector differs from the expected result. Check the keyboard.'));
 const {presets}=fromBank(out);
 return {bank:{presets,source:{model:device.id.model,firmware:device.id.text.split('_')[1]}},recovery};
}
