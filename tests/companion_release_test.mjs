import assert from 'node:assert/strict';
import {readFile as bytes} from 'node:fs/promises';
import {supportedIdentity} from '../web/backup/compatibility.js';
import {c1Identity} from '../web/companion/send.js';
import {c2Identity} from '../web/companion/pattern-send.js';
import {isC3} from '../web/companion/preset-write.js';
import {isC2} from '../web/companion/restore.js';
import {readFile,makeFile,projectPayload} from '../web/companion/codec.js';

const models=['SMK-37 Pro','SMK-37 Elite'];
for(const model of models)for(const firmware of ['19696','19697']){
  const text=model+'_'+firmware;
  for(const accepts of [supportedIdentity,c1Identity,c2Identity,isC3,isC2]){
    assert(accepts({model,text}));
    for(const mismatch of ['FM-1',...models.filter(m=>m!==model)]){
      assert(!accepts({model:mismatch,text}));
    }
    for(const version of ['196960','196970','19695','19698'])assert(!accepts({model,text:model+'_'+version}));
  }
}
for(const [name,count,patterns] of [
  ['Padrini_SMK_1.smkbank',49,0],
  ['Padrini_SMK_-_Patterns_and_Presets.smkproject',45,16],
  ['SMKSYNTH-Amber37.smkbank',57,0],
  ['SMKSYNTH-Amber37.smkproject',57,5]
]){
  const data=await bytes(new URL('../web/companion/included/'+name,import.meta.url));
  const loaded=await readFile(new Blob([data]));
  assert.equal(loaded.kind,patterns?'project':'collection');
  assert.equal((loaded.doc||loaded).presets.length,count);
  if(patterns){
    assert.equal(loaded.doc.patterns.filter(Boolean).length,patterns);
    const copy=await makeFile('project',projectPayload(loaded.doc));
    const restored=await readFile(new Blob([JSON.stringify(copy)]));
    assert.deepEqual(restored.doc.patterns,loaded.doc.patterns);
    assert.deepEqual(restored.doc.presets,loaded.doc.presets);
  }
  const changed=JSON.parse(data);
  changed.sha256='0'.repeat(64);
  await assert.rejects(readFile(new Blob([JSON.stringify(changed)])));
}
console.log('PASS Companion 1.5.0 and 1.5.1 identities, included sounds, projects and checksum rejection');

// Navigation belongs in the page header. An unclosed logo link can wrap
// the whole dialog, clip its buttons and navigate away on the next tap.
const html=await bytes(new URL('../web/companion/index.html',import.meta.url),'utf8');
for(const [id,close] of [['usbDialog','usbExit'],['recovery','restoreCancel']]){
  const dialog=html.split(`<dialog id="${id}"`)[1]?.split('</dialog>')[0];
  assert.ok(dialog?.includes(`id="${close}"`),id);
  assert.doesNotMatch(dialog,/<a\b/i,id);
  assert.match(dialog,/<div class="brand-logo">\s*<img [^>]*>\s*<\/div>/,id);
}
console.log('PASS USB read and restore dialogs have non-navigating, self-contained logos');
