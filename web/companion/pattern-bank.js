import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
// SMK16P1. Preserve the owner, global settings, programs and favorite sectors
// from the physical device. Input projects can supply only SEQ4 and PSN2.
import {BLOCK,PREFIX,bytes,patternInfo} from './codec.js?v=1.5.1';
import {inventory,crc32,SIZE} from '../backup/bank.js';
import {BankClient,digest} from '../backup/client.js?v=1.5.1';
import {ReadSession} from './read-session.js?v=1.5.1';
import {withVerifiedPatternBackup} from './transfer-safety.js?v=1.5.1';
import {isC3} from './preset-write.js?v=1.5.1';

const START=4096,END=START+16*BLOCK;
const view=a=>new DataView(a.buffer,a.byteOffset,a.length);
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const code=(a,i,n=4)=>String.fromCharCode(...a.subarray(i,i+n));
// C3 obv_params.h PDEF, plus the analog OSC2 override from obv_engine_patch.h.
const limits=[4,127,127,127,4,127,127,48,1,127,127,127,127,127,127,127,5,127,127,127,127,127,127,127,127,127,127,127,5,127,127,2,127,127,127,127,2,2,3,8,127,127,127,127,24,127,127,5,6,4,127,127,127,127,127,6,127,127,127,127,127,127,127];
function validate(p,s,slot){
 const require=(ok,why)=>{if(!ok)throw Error('Pattern '+(slot+1)+' · '+why+ui('. Transfer blocked.'));};
 require(PREFIX.includes(p.length)&&code(p,0)==='SEQ4'&&s.length===380&&code(s,0)==='PSN2',ui('invalid pattern or scene'));
 const d=view(p),mx=view(s);
 if(p.length>=14448)require(code(p,13416)==='DRS1'&&p.subarray(13420,13424).every(n=>n<2),ui('invalid drum data'));
 for(const [off,tag] of [[14448,'KBD1'],[14460,'KBD2']]){
  if(off>=p.length)continue;
  const k=p.subarray(off+4,off+12);
  require(code(p,off)===tag&&k[0]<=2&&k[1]<4&&k[2]<4&&k[1]!==k[2]&&k[3]>0&&k[3]<=127&&Math.abs(d.getInt8(off+8))<=2&&Math.abs(d.getInt8(off+9))<=2&&k[6]<=100&&k[7]<=100,ui('invalid keyboard settings'));
 }
 require(p.length<14476||p[14472]<2,ui('invalid split selection'));
 require(s[369]<4&&s[356]<=15&&s[357]<=15&&s.subarray(332,352).every(x=>x<=127)&&s.subarray(358,369).every((x,j)=>x<=limits[52+j]),ui('invalid mixer or effects'));
 for(let t=0;t<4;t++){
  const o=4+t*8,b=12+t*80,a=s.subarray(b,b+80);
  require(d.getUint16(o,true)<=256&&p[o+2]<7&&p[o+3]<=100&&s[4+t]<99&&s[8+t]<2&&Math.abs(mx.getInt8(352+t))<=64,ui('invalid part ')+(t+1));
  const ove=code(a,74,3)==='OVE',drums=ove&&a[78]===2;
  if(ove)require(a[77]===1&&(drums||a[78]===0)&&a[79]===(a[78]^165),ui('unsupported engine'));
  if(drums)require(a[73]<5||(a[73]>=208&&a[73]<=212),ui('invalid kit'));
  if(code(a,74,2)==='SU')require(a[78]<=100&&a[79]===(109^a[76]^a[77]^a[78]),ui('invalid SUB'));
  const max=i=>i===4&&!drums?3:limits[i];
  require(limits.every((_,i)=>a[i]<=max(i)),ui('invalid sound ')+(t+1));
  for(let j=0;j<256;j++){
   const x=36+(t*256+j)*9;
   require(p[x+7]<=100&&p[x+8]<=127&&!(p[x+6]&124)&&p.subarray(x,x+6).every(n=>n<=127),ui('invalid step'));
  }
  if(code(p,9252)==='AUTO')for(let l=0;l<4;l++){
   const x=9256+(t*4+l)*260,id=p[x];
   if(id!==255)require(id<limits.length&&p.subarray(x+4,x+260).every(v=>v===255||v<=max(id)),ui('invalid automation'));
  }
 }
}
export function packPatterns(patterns){
 if(!Array.isArray(patterns)||patterns.length!==16||!patterns.some(Boolean))throw Error(ui('Choose a non-empty bank with 16 positions.'));
 const data=new Uint8Array(16*BLOCK).fill(255);
 for(let i=0;i<16;i++){
  const r=patterns[i];if(r===null)continue;
  if(r?.slot!==i)throw Error(ui('Wrong pattern position.'));
  const p=bytes(r.data),s=bytes(r.scene);validate(p,s,i);
  const a=data.subarray(i*BLOCK,(i+1)*BLOCK),v=view(a);
  a.set([83,76,79,84]);v.setUint32(4,p.length,true);v.setUint32(8,s.length,true);
  a.set(p,16);a.set(s,16+p.length);v.setUint32(12,crc32(a.subarray(16,16+p.length+s.length)),true);
 }
 return data;
}
export function planBank(original,patterns){
 const next=Uint8Array.from(original),packed=packPatterns(patterns);
 const rows=patterns.map((record,i)=>{
  const off=START+i*BLOCK,old=original.subarray(off,off+BLOCK),candidate=packed.subarray(i*BLOCK,(i+1)*BLOCK);
  const occupied=!old.every(x=>x===255);
  const action=same(old,candidate)?'Same':!record?'Clear':occupied?'Replace':'Add';
  next.set(candidate,off);
  return {slot:i,action,tag:record?.tag||'',occupied:!!record,bpm:record?patternInfo(record).bpm:null};
 });
 inventory(next);
 return {next,rows};
}

