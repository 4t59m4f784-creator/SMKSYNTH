// SPDX-License-Identifier: GPL-3.0-only
import {Engine} from '../../simulator/engine.js';
import {Capture} from './capture.js';
import {EditorTempo} from './tempo.js';
let engine,capture,tempo,ticks=0,wasm;
function create(store){engine=new Engine(wasm,store);tempo=new EditorTempo(engine,store);capture=new Capture(engine,m=>postMessage(m));postMessage({t:'ready',audio:false});}
onmessage=({data:m})=>{try{if(m.t==='init'){wasm=m.wasm;create(m.store);setInterval(()=>{try{engine.advance(20);tempo.poll();capture.poll();if(++ticks%2===0){const f=engine.frame();postMessage(f,f.fb?[f.fb.buffer]:[]);}if(ticks%50===0){const data=engine.store();if(data)postMessage({t:'store',data},[data]);}}catch(e){postMessage({t:'error',message:e.message});}},20);}else if(m.t==='capture-preset')capture.begin();else if(capture?.task)return;else if(m.t==='reboot')create(engine.store(true));else if(m.t==='flush'){const data=engine.store(true);postMessage({t:'store',data,tag:m.tag},[data]);}else if(engine)tempo.input(m);}catch(e){postMessage({t:'error',message:e.message});}};
