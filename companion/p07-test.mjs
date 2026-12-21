import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readPreview} from './dist/companion/usb-read.js';
import {SIZE,crc32} from './dist/backup/bank.js';
import {session,fromSession,factoryCatalog} from './dist/companion/codec.js';
import {withVerifiedPatternBackup} from './dist/companion/transfer-safety.js';
const bank=new Uint8Array(SIZE).fill(255);bank.set(new TextEncoder().encode('SMK37DATASMK16P1'));
let calls=[],bad=false;
const client={model:'SMK-37 Pro',firmware:'19684',async command(cmd,o,n){calls.push(cmd);if(cmd===6)return Uint8Array.of(0,...bank.slice(o,o+n));if(cmd===7)return new Uint8Array(Uint32Array.of(crc32(bank.slice(o,o+n))+(bad?1:0)).buffer);},async check(){},async state(){return {pending:false}},async export(cb){cb(1);return bank.slice();}};
const read=(ab=false,cancel=()=>false)=>readPreview(client,ab,()=>{},cancel);
let r=await read();assert.deepEqual(r.raw,bank);console.log('Cold empty bank',calls.length);calls=[];r=await read();assert.deepEqual(r.raw,bank);assert.equal(calls.length,72);calls=[];r=await read(true);assert.equal(calls.length,20);assert.equal(r.raw,undefined);assert.deepEqual(r.doc.presets,[]);
calls=[];bank[100]=79;r=await read();assert.equal(calls.length,80);assert.deepEqual(r.raw,bank);
bad=true;await assert.rejects(read(),/mismatch/);assert.equal(calls.at(-1),4);bad=false;
calls=[];await assert.rejects(read(true,()=>calls.length>3),/cancelled/);assert.equal(calls.at(-1),4);
let saved;await withVerifiedPatternBackup({client,save:async(name,payload)=>{saved={name,file:{kind:'backup',payload}};return 'x'},load:async()=>saved});assert(saved);
console.log('USB preset-only, refresh, changed sector, CRC error, cancellation, full backup OK');
let K;globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage:m=>{if(m.t==='error')throw Error(m.message)}}}};globalThis.registerProcessor=(n,k)=>K=k;await import('./dist/companion/audio-worklet.js');
const f=s=>fs.readFileSync('dist/'+s),wasm=f('simulator/obervave-voice.wasm'),doc=fromSession(f('simulator/factory-session.bin')),presets=factoryCatalog(JSON.parse(f('companion/factory-presets.json')));
for(const mode of ['preset','compare']){
 const store=session(doc,{preset:presets[0]}),original=store.slice(0);
 const w=new K({processorOptions:{store,mode,wasm}}),send=data=>w.port.onmessage({data});
 send({t:'phrase',notes:[[0,1400,60,100]]});let diff=0,power=0;
 for(let i=0;i<640;i++){if(i===150||i===450)send({t:'fx-bypass',value:i===150});
 const out=[new Float32Array(128),new Float32Array(128)];w.process([],[out]);
 const wet=w.engine.ex,dry=w.dry.ex,A=new Float32Array(wet.memory.buffer,wet.sim_out_l(),128),B=new Float32Array(dry.memory.buffer,dry.sim_out_l(),128);
 for(let j=0;j<128;j++){diff+=Math.abs(A[j]-B[j]);power+=Math.abs(B[j]);if(i>152&&i<450)assert(Math.abs(out[0][j]-B[j])<1e-6);if(i>452)assert.equal(out[0][j],A[j]);}}
 console.log(mode,diff,power);assert(power>0&&diff>0);assert.deepEqual(store,original);
}