// C3 requires acknowledgments for all 70 sectors. Only allow data packets
// for the 64 pattern sectors, even if a protected CRC check fails mid-write.
class PatternWriter extends BankClient{
 async command(cmd,off=0,n=0,payload=null){
  if(cmd===9&&(off<START||off+512>END||off%512||n!==512||payload?.length!==512))
   throw Error(ui('Blocked data outside the pattern bank.'));
  if(cmd===10&&(off<START||off>=END)&&!same(await super.command(7,off,4096),payload))
   throw Error(ui('Protected data changed. Transfer stopped.'));
  return super.command(cmd,off,n,payload);
 }
}
async function reopen(record,load,model){
 const row=await load(record.backupId),p=row?.file?.payload;
 if(row?.file?.kind!=='backup'||p.reason!=='pre-pattern-transfer'||!['19793','19794','19795','19796','19845','19696','19697'].includes(p.firmware)||p.model!==model||(model==='SMK-37 Elite'&&!['19696','19697'].includes(p.firmware))||p.sha256!==record.originalSha||p.sha256!==row.file.sha256)
  throw Error(ui('Original safety backup unavailable.'));
 const original=bytes(p.bank);
 if(original.length!==SIZE||await digest(original)!==record.originalSha)throw Error(ui('Invalid safety backup.'));
 const plan=planBank(original,record.patterns);
 if(await digest(plan.next)!==record.sha)throw Error(ui('Saved transfer does not match the confirmed bank.'));
 return {...plan,original,backupName:row.name};
}
export async function transferBank({device,track=()=>{},patterns,name,load,save,queue,confirm,writing,cancel=()=>false,progress=()=>{}}){
 if(!isC3(device.id))throw Error(ui('Connect one SMK-37 Pro/Elite 1.5.0 / 1.5.1.'));
 const args=[device.link,device.id.text.split('_')[1],device.id.model],reader=new ReadSession(...args);track(reader);
 const check=()=>{if(cancel()||device.link.lost)throw Error(ui('Check interrupted.'));};
 await reader.check();
 const state=await reader.state();
 let record=await queue.get();
 const resume=!!record;
 if(record)await reopen(record,load,device.id.model);
 if(state.pending||state.complete){
  if(!record||(state.valid&&state.sha!==record.sha))throw Error(state.complete?ui('Restart after the previous verified operation.'):ui('Pending transfer. Use the original browser profile and bank or resume the original Library restore.'));
 }
 if(record&&(state.complete||!state.pending)){
  const live=state.complete?await reader.readBank(p=>progress(ui('Verifying transfer'),p),cancel):await reader.export(p=>progress(ui('Checking keyboard'),p),cancel);
  const sha=await digest(live);
  if(sha!==record.sha&&(state.complete||sha!==record.originalSha))throw Error(ui('Connect the original keyboard to check the pending transfer.'));
  await queue.clear();
  if(sha!==record.sha)throw Error(ui('No changes were written. Start a new transfer.'));
  return {restart:state.complete,verified:true};
 }
 if(!record){
  patterns=structuredClone(patterns);packPatterns(patterns);
  const backup=await withVerifiedPatternBackup({client:reader,save,load,cancel,progress});
  const {next}=planBank(bytes(backup.file.bank),patterns);
  const sha=await digest(next);
  if(sha===backup.file.sha256)return {identical:true};
  record={backupId:backup.id,originalSha:backup.file.sha256,sha,patterns,name};
 }
 const preview=await reopen(record,load,device.id.model);
 check();
 if(await confirm({...record,rows:preview.rows,backupName:preview.backupName,resume})!=='PATTERNS')return {cancelled:true,resume};
 check();
 const {original,next}=await reopen(record,load,device.id.model);
 progress(ui('Checking for changes'),null);
 if(!resume)await reader.command(2);
 try{
  for(let off=0;off<SIZE;off+=4096){
   check();
   if(resume&&state.valid&&off>=START&&off<END)continue;
   const c=await reader.command(7,off,4096);
   if(c.length!==4||view(c).getUint32(0,true)!==crc32(original.subarray(off,off+4096)))
    throw Error(ui('Keyboard changed since backup. Transfer blocked.'));
  }
 }finally{if(!resume)await reader.command(4);}
 check();
 if(!resume){
  await queue.save(record);
  const stored=await queue.get();
  if(stored?.sha!==record.sha||stored.backupId!==record.backupId)throw Error(ui('Cannot save transfer for recovery.'));
  await reopen(stored,load,device.id.model);
 }
 check();
 writing();
 const writer=new PatternWriter(...args);track(writer);writer.seq=reader.seq;
 await writer.restore(next,record.sha,p=>progress(p<=.7?ui('Saving patterns'):ui('Verifying keyboard'),p));
 const end=await writer.state();
 if(!end.valid||!end.complete||end.sha!==record.sha||end.marks.some(Boolean))throw Error(ui('Completion not confirmed. Resume to check.'));
 await queue.clear();
 return {restart:true,verified:true};
}
