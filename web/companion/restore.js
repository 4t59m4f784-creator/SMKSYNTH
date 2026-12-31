import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
// Full recovery only. No path from a project, collection, or edited session.
import {BankClient,digest} from '../backup/client.js?v=1.5.1';
import {parseFile} from '../backup/file.js?v=1.5.1';
import {crc32} from '../backup/bank.js';
import {ReadSession} from './read-session.js?v=1.5.1';
import {withVerifiedPatternBackup} from './transfer-safety.js?v=1.5.1';
const model='SMK-37 Pro',supported=['19792','19793','19794','19795','19796','19845','19696','19697'];
export const isC2=id=>(id?.model==='SMK-37 Elite'&&['SMK-37 Elite_19696','SMK-37 Elite_19697'].includes(id.text))||id?.model===model&&supported.some(v=>id.text===model+'_'+v);
export function eligible(row){
 const p=row?.file?.payload;
 return row?.file?.kind==='backup'&&((p?.model===model&&supported.includes(p.firmware))||(p?.model==='SMK-37 Elite'&&['19696','19697'].includes(p.firmware)))&&p.snapshot==='saved-flash-only'
  &&p.verification==='compressed-read+independent-sector-crc'&&['pre-pattern-transfer','pre-restore','manual','pre-preset'].includes(p.reason)
  &&p.sha256===row.file.sha256;
}
async function validate(row,sha,deviceModel){
 if(!eligible(row)||row.file.payload.model!==deviceModel||row.file.sha256!==sha)throw Error(ui('Choose the original 1.5.0 / 1.5.1 safety backup from this Library.'));
 const raw=JSON.stringify(row.file.payload);
 const result=await parseFile({size:new TextEncoder().encode(raw).length,text:async()=>raw,name:row.name});
 if(result.sha!==sha)throw Error(ui('Backup changed. Start again.'));
 return result;
}
async function unchanged(reader,bank){
 await reader.command(2);
 try{
  for(let off=0;off<bank.length;off+=4096){
   const v=await reader.command(7,off,4096);
   if(v.length!==4||new DataView(v.buffer,v.byteOffset).getUint32(0,true)!==crc32(bank.subarray(off,off+4096)))
    throw Error(ui('The keyboard changed after backup. Check it again.'));
  }
 }finally{await reader.command(4);}
}
export async function recoverC2({device,track=()=>{},row,load,save,marker,progress,confirm,writing,cancel}){
 if(!isC2(device.id))throw Error(ui('This operation requires SMK-37 Pro/Elite 1.5.0 / 1.5.1.'));
 const model=device.id.model,firmware=device.id.text.split('_')[1],sha=row.file.sha256;
 const target=await validate(await load(row.id),sha,model);
 const read=new ReadSession(device.link,firmware,model);track(read);
 await read.check();
 const state=await read.state();
 const check=()=>{if(cancel()||device.link.lost)throw Error(ui('Check interrupted.'));};
 check();
 if(state.complete){
  if(!state.valid||state.sha!==sha)throw Error(ui('A different restore finished. Check the original backup before restarting.'));
  const actual=await read.readBank(p=>progress(ui('Verifying completed restore'),p),cancel);
  if(await digest(actual)!==sha)throw Error(ui('Readback mismatch. Keep the keyboard connected.'));
  marker.clear();return 'complete';
 }
 let safety=null;
 if(state.pending){
  // A torn header cannot identify the file. Only allow the locally recorded attempt.
  if((state.valid?state.sha:marker.get())!==sha)throw Error(ui('Recovery pending. Choose the same original backup')+(state.valid?' · SHA-256 '+state.sha.slice(0,16):ui(' in the original browser'))+ui('. Do not reinstall firmware.'));
 }else{
  safety=await withVerifiedPatternBackup({client:read,save,load,cancel,progress,reason:'pre-restore',skipIfSame:sha});
  check();
  if(safety.identical){marker.clear();return 'identical';}
 }
 check();
 const phrase=await confirm({index:target.index,sha,resume:state.pending,safety:safety?.name});
 if(phrase!=='RESTAURAR')return 'cancelled';
 check();
 progress(ui('Checking the saved copies and keyboard again'),null);
 await validate(await load(row.id),sha,model);
 await read.check();
 const last=await read.state();
 if(last.complete||last.pending!==state.pending||last.valid!==state.valid||last.sha!==state.sha)
  throw Error(ui('Device state changed. Start again.'));
 if(safety){
  const before=await validate(await load(safety.id),safety.file.sha256,model);
  await unchanged(read,before.bank);
 }
 check();
 marker.set(sha);
 if(marker.get()!==sha)throw Error(ui('Recovery reference could not be saved.'));
 const writer=new BankClient(device.link,firmware,model);
 track(writer);writer.seq=read.seq;
 writing();
 await writer.restore(target.bank,sha,p=>progress(p<=.7?ui('Restoring saved data'):ui('Reading back the entire bank'),p));
 const end=await writer.state();
 // C2 stays latched until restart. Complete takes precedence over pending.
 if(!end.complete||!end.valid||end.sha!==sha||end.marks.some(Boolean))throw Error(ui('Completion not confirmed.'));
 marker.clear();
 return 'complete';
}
