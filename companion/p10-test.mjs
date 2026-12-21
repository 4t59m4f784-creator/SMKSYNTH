import {sendPattern,patternSlots} from './dist/companion/pattern-send.js';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const root=process.argv[2];
const child=spawn(root+'/build/c2_bridge',[],{cwd:root,stdio:['pipe','pipe','inherit']});
const reader=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const file=(i,ext)=>readFileSync(root+'/factory/pattern-0'+i+'.'+ext).toString('base64');
const rec=i=>({data:file(i,'seq4'),scene:file(i,'scene380')});
let calls=0,mode='',sent=0;
const device={id:{model:'SMK-37 Pro',text:'SMK-37 Pro_19792'},link:{
 send(w){assert([15,16,17].includes(w[7]));calls++;
  if(w[7]===16&&mode==='crc')w[60]^=1;
  if(w[7]===17)sent++;
  return child.stdin.write(Buffer.from(w).toString('hex')+'\n')},
 async read(){const r=await reader.next();assert(!r.done);return Array.from(Buffer.from(r.value,'hex'));}
}};
async function signal(ch){child.stdin.write(ch+'\n');let a=(await reader.next()).value;if(ch==='!'&&a?.includes('pattern slot 11 saved'))a=(await reader.next()).value;assert.equal(a,'ok');}
try{
 assert.equal(await patternSlots(device),1);
 await assert.rejects(sendPattern(device,rec(1),0,0),/changed/);
 await assert.rejects(sendPattern(device,rec(1),16,1),/destination/);
 await assert.rejects(patternSlots({...device,id:{model:'SMK-37 Pro',text:'SMK-37 Pro_19791'}}));
 mode='crc';await assert.rejects(sendPattern(device,rec(1),11,1));mode='';
 for(let i=1;i<=5;i++){
  let last=0;console.log('Testing factory',i);
  await sendPattern(device,rec(i),11,1,p=>{assert(p>last);last=p;});
  assert.equal(last,1);
 }
 const bad=rec(1),data=Buffer.from(bad.data,'base64');data[4]=data[5]=255;bad.data=data.toString('base64');
 await assert.rejects(sendPattern(device,bad,1,1),/rejected/);
 await assert.rejects(sendPattern(device,rec(1),1,1,p=>{if(p>.2)throw Error('interrupted')}),/interrupted/);
 await signal('~');
 for(let i=15;i>=0;i--)await sendPattern(device,rec(1),i,1);
 await signal('!');
 console.log('PASS C2: factory patterns, 16 destinations, corrupt frames, timeout, RAM, LEDs, overwrite confirmation and recall',calls,sent);
}finally{child.stdin.end();}
