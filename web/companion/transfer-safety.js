import {ui} from './language.js?v=1.5.0';
// SPDX-License-Identifier: GPL-3.0-only
import {recoverRead} from './read-session.js?v=1.5.0';
import {inventory} from '../backup/bank.js';
import {digest} from '../backup/client.js?v=1.5.0';
import {parseFile} from '../backup/file.js?v=1.5.0';
import {canRestore} from '../backup/compatibility.js?v=1.5.0';
import {b64} from './codec.js?v=1.5.0';

// Run inside the same exclusive device session as any future selective write.
// Use only for full bank operations and manual backups. Single presets use Recovery.
export async function withVerifiedPatternBackup({client,save,load,progress=()=>{},cancel=()=>false,transfer=null,now=()=>new Date(),reason='pre-pattern-transfer',skipIfSame=null}){
 await client.check();
 const state=await client.state();
 if(state?.pending)throw Error(ui('Restore pending. Resume the same backup from Library first.'));
 const bank=await recoverRead(client,()=>client.export(p=>progress(ui('Reading and verifying instrument · ')+Math.round(p*100)+'%',p),cancel),cancel,msg=>progress(msg,null));
 if(cancel())throw Error(ui('Read cancelled.'));
 const index=inventory(bank),sha256=await digest(bank);
 const stamp=now().toISOString();
 if(skipIfSame===sha256&&reason==='pre-restore')return {identical:true};
 const label=reason==='pre-restore'?ui('Before restore'):reason==='manual'?ui('Safety backup'):ui('Pre-pattern-transfer backup');
 const name=label+' · '+client.model+' · '+stamp;
 const file={format:'smksynth-authoring-backup',version:1,layout:'SMK16P1',model:client.model,firmware:client.firmware,
  snapshot:'saved-flash-only',sha256,bank:b64(bank),...index,
  verification:canRestore(client.firmware,client.model)?'compressed-read+independent-sector-crc':'double-read',
  createdAt:stamp,reason};
 const validate=async raw=>{const s=JSON.stringify(raw);return parseFile({size:new TextEncoder().encode(s).length,name,text:async()=>s});};
 await validate(file);
 progress(ui('Saving mandatory backup to local Library…'));
 const id=await save(name,file);
 if(!id)throw Error(ui('Backup was not saved. Transfer blocked.'));
 const stored=await load(id);
 if(!stored||stored.name!==name||stored.file?.kind!=='backup')throw Error(ui('Backup could not be reopened. Transfer blocked.'));
 const raw=stored.file.payload,verified=await validate(raw);
 if(verified.sha!==sha256||raw.model!==client.model||raw.firmware!==client.firmware||raw.createdAt!==stamp||raw.reason!==file.reason)throw Error(ui('Backup verification failed. Transfer blocked.'));
 // No hardware writer is connected in P05. Future caller must use the same
 // device lock, validate targets and confirm no intervening changes before write.
 progress(ui('Safety backup saved and verified · ')+index.patterns+ui('/16 occupied patterns'));
 if(transfer)await transfer({backupId:id,sha256});
 return {id,name,file};
}
