// SPDX-License-Identifier: GPL-3.0-only
import {Engine} from '../../simulator/engine.js';
import {Capture} from './capture.js';
import {EditorTempo} from './tempo.js';
class Editor extends AudioWorkletProcessor{
 constructor(options){super();this.lastFrame=0;this.lastStore=0;this.wasm=options.processorOptions.wasm;this.create(options.processorOptions.store);
  this.port.onmessage=({data:m})=>{if(!this.engine)return;if(m.t==='capture-preset'){if(this.capture)this.capture.begin();return;}if(this.capture?.task)return;
   if(m.t==='reboot')this.create(this.engine.store(true));else if(m.t==='flush')this.flush(m.tag);else this.tempo.input(m);};
 }
 create(store){try{this.engine=new Engine(this.wasm,store);this.tempo=new EditorTempo(this.engine,store);this.capture=new Capture(this.engine,m=>this.port.postMessage(m,m.data?[m.data]:[]));this.port.postMessage({t:'ready',audio:true});}catch(e){this.port.postMessage({t:'error',message:e.message});}}
 flush(tag){const data=this.engine.store(true);this.port.postMessage({t:'store',data,tag},[data]);}
 process(_ins,outputs){if(!this.engine)return true;try{const x=this.engine.ex,out=outputs[0],n=out[0].length;this.engine.render(n);this.tempo.poll();this.capture.poll();out[0].set(new Float32Array(x.memory.buffer,x.sim_out_l(),n));out[1].set(new Float32Array(x.memory.buffer,x.sim_out_r(),n));if(currentTime-this.lastFrame>=1/25){this.lastFrame=currentTime;const m=this.engine.frame();this.port.postMessage(m,m.fb?[m.fb.buffer]:[]);}if(currentTime-this.lastStore>=1){this.lastStore=currentTime;const data=this.engine.store();if(data)this.port.postMessage({t:'store',data},[data]);}}catch(e){this.port.postMessage({t:'error',message:e.message});this.engine=null;}return true;}
}
registerProcessor('obervave-smk37',Editor);
