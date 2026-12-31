import {ui} from './language.js?v=1.5.0';
// SPDX-License-Identifier: GPL-3.0-only
import {documentKey,selectSaveTarget} from './library-model.js?v=p13';
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open('smksynth-companion-prototype',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('documents'))r.result.createObjectStore('documents',{keyPath:'id'});if(!r.result.objectStoreNames.contains('categories'))r.result.createObjectStore('categories',{keyPath:'data'});};r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);});}
async function tx(mode,fn,store='documents'){const db=await open();try{return await new Promise((resolve,reject)=>{const t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}finally{db.close();}}
export const list=()=>tx('readonly',s=>s.getAll()).then(rows=>rows.filter(r=>r.id!==pendingKey));
export const categories=()=>tx('readonly',s=>s.getAll(),'categories');
export const setCategory=(data,category)=>tx('readwrite',s=>s.put({data,category}),'categories');
export const setCategories=(items,category)=>tx('readwrite',s=>{let r;for(const data of new Set(items))r=s.put({data,category});return r;},'categories');
export async function save(name,file,id=null){
 const db=await open();try{return await new Promise((resolve,reject)=>{
  const t=db.transaction('documents','readwrite'),s=t.objectStore('documents'),r=s.getAll();let target,updated=false;
  r.onsuccess=()=>{const rows=r.result.filter(r=>r.id!==pendingKey),existing=selectSaveTarget(rows,name,file,id);updated=!!existing;target=existing||crypto.randomUUID();const previous=rows.find(x=>x.id===target);
   s.put({...previous,...(id===false?{independent:true}:{}),id:target,key:documentKey(name,file),name,file,updatedAt:Date.now()});};
  t.oncomplete=()=>resolve({id:target,updated});t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);
 });}finally{db.close();}
}
export const remove=id=>tx('readwrite',s=>{
 const r=s.get(pendingKey);
 r.onsuccess=()=>{
  if(id===pendingKey||r.result?.backupId===id){s.transaction.abort();return;}
  s.delete(id);
 };
 return r;
});

// Automatic copies are immutable snapshots, not the updatable project-save path.
export async function saveBackup(name,payload){
 const id=crypto.randomUUID();
 await tx('readwrite',s=>s.add({id,name,key:'backup:'+id,file:{kind:'backup',payload,sha256:payload.sha256},updatedAt:Date.now()}));
 return id;
}
export const get=id=>tx('readonly',s=>s.get(id));

// Keep existing IDs on rename. Explicit duplicates have their own save targets.
// A backup label can change, but the verified snapshot itself never changes.
export async function reviseDocument(row,changes,copy=false){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const t=db.transaction('documents','readwrite'),store=t.objectStore('documents');
  const ids=copy?[row.id]:(row.ids||[row.id]),next=copy?crypto.randomUUID():row.id;
  let conflict=false;
  for(const id of ids){
   const request=store.get(id);
   request.onsuccess=()=>{
    const old=request.result;
    if(!old||old.name!==row.name||old.file.sha256!==row.file.sha256){conflict=true;t.abort();return;}
    const target=copy?next:id,backup=old.file.kind==='backup';
    const file=backup?old.file:changes.file;
    const entry={...old,id:target,file,name:changes.name,independent:copy||!!old.independent,
     key:backup?'backup:'+target:documentKey(changes.name,file),updatedAt:Date.now()};
    if(copy)store.add(entry);else store.put(entry);
   };
  }
  t.oncomplete=()=>resolve(next);
  t.onabort=()=>reject(conflict?Error(ui('This item changed. Reopen it and try again.')):t.error);
 });}finally{db.close();}
}

// One immutable slot + sound pair. Repeated replacements refresh the date.
export async function saveRecovery(file){
 if(file.kind!=='recovery')throw Error(ui('Expected a single recovery preset.'));
 const id='recovery:'+file.sha256;
 await tx('readwrite',s=>s.put({id,key:id,independent:true,name:file.payload.name,file,updatedAt:Date.now()}));
 return id;
}

const pendingKey='pending-pattern-bank';
export const patternQueue={
 get:()=>get(pendingKey),
 save:record=>tx('readwrite',s=>s.add({...record,id:pendingKey})),
 clear:()=>tx('readwrite',s=>s.delete(pendingKey))
};
