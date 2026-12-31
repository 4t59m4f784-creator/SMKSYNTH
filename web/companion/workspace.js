// SPDX-License-Identifier: GPL-3.0-only
// A disposable working session. Never use it as the verified device read,
// library, transfer journal, or as authorization to reopen a MIDI port.
import {decodePayload} from './codec.js?v=workspace1';

function decodeBank(bank){
 if(!bank)return null;
 const {doc}=decodePayload('project',bank.doc);
 return {doc,id:bank.id===false||typeof bank.id==='string'?bank.id:null,
  selected:Number.isInteger(bank.selected)&&bank.selected>=0&&bank.selected<16?bank.selected:0,
  manual:Number.isInteger(bank.manual)&&bank.manual>=40&&bank.manual<=240?bank.manual:120,
  tempo:['manual','master','pattern'].includes(bank.tempo)?bank.tempo:'pattern',
  cursor:Number.isInteger(bank.cursor)?bank.cursor:0,
  view:['instrument','patterns','user'].includes(bank.view)?bank.view:'instrument',
  changed:bank.changed===true,version:0,time:typeof bank.time==='string'?bank.time:''};
}

export function decodeWorkspace(saved){
 if(!saved)return null;
 if(saved.version!==1||!saved.banks?.project)throw Error('Invalid session');
 const banks={project:decodeBank(saved.banks.project),synth:decodeBank(saved.banks.synth)};
 const active=saved.active==='synth'&&banks.synth?'synth':'project';
 const tab=['presets','library','simulator'].includes(saved.tab)?saved.tab:'patterns';
 const view=['factory','user','patterns','collection','saved'].includes(saved.view)?saved.view:'instrument';
 let collection=null;
 if(saved.collection){
  const {meta,presets}=decodePayload('collection',saved.collection);
  collection={...meta,presets,id:saved.collection.id};
 }
 return {banks,active,tab,view,collection,ui:saved.ui||{},stamp:saved.stamp};
}

export async function openWorkspace(onError){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('smksynth-companion-workspace',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('session');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 db.onversionchange=()=>db.close();
 const read=key=>new Promise((resolve,reject)=>{
  const req=db.transaction('session').objectStore('session').get(key);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>resolve(req.result);
 });
 let stamp;
 return {
  async load(){
   const [last,position]=await Promise.all([read('last'),read('position')]);
   const state=decodeWorkspace(last);
   if(!state)return null;
   stamp=state.stamp;
   if(position?.stamp===stamp)state.ui.position=position;
   return state;
  },
  // The small scroll record is separate so scrolling never serializes two banks.
  save(state,position){
   try{
    if(!state&&!stamp)return;
    const t=db.transaction('session','readwrite'),store=t.objectStore('session');
    t.onabort=onError;
    if(state){
     stamp=crypto.randomUUID();
     store.put({...state,version:1,stamp},'last');
    }
    store.put({...position,stamp},'position');
    t.commit?.();
   }catch{onError();}
  },
  clear(){
   return new Promise((resolve,reject)=>{
    const t=db.transaction('session','readwrite');
    t.oncomplete=resolve;t.onabort=()=>reject(t.error);
    t.objectStore('session').clear();
   });
  }
 };
}
