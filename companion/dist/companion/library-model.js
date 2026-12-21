// SPDX-License-Identifier: GPL-3.0-only
export const collectionSounds=f=>Array.isArray(f.payload)?f.payload:f.payload.presets;
export const collectionMeta=f=>Array.isArray(f.payload)?{}:f.payload;
export function documentKey(name,file){
 if(file.kind==='preset')return 'preset:'+file.payload.data;
 if(file.kind==='collection')return 'collection:'+name.trim().toLowerCase()+':'+collectionSounds(file).map(p=>p.data).join('|');
 return 'project:'+name.trim().toLowerCase()+':'+(file.payload.source?.sha256||file.payload.source?.firmware||'');
}
// Group duplicate saves only when the actual saved content is identical.
// Keep older distinct category/parameter variants and never silently delete them.
export function groupedDocuments(rows){
 const groups=new Map();
 for(const r of rows){const key=r.independent||r.file.kind==='backup'?'id:'+r.id:r.file.kind+':'+r.name+':'+r.file.sha256;const old=groups.get(key);if(old){old.ids.push(r.id);if((r.updatedAt||0)>(old.updatedAt||0))Object.assign(old,r,{ids:old.ids});}else groups.set(key,{...r,ids:[r.id]});}
 return [...groups.values()].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)||a.name.localeCompare(b.name));
}
export function selectSaveTarget(rows,name,file,id){
 // Bundled originals have no local ID. Only reuse an identical saved copy.
 if(id===false)return rows.find(r=>r.name===name&&r.file.sha256===file.sha256)?.id||null;
 if(id&&rows.some(r=>r.id===id))return id;
 const key=documentKey(name,file);
 const matches=rows.filter(r=>!r.independent&&(r.key||documentKey(r.name,r.file))===key&&(file.kind!=='preset'||(r.file.payload.notes||'')===(file.payload.notes||'')));
 // Exact repeated save first; thereafter update most recent known version.
 return matches.find(r=>r.file.sha256===file.sha256)?.id||matches.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]?.id||null;
}
