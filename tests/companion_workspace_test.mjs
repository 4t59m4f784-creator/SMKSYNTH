// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decodeWorkspace} from '../web/companion/workspace.js';
import {fromSession} from '../web/companion/codec.js';
const read=path=>readFile(new URL('../web/'+path,import.meta.url));
const factory=fromSession(await read('simulator/factory-session.bin'));
const project=JSON.parse(await read('companion/included/Padrini_SMK_-_Patterns_and_Presets.smkproject')).payload;
const collection=JSON.parse(await read('companion/included/SMKSYNTH-Amber37.smkbank')).payload;
const saved={
 version:1,active:'synth',tab:'presets',view:'collection',collection,
 banks:{project:{doc:factory},synth:{doc:project,selected:8,manual:125,tempo:'manual',changed:true}},
 ui:{cursor:4,autoPreview:true,fields:{search:'PAD'}},
 usbSnapshot:{bank:project},busy:true,playing:true,writeOne:true
};
const state=decodeWorkspace(saved);
assert.equal(state.active,'synth');
assert.equal(state.banks.project.doc.patterns.filter(Boolean).length,5);
assert.equal(state.banks.synth.doc.patterns.filter(Boolean).length,16);
assert.equal(state.banks.synth.doc.presets.length,45);
assert.equal(state.banks.synth.selected,8);
assert.equal(state.banks.synth.changed,true);
assert.equal(state.banks.synth.manual,125);
assert.deepEqual(state.banks.synth.doc.patterns[8],project.patterns[8]);
assert.equal(state.collection.presets.length,57);
assert.equal(state.ui.fields.search,'PAD');
assert.equal(state.ui.autoPreview,true);
assert.equal(state.view,'collection');
for(const key of ['usbSnapshot','busy','playing','writeOne'])assert.ok(!(key in state));
assert.equal(decodeWorkspace({...saved,banks:{project:{doc:factory}}}).active,'project');
assert.equal(decodeWorkspace({...saved,tab:'recovery'}).tab,'patterns');
assert.throws(()=>decodeWorkspace({...saved,version:99}));
assert.throws(()=>decodeWorkspace({...saved,banks:{project:{doc:{patterns:[]}}}}));
assert.equal(decodeWorkspace(null),null);
console.log('PASS local workspace restoration, data validation and no live instrument state');
