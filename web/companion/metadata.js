import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {bytes,b64,presetPayload,makeFile} from './codec.js?v=p12';
import {collectionSounds,collectionMeta} from './library-model.js?v=p12';

export function editSound(source,name,notes){
 const patch=bytes(source.data);
 if(patch.length!==80)throw Error(ui('Expected an 80-byte preset.'));
 const trimmed=name.trim();
 if(!trimmed||trimmed.length>10)throw Error(ui('Use 1–10 characters for Synth Name.'));
 // Preserve the entire original record when adding notes to legacy presets.
 if(trimmed!==presetPayload(source).name){
  if(!/^[A-Za-z0-9 -]+$/.test(trimmed))throw Error(ui('Use letters A–Z, digits, spaces or a hyphen.'));
  patch.fill(32,63,73);
  patch.set(new TextEncoder().encode(trimmed.toUpperCase()),63);
 }
 return presetPayload({...source,data:b64(patch),notes:notes.trim()});
}
export function copyName(row,rows){
 const preset=row.file.kind==='preset',limit=preset?10:120;
 const base=preset?row.name.toUpperCase().replace(/[^A-Z0-9 -]/g,''):row.name;
 const used=new Set(rows.filter(x=>x.file.kind===row.file.kind).map(x=>x.name.toLowerCase()));
 for(let i=2;i<100000;i++){
  const suffix=preset?'-'+i:ui(' · Copy ')+i;
  const name=base.slice(0,limit-suffix.length).trimEnd()+suffix;
  if(!used.has(name.toLowerCase()))return name;
 }
 throw Error(ui('Choose another name.'));
}
export async function revise(row,name,notes){
 const {file:f}=row;name=name.trim();
 if(!name||name.length>120)throw Error(ui('Enter a name of up to 120 characters.'));
 if(f.kind==='backup')return {name,file:f};
 let payload;
 if(f.kind==='preset'){payload=editSound(f.payload,name,notes);name=payload.name;}
 else if(f.kind==='collection')payload={...collectionMeta(f),name,presets:collectionSounds(f)};
 else payload={...f.payload,name};
 return {name,file:await makeFile(f.kind,payload)};
}
export function portableBank(data,includeNotes){
 if(!data.presets?.length)throw Error(ui('Add at least one sound first.'));
 const presets=data.presets.map(p=>presetPayload({...p,notes:includeNotes?p.notes:''}));
 return makeFile('collection',{name:data.name,author:data.author||'',description:data.description||'',presets});
}
