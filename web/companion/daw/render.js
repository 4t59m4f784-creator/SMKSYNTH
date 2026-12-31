// SPDX-License-Identifier: GPL-3.0-only
import {digest} from '../../backup/client.js?v=1.0-c6';
import {previewBuild,liveSteps} from '../live-steps.js?v=a3';
import {Engine} from '../../simulator/engine.js';
import {session,bytes,b64,makeFile,projectPayload} from '../codec.js?v=1.0-c6';
import {step,auto} from '../sequence.js?v=a2';
import {rate,ppq,plan,jobs} from './plan.js?v=loop2';
import {Archive,wav,midiFile} from './files.js?v=loop2';

// The simulator renders 256-frame blocks. The internal clock rounds a quarter
// to a multiple of 48 frames. Resample all passes identically to the DAW grid.
const block=256,half=10,phases=1024;
const sinc=x=>x?Math.sin(Math.PI*x)/(Math.PI*x):1;
const bank=Array.from({length:phases+1},(_,i)=>{
 const w=Float64Array.from({length:half*2},(_,k)=>{const d=k-half+1-i/phases;return sinc(d)*sinc(d/half);});
 const s=w.reduce((a,b)=>a+b,0);return w.map(x=>x/s);
});
function writer(pl,q,frames){
 const out=wav(frames),left=new Float32Array(1024),right=new Float32Array(1024);
 const ratio=q*pl.bpm/(rate*60);
 let next=0,pos=44,peak=0;
 function put(v){
  peak=Math.max(peak,Math.abs(v));
  const a=Math.min(8388607,Math.max(-8388608,Math.round(v*8388608)));
  out[pos++]=a;out[pos++]=a>>8;out[pos++]=a>>16;
 }
 return {out,get peak(){return peak;},write(offset,l,r){
  left.set(l,offset&1023);right.set(r,offset&1023);
  while(next<frames){
   const at=next*ratio,base=Math.floor(at);
   if(base+half>=offset+block)break;
   const weights=bank[Math.round((at-base)*phases)];
   let a=0,b=0;
   for(let j=0;j<weights.length;j++){const k=(base+j-half+1)&1023;a+=weights[j]*left[k];b+=weights[j]*right[k];}
   // Finish cleanly even when the requested tail is shorter than the release.
   const fade=Math.min(1,(frames-1-next)/Math.min(frames>pl.frames?882:88,pl.frames/8));
   put(a*fade);put(b*fade);next++;
  }
 }};
}
function prepare(doc,record,pl,pass){
 const store=session(doc,{startSlot:record.slot,tempo:'manual',bpm:pl.bpm,monitorPreview:true});
 const g=new Uint8Array(store,4,67);g[3]=1;g[7]=0; // Local channels A..D, click off
 const offset=(record.slot+1)*16384;
 const s=new Uint8Array(store,offset+16+new DataView(store).getUint32(offset+4,true),380);
 if(pass.t>=0){
  // Keep all four sequencers and voice allocation running. Isolate at the mixer.
  const original=bytes(record.scene);
  for(let i=0;i<4;i++)s[332+i]=i===pass.t?original[332+i]:0;
  if(!pass.fx)s.fill(0,336,352); // chorus, delay, reverb and parallel drive sends
 }
 return store;
}
const ccMap=new Map([[12,74],[13,71],[24,73],[27,72],[41,5],[46,1]]);
// MIDI comes from the simulator's own TX log, never from a physical port.
// Resolve sub-block attacks using the actual step, swing, nudge and ratchet.
function capture(x,record,pl,q,cc){
 const p=bytes(record.data),end=pl.ticks;
 const update=liveSteps(x,{build:previewBuild,data:p,slot:record.slot});
 const states=pl.parts.map(part=>({events:[],held:new Map(),index:-1,start:0,next:0,part,attacks:[],release:[]}));
 let cursor=x.sim_midi_tx_count();
 const tick=n=>Math.max(0,Math.min(end,Math.round(n*ppq/q)));
 function event(s,time,n,v){
  const {events,held,part}=s,ch=part.ch;
  time=Math.max(events.at(-1)?.[0]??0,Math.min(end,time));
  if(held.has(n)){
   time=Math.min(end,Math.max(time,held.get(n)+1));
   events.push([time,0x80|ch,n,0]);held.delete(n);
  }
  if(v&&time<end){events.push([time,0x90|ch,n,v]);held.set(n,time);}
 }
 return {
  // A native block can straddle the loop boundary. In just this offline
  // instance, disable NEW triggers after the cut, without silencing any
  // late hits or ratchets already scheduled on the last step.
  canGuard:!!update,
  guard(){
   const final=p.slice();
   for(const s of states){
    if(s.next+16<pl.beats*q)continue;
    const {t,len}=s.part;
    for(let j=0;j<len;j++)final[step(t,j)+6]|=128;
   }
   return update(final,null);
  },
  read(frame){
  for(const s of states){
   const {t,len,div,swing,drum,ch}=s.part;
   if(!len)continue;
   const i=x.sim_seq_pos(t);
   if(i!==s.index||frame+block-16>=s.next){
    s.index=i;s.start=s.next;
    if(s.start+0.001>=pl.beats*q)continue;
    const base=q/div,dur=base+(i%2?-1:1)*Math.floor(base*swing+1e-6);
    s.next+=dur;
    const o=step(t,i),at=dur*p[o+8]>>7,count=(p[o+6]&3)+1;
    s.attacks=Array.from({length:count},(_,k)=>s.start+at+k*Math.floor((dur-at)/count));
    let gate=p[o+5];
    if(x.sim_endless_mode()&&gate<127&&(p[10+t*8]&240)===192)gate=p[11+t*8];
    const gateFrames=Math.max(16,Math.floor(Math.floor(dur/count)*(gate+1)/128));
    s.release=s.release.filter(a=>a>=frame-15);
    if(gate<127&&!drum)for(const a of s.attacks)s.release.push(a+gateFrames);
    if(cc&&!drum&&p[9252]===65&&s.start<pl.beats*q){
     for(let l=0;l<4;l++){
      const a=auto(t,l),ctrl=ccMap.get(p[a]),val=p[a+4+i];
      if(ctrl&&val<128)s.events.push([Math.max(tick(s.start),s.events.at(-1)?.[0]||0),0xb0|ch,ctrl,val]);
     }
    }
   }
  }
  const count=x.sim_midi_tx_count();
  if(count-cursor>256)throw Error('MIDI buffer overflow');
  for(;cursor<count;cursor++){
   const st=x.sim_midi_tx(cursor,0),kind=st&240,s=states[st&15];
   if(!s||(kind!==144&&kind!==128))continue;
   const n=x.sim_midi_tx(cursor,1),v=kind===144?x.sim_midi_tx(cursor,2):0;
   const within=a=>a>=frame-15&&a<frame+block;
   const at=s.attacks.find(a=>within(a)&&(!v||tick(a)>(s.held.get(n)??-1)));
   const release=s.release.find(within);
   // A tied note released by a new step ends exactly at that boundary.
   const time=v?at:(within(s.start)?s.start:release??at);
   event(s,tick(time??frame+block/2),n,v);
  }
 },finish(){
  for(const s of states)for(const n of s.held.keys())event(s,end,n,0);
  return states.map(s=>s.events);
 }};
}
function render(wasm,doc,record,pl,pass,cc,progress){
 const e=new Engine(wasm,prepare(doc,record,pl,pass)),x=e.ex;
 for(let j=0;j<220;j++)e.render(1024);
 if(x.sim_tempo()!==pl.bpm||x.sim_pattern()!==record.slot)throw Error('Pattern or tempo mismatch');
 const q=Math.round(rate*60/pl.bpm/48)*48;
 const writerOut=pass.file?writer(pl,q,pass.frames):null;
 const log=capture(x,record,pl,q,cc);
 const l=new Float32Array(x.memory.buffer,x.sim_out_l(),block),r=new Float32Array(x.memory.buffer,x.sim_out_r(),block);
 const duration=pl.beats*q,lastFull=Math.floor(duration/block)*block;
 const stop=lastFull+(duration>lastFull&&log.canGuard?block:0);
 const limit=writerOut?Math.ceil(pass.frames*q*pl.bpm/(rate*60))+half+1:Math.ceil(duration/block)*block;
 // Press PLAY, discard only the silent input block before the first audio ISR.
 x.sim_button(16,1);e.render(block);x.sim_button(16,0);
 if(!x.sim_transport())throw Error('Transport did not start');
 for(let frame=0;frame<limit;frame+=block){
  if(frame===lastFull&&stop>lastFull&&!log.guard())throw Error('Invalid final step');
  if(frame===stop-block)x.sim_button(16,1);
  if(frame===stop)x.sim_button(16,0);
  e.render(block);
  if(frame<stop)log.read(frame);
  if(frame===stop&&x.sim_transport())throw Error('Transport did not stop');
  writerOut?.write(frame,l,r);
  if(!(frame%16384))progress(frame/limit);
 }
 return {audio:writerOut?.out,peak:writerOut?.peak,events:log.finish()};
}
export async function buildExport({wasm,doc,slot,bpm,opts},progress=()=>{}){
 const record=doc.patterns[slot],pl=plan(record,bpm,opts.loops,opts.tail);
 const {chosen,passes,size,hasMidi}=jobs(pl,opts);
 if(!pl.frames||size>550e6||(!passes.length&&!hasMidi))throw Error('Invalid export size');
 if(await digest(wasm)!==previewBuild)throw Error('Simulator version mismatch');
 const zip=new Archive(),stats=[];
 let events;
 if(!passes.length)passes.push({t:-1,fx:true,file:null});
 for(const [i,pass] of passes.entries()){
  const label=pass.file||'MIDI';
  progress(i/passes.length,label);
  const result=render(wasm,doc,record,pl,pass,opts.cc,f=>progress((i+f)/passes.length,label));
  if(!events)events=result.events;
  else if(JSON.stringify(events)!==JSON.stringify(result.events))throw Error('MIDI sync mismatch');
  if(result.audio){zip.add(label+'.wav',result.audio);stats.push({label,peak:result.peak});}
 }
 if(hasMidi){
  zip.add(pl.stem+'.mid',midiFile(pl,chosen,events,true));
  for(const p of chosen)zip.add('MIDI/'+p.file+'.mid',midiFile(pl,[p],events,false));
 }
 if(opts.project){
  const patterns=doc.patterns.map((r,i)=>i===slot?r:null);
  const globals=new Uint8Array(session(doc,{startSlot:slot,tempo:'manual',bpm}),4,67);
  globals[7]=0;
  const snapshot=projectPayload({name:pl.stem,source:{model:'SMK-37'},patterns,globals:b64(globals)});
  zip.add(pl.stem+'.smkproject',JSON.stringify(await makeFile('project',snapshot)));
 }
 progress(1,'ZIP');
 return {name:pl.stem+'.zip',blob:zip.finish(),stats,notes:events.map(a=>a.filter(e=>(e[1]&240)===144).length)};
}
