import assert from 'node:assert/strict';
import {ReadSession} from './dist/companion/read-session.js?v=p08';
import {readPreview} from './dist/companion/usb-read.js';
import {withVerifiedPatternBackup} from './dist/companion/transfer-safety.js';
import {crc32,SIZE} from './dist/backup/bank.js';
const le=n=>[n&255,n>>>8&255,n>>>16&255,n>>>24];
function pack(a){let bits=0,x=0,out=[];for(const b of a){x|=b<<bits;bits+=8;while(bits>=7){out.push(x&127);x>>>=7;bits-=7;}}if(bits)out.push(x);return out;}
function instrument(fault=()=>null){
 const bank=new Uint8Array(SIZE).fill(255);
 bank.set(new TextEncoder().encode('SMK37DATASMK16P1'));
 let active=false,reply=null,opens=0,closed=0;
 const calls=[];
 const port={send(w){
 const c=w[7],off=w[10]|w[11]<<7|w[12]<<14,n=w[13]|w[14]<<7;
 assert([1,2,4,5,6,7,12].includes(c));calls.push(c);
 const f=fault({c,off,bank,opens,calls});if(f==='drop'){reply=null;return true;}
 if(f==='expire')active=false;
 let data=[],status=0;
 if(c===1)data=[...new TextEncoder().encode('SMK16P1'),...le(SIZE)];
 if(c===5)data=[...new TextEncoder().encode('B2R1')];
 if(c===12){data=Array(105).fill(0);data[0]=Number(f==='pending');}
 if(c===2){active=true;opens++;}
 if(c===4){active=false;closed++;}
 if(c===6||c===7){
 if(!active)status=3;
 else if(c===6)data=[0,...bank.slice(off,off+n)];
 else data=le(crc32(bank.slice(off,off+n)));
 }
 reply=[...w.slice(0,7),c|64,w[8],w[9],status,...w.slice(10,13),data.length&127,data.length>>7,...pack(data),...pack(le(crc32(data))),247];return true;
 },async read(ms){assert(ms<=1200);return reply;}};
 return {client:new ReadSession(port,'19684','SMK-37 Pro'),bank,calls,get opens(){return opens},get closed(){return closed}};
}
const run=(d,ab=false)=>readPreview(d.client,ab,()=>{},()=>false);
let lost=2,d=instrument(({c})=>c===7&&lost-->0?'drop':null);await run(d);assert.equal(d.client.stats.retries,2);assert.equal(d.opens,1);
d=instrument(({c,opens,off,bank})=>{if(c===7&&off===8192&&opens===1){bank[64]=88;return 'expire';}});
const r=await run(d);assert.equal(d.opens,2);assert.equal(d.closed,2);assert.deepEqual(r.raw,d.bank);
d=instrument(({c,opens})=>c===6&&opens===1?'expire':null);await run(d,true);assert.equal(d.opens,2);
d=instrument(({c,opens})=>c===7&&opens===1?'drop':null);await run(d,true);assert.equal(d.opens,2);
d=instrument(({c})=>c===7?'expire':null);await assert.rejects(run(d),e=>e.code===3);assert.equal(d.opens,3);assert.equal(d.closed,3);
d=instrument(({c})=>c===7?'expire':c===12?'pending':null);await assert.rejects(run(d),/Restore pending/);assert.equal(d.opens,1);
d=instrument(({c,off,opens})=>c===6&&off===1024&&opens===1?'expire':null);
let saves=0,row;await withVerifiedPatternBackup({client:d.client,save:async(name,payload)=>{saves++;row={name,file:{kind:'backup',payload}};return 'x'},load:async()=>row});
assert.equal(saves,1);assert.equal(d.opens,2);assert.equal(d.calls.filter(x=>x===6).length,563);
await assert.rejects(d.client.command(8),/refused/);
console.log('PASS B2 wire: missing replies, changed bank after expiry, A/B, timeout, bounded recovery, pending restore, complete fresh backup, blocked write.');
