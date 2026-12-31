import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {BankClient} from '../backup/client.js?v=1.5.1';
export const c1Identity=id=>(id?.model==='SMK-37 Elite'&&['SMK-37 Elite_19696','SMK-37 Elite_19697'].includes(id.text))||id?.model==='SMK-37 Pro'&&['SMK-37 Pro_19791','SMK-37 Pro_19792','SMK-37 Pro_19793','SMK-37 Pro_19794','SMK-37 Pro_19795','SMK-37 Pro_19796','SMK-37 Pro_19845','SMK-37 Pro_19696','SMK-37 Pro_19697'].includes(id.text);
export async function sendEditBuffer(device,part,patch,track=()=>{}){
 if(!c1Identity(device?.id))throw Error(ui('Connect an SMK-37 Pro/Elite running 1.5.0 / 1.5.1.'));
 if(!Number.isInteger(part)||part<0||part>3||!(patch instanceof Uint8Array)||patch.length!==80)throw Error(ui('Invalid part or patch.'));
 const payload=Uint8Array.of(67,49,69,80,part,...patch);
 // Never retry a lost acknowledgement: the musician may already be editing.
 let sent=false;
 const client=new BankClient({
  send(w){
   if(sent)throw Error(ui('No acknowledgement. Check the part on the keyboard before trying again.'));
   if(w.length!==120||![240,125,83,77,75,66,1,14].every((v,i)=>w[i]===v)||w[10]!==part||w[11]||w[12]||w[13]!==85||w[14]||w.at(-1)!==247)throw Error(ui('Unexpected USB command blocked.'));
   sent=true;return device.link.send(w);
  },
  read:ms=>device.link.read(ms)
 },device.id.text.split('_')[1],device.id.model);
 track(client);client.seq=crypto.getRandomValues(new Uint16Array(1))[0]&16383;
 let ack;
 try{ack=await client.command(14,part,85,payload);}
 catch(e){
  if(e.code===2)throw Error(ui('Keyboard busy. Stop PLAY/REC, release keys and sustain, then wait for silence.'));
  if(e.code===4)throw Error(ui('Keyboard rejected the patch. Check its engine and parameter values.'));
  throw e;
 }
 if(ack.length!==payload.length||!payload.every((v,i)=>ack[i]===v))throw Error(ui('Unexpected reply. Check the keyboard before retrying.'));
}
