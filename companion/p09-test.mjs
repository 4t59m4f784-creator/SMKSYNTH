import {sendEditBuffer} from './dist/companion/send.js';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const child=spawn(process.argv[2],[],{stdio:['pipe','pipe','inherit']});
const reader=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const catalog=JSON.parse(readFileSync('./dist/companion/factory-presets.json'));
let calls=0;
const device={id:{model:'SMK-37 Pro',text:'SMK-37 Pro_19791'},link:{
 send(w){assert.equal(w[7],14);calls++;return child.stdin.write(Buffer.from(w).toString('hex')+'\n')},
 async read(){const r=await reader.next();return Array.from(Buffer.from(r.value,'hex'));}
}};
try{
 for(const p of catalog.presets)for(let i=0;i<4;i++)await sendEditBuffer(device,i,Buffer.from(p.data,'base64'));
 const valid=Buffer.from(catalog.presets[0].data,'base64'),total=calls;
 await assert.rejects(sendEditBuffer({...device,id:{model:'SMK-37 Pro',text:'SMK-37 Pro_19684'}},0,valid));
 await assert.rejects(sendEditBuffer(device,4,valid));
 assert.equal(calls,total);
 device.link.read=async()=>null;
 await assert.rejects(sendEditBuffer(device,0,valid),/acknowledgement/);
 assert.equal(calls,total+1);
 console.log(total,'JS to firmware transfers passed. Old firmware, invalid part, missing ACK OK.');
}finally{child.stdin.end();}
