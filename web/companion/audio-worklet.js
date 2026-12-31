// SPDX-License-Identifier: GPL-3.0-only
import {liveSteps} from './live-steps.js?v=a3';
import {Engine} from '../simulator/engine.js';
import {phraseEvents,scopeWindow} from './preview.js';
import {monitorLevels,mixerStep} from './monitor.js?v=p06';
class CompanionAudio extends AudioWorkletProcessor {
 constructor({processorOptions:o}){
  super();this.engine=null;this.elapsed=0;this.queue=[];this.frame=0;this.closed=false;this.ring=new Float32Array(4096);this.write=0;this.count=0;this.targetBpm=null;this.patternMode=false;this.padHeld=null;this.padNext=null;this.isPattern=o.mode==='pattern';this.monitorBase=o.monitorBase||Array.from({length:16},()=>({mute:0,solo:0,levels:[100,100,100,100]}));this.monitorSlot=null;this.monitorActual=null;this.monitorRequest=null;this.monitorTask=null;
  try{this.engine=new Engine(o.wasm,o.store);this.engine.advance(5000);
   if(o.mode==='preset'||o.mode==='compare'){
    // Two isolated previews run in sync. Crossfade without restarting sustained
    // notes. Only the virtual part A sends differ, patch bytes remain identical.
    const dry=o.store.slice(0),g=new Uint8Array(dry,4,67);
    g[16]=g[20]=g[24]=0;
    this.dry=new Engine(o.wasm,dry);this.dry.advance(5000);
    this.blend=this.target=o.fxBypass?1:0;
   }
   if(o.mode==='pattern'){
    // Only simulated panel commands: enter TEMPO SOURCE and pattern-pad bank.
    const tap=b=>{this.engine.input({t:'btn',b,down:true});this.engine.advance(70);this.engine.input({t:'btn',b,down:false});this.engine.advance(70);};
    for(let i=0;i<5&&this.engine.ex.sim_bank()!==2;i++)tap(0);
    if(this.engine.ex.sim_bank()!==2)throw Error('Pattern pad bank unavailable');
    for(let i=0;i<10&&this.engine.ex.sim_page()!==34;i++)tap(10);
    if(this.engine.ex.sim_page()!==34)throw Error('Tempo page unavailable');
    this.engine.input({t:'enc',e:0,steps:o.tempoMode==='pattern'?1:-1});this.engine.advance(70);
    this.patternMode=o.tempoMode==='pattern';this.monitorSlot=this.engine.ex.sim_pattern();this.monitorActual=monitorLevels(this.monitorBase[this.monitorSlot]);
    for(let i=0;i<6&&this.engine.ex.sim_page()!==19;i++)tap(12);
    if(this.engine.ex.sim_page()!==19||this.engine.ex.sim_mix_row()!==0)throw Error('Mixer page unavailable');
   }
   if(this.isPattern&&o.studio)this.updateSteps=liveSteps(this.engine.ex,o.studio);
   this.port.postMessage({t:'ready',live:!!this.updateSteps});}
  catch(e){this.port.postMessage({t:'error',message:e.message});}
  this.port.onmessage=({data:m})=>{
   if(!this.engine)return;
   if(m.t==='studio-steps'){
    const ok=!!this.updateSteps?.(m.data,m.loop);
    this.port.postMessage({t:'studio-sync',ok,id:m.id});
    return;
   }
   if(m.t==='fx-bypass'){this.target=m.value?1:0;return;}
   if(this.dry&&(m.t==='midi'||m.t==='panic'||m.t==='phrase'))this.dry.input(m.t==='phrase'?{t:'panic'}:m);
   if(m.t==='shutdown'){this.engine.input({t:'panic'});this.closed=true;this.engine=null;return;}
   if(m.t==='tempo'&&Number.isInteger(m.bpm)&&m.bpm>=40&&m.bpm<=240){
    this.targetBpm={bpm:m.bpm,mode:m.mode,at:this.elapsed};return;
   }
   if(m.t==='monitor'&&Number.isInteger(m.mute)&&Number.isInteger(m.solo)){this.monitorRequest={mute:m.mute&15,solo:m.solo&15};return;}
   if(m.t==='queue-pattern'&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<16){this.padNext=m.slot;return;}
   if(m.t==='phrase'){this.queue=[];this.engine.input({t:'panic'});for(const e of phraseEvents(m.notes))this.queue.push({at:this.elapsed+Math.round(e.ms*44.1),msg:e.msg,phrase:true});return;}
   if(m.t==='panic'){this.queue=this.queue.filter(q=>!q.phrase);this.engine.input(m);return;}
   if(m.t==='play'){this.engine.input({t:'btn',b:16,down:true});this.queue.push({at:this.elapsed+4410,msg:{t:'btn',b:16,down:false}});}
   else this.engine.input(m);
  };
 }
 panelTap(b){this.engine.input({t:'btn',b,down:true});this.panelHeld={b,at:this.elapsed+2205};this.panelReady=this.elapsed+4410;}
 tempoPoll(x){
  if(this.panelHeld&&this.elapsed>=this.panelHeld.at){this.engine.input({t:'btn',b:this.panelHeld.b,down:false});this.panelHeld=null;}
  if(this.panelHeld||this.elapsed<(this.panelReady||0))return;
  const req=this.targetBpm;
  if(req){
   const mode=req.mode?req.mode==='pattern':this.patternMode;
   if(mode!==this.patternMode){
    if(x.sim_page()!==34){this.panelTap(10);return;}
    this.engine.input({t:'enc',e:0,steps:mode?1:-1});this.patternMode=mode;this.panelReady=this.elapsed+2205;return;
   }
   this.engine.input({t:'enc',e:4,steps:req.bpm-x.sim_tempo()});this.targetBpm=null;
  }
  if(x.sim_page()!==19){this.panelTap(12);return;}
 }
 monitorPoll(x){
  const slot=x.sim_pattern(),base=this.monitorBase[slot]||{mute:0,solo:0,levels:[100,100,100,100]};
  if(this.monitorSlot!==slot){this.monitorSlot=slot;this.monitorActual=monitorLevels(base);this.monitorRequest=null;this.port.postMessage({t:'monitor-reset',slot});}
  if(!this.monitorRequest||this.panelHeld||this.elapsed<(this.panelReady||0)||x.sim_page()!==19||x.sim_mix_row()!==0)return;
  const r=this.monitorRequest,target=monitorLevels(base,r.mute,r.solo);
  for(let i=0;i<4;i++){
   const {steps,level}=mixerStep(this.monitorActual[i],target[i]);
   if(steps)this.engine.input({t:'enc',e:i,steps});
   this.monitorActual[i]=level;
  }
  if(target.every((v,i)=>v===this.monitorActual[i]))this.monitorRequest=null;
 }
 process(_ins,outs){
  if(this.closed)return false;
  const e=this.engine,out=outs[0];if(!e||!out?.length)return true;
  try{
   const n=out[0].length;for(const q of this.queue.filter(q=>q.at<=this.elapsed)){e.input(q.msg);this.dry?.input(q.msg);}
   this.queue=this.queue.filter(q=>q.at>this.elapsed);
   const x=e.ex;if(this.isPattern){this.tempoPoll(x);this.monitorPoll(x);}
   if(this.padHeld&&this.elapsed>=this.padHeld.at){e.input({t:'pad',p:this.padHeld.slot,v:0});this.padHeld=null;}
   if(!this.padHeld&&this.padNext!==null&&!this.panelHeld&&this.elapsed>=(this.panelReady||0)){const p=this.padNext;this.padNext=null;e.input({t:'pad',p,v:100});this.padHeld={slot:p,at:this.elapsed+3087};}
   if(!this.isPattern&&this.targetBpm!==null){e.input({t:'enc',e:4,steps:this.targetBpm.bpm-x.sim_tempo()});this.targetBpm=null;}e.render(n);this.updateSteps?.tick();this.elapsed+=n;
   for(let j=0;j<out.length;j++)out[j].set(new Float32Array(x.memory.buffer,j?x.sim_out_r():x.sim_out_l(),n));
   if(this.dry){
    this.dry.render(n);const d=this.dry.ex;
    const left=new Float32Array(d.memory.buffer,d.sim_out_l(),n),right=new Float32Array(d.memory.buffer,d.sim_out_r(),n);
    for(let i=0;i<n;i++){
     this.blend+=Math.max(-1/256,Math.min(1/256,this.target-this.blend));
     out[0][i]+=(left[i]-out[0][i])*this.blend;
     out[1][i]+=(right[i]-out[1][i])*this.blend;
    }
   }
   for(let i=0;i<n;i++){this.ring[this.write]=out[0][i];this.write=(this.write+1)%this.ring.length;this.count=Math.min(this.count+1,this.ring.length);}
   if(this.elapsed-this.frame>=1470){this.frame=this.elapsed;const positions=Array.from({length:4},(_,i)=>x.sim_seq_pos(i));this.updateSteps?.positions(positions);const scope=scopeWindow(this.ring,this.write,this.count);this.port.postMessage({t:'meter',running:!!x.sim_transport(),bpm:x.sim_tempo(),pattern:x.sim_pattern()+1,queue:x.sim_pattern_queue(),position:positions,...scope});}
  }catch(e){this.port.postMessage({t:'error',message:e.message});this.engine=null;}
  return true;
 }
}
registerProcessor('smksynth-companion',CompanionAudio);
