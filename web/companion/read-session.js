import {ui} from './language.js?v=1.5.0';
// SPDX-License-Identifier: GPL-3.0-only
import {BankClient} from '../backup/client.js?v=1.5.0';
const allowed=new Set([1,2,3,4,5,6,7,12]);
// B2 expires after 5000 ms of silence. Keep even two lost replies below
// that interval. The original restore and installer clients are untouched.
export class ReadSession extends BankClient {
 constructor(port,firmware,model){
  super({
   send(msg){
    if(![240,125,83,77,75,66,1].every((v,i)=>msg[i]===v)||!allowed.has(msg[7])||msg.length!==17||msg[16]!==247)throw Error(ui('Non-read command refused'));
    return port.send(msg);
   },
   read(ms){return port.read(Math.min(ms,1200));}
  },firmware,model);
  // Avoid matching late replies from the page before a reload.
  this.seq=crypto.getRandomValues(new Uint16Array(1))[0]&16383;
  this.stats.reopens=0;this.stats.interruptions=[];
 }
 async command(cmd,off=0,n=0,payload=null){
  if(!allowed.has(cmd)||payload!==null)throw Error(ui('Non-read command refused'));
  const t=performance.now();
  try{return await super.command(cmd,off,n);}
  catch(e){
   if([3,6,7].includes(cmd)){
    const timeout=e.message.startsWith('Sem resposta válida.');
    if(timeout)e.message='No valid USB response.';
    if(timeout||e.code===3){
     e.readInterrupted=true;
     this.stats.interruption='CMD '+cmd+' · sector '+(1+Math.floor(off/4096))+' · '+Math.round(performance.now()-t)+' ms · '+(timeout?'timeout':'expired');
     this.stats.interruptions.push(this.stats.interruption);
    }
   }
   throw e;
  }
 }
}
// Call only around acquisition. A safety backup restarts from byte zero;
// no retry can repeat a Library save or a future hardware write.
export async function recoverRead(client,read,cancel,notify){
 for(let attempt=0;;attempt++){
  if(cancel())throw Error(ui('Read cancelled.'));
  try{return await read();}
  catch(e){
   if(cancel())throw Error(ui('Read cancelled.'));
   if(!e.readInterrupted||attempt>=2)throw e;
   client.stats.reopens++;
   notify('Reconnecting USB · '+(attempt+1)+'/2 · rechecking data');
   await new Promise(resolve=>setTimeout(resolve,250));
   if(cancel())throw Error(ui('Read cancelled.'));
   await client.check();
   if((await client.state())?.pending)throw Error(ui('Restore pending. Resume the same backup in Library.'));
  }
 }
}
