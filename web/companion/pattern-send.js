import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {BankClient} from '../backup/client.js?v=1.5.1';
import {crc32} from '../backup/bank.js';
import {PREFIX,bytes,patternInfo} from './codec.js?v=1.5.1';
export const c2Identity=id=>(id?.model==='SMK-37 Elite'&&['SMK-37 Elite_19696','SMK-37 Elite_19697'].includes(id.text))||id?.model==='SMK-37 Pro'&&['SMK-37 Pro_19792','SMK-37 Pro_19793','SMK-37 Pro_19794','SMK-37 Pro_19795','SMK-37 Pro_19796','SMK-37 Pro_19845','SMK-37 Pro_19696','SMK-37 Pro_19697'].includes(id.text);
function connect(d,track){
 if(!c2Identity(d?.id))throw Error(ui('Pattern transfer requires SMK-37 Pro/Elite 1.5.0 / 1.5.1.'));
 let applied=false;
 const client=new BankClient({
  send(w){
   const n=w[13]+128*w[14],cmd=w[7];
   if(![240,125,83,77,75,66,1].every((x,i)=>x===w[i])||w.at(-1)!==247||
      !([15,16,17].includes(cmd))||w.length!==(n?22+Math.ceil(n*8/7):17)||
      (cmd===15?n!==0:cmd===16?n<=20||n>512:n!==20))throw Error(ui('Unexpected command blocked.'));
   if(applied)throw Error(ui('No confirmation. Check the flashing pad before retrying.'));
   applied=cmd===17;
   return d.link.send(w);
  },read:ms=>d.link.read(Math.min(ms,1100))
 },d.id.text.split('_')[1],d.id.model);
 track(client);client.seq=crypto.getRandomValues(new Uint16Array(1))[0]&16383;
 return async(cmd,offset=0,p=null)=>{
  try{return await client.command(cmd,offset,p?.length||0,p);}
  catch(e){
   if(e.code===2)throw Error(ui('SMK busy. Stop PLAY/REC, finish saves and release all keys, pads and sustain.'));
   if(e.code===4)throw Error(ui('The keyboard rejected this pattern. Check its data and engine.'));
   if(e.code===3)throw Error(ui('Transfer expired. Reconnect and try again.'));
   if(!e.code&&!applied)throw Error(ui('USB transfer interrupted. Wait five seconds before retrying.'));
   throw e;
  }
 };
}
export async function patternSlots(d,track=()=>{}){
 const a=await connect(d,track)(15);
 if(a.length!==4||a[2]||a[3])throw Error(ui('Invalid pattern inventory.'));
 return a[0]+256*a[1];
}
export async function sendPattern(d,record,slot,mask,progress=()=>{},track=()=>{}){
 if(!Number.isInteger(slot)||slot<0||slot>=16)throw Error(ui('Choose a destination pad.'));
 const p=bytes(record.data),s=bytes(record.scene);
 if(!PREFIX.includes(p.length)||s.length!==380||!patternInfo(record).sceneValid||patternInfo(record).parts.some(t=>t.engine==='VOICE (legacy)'))throw Error(ui('Unsupported pattern.'));
 if(await patternSlots(d,track)!==mask)throw Error(ui('The slot list changed. Refresh the pads and select again.'));
 const command=connect(d,track),all=new Uint8Array(p.length+s.length);all.set(p);all.set(s,p.length);
 const h=new Uint8Array(20),v=new DataView(h.buffer);
 h.set([67,50,80,84,slot]);v.setUint16(6,p.length,true);
 v.setUint32(8,crc32(p),true);v.setUint32(12,crc32(s),true);crypto.getRandomValues(h.subarray(16,18));
 async function packet(cmd,off,chunk){
  v.setUint16(18,off,true);const body=Uint8Array.of(...h,...chunk);
  const ack=await command(cmd,off,body);
  v.setUint16(18,off+chunk.length,true);
  if(ack.length!==20||!h.every((x,i)=>ack[i]===x))throw Error(ui('Unexpected acknowledgement. Check the keyboard.'));
 }
 for(let i=0;i<all.length;i+=492){
  const chunk=all.subarray(i,i+492);await packet(16,i,chunk);progress((i+chunk.length)/(all.length+1));
 }
 await packet(17,all.length,[]);progress(1);
}
