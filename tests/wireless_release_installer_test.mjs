// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {PINS, PENDING, chooseOperation, readPending, validate} from '../web/install/service.js';
import {PENDING as OLD_PENDING, chooseOperation as oldOperation} from '../web/install/legacy-1-3-1/service.js';
import {PENDING as V140_PENDING, chooseOperation as version140Operation, PINS as V140_PINS} from '../web/install/legacy-1-4-0/service.js';
import * as v150 from '../web/install/legacy-1-5-0/service.js';
globalThis.crypto ??= webcrypto;

assert.notEqual(PENDING, OLD_PENDING);
assert.notEqual(PENDING, V140_PENDING);
const oldLoader = {model:'ota-SMK-37 Pro', text:'ota-SMK-37 Pro_900'};
const oldResume = {model:'pro', kind:'update', source:'SMK-37 Pro_19668', sha:V140_PINS.pro.update.sha};
assert.equal(version140Operation(oldLoader,oldResume).mode,'resume');
assert.throws(() => chooseOperation(oldLoader,oldResume));
for (const [model, config] of Object.entries(PINS)) {
    const target = config.model + '_19697';
    for (const kind of ['release', 'update']) {
        const pin = config[kind];
        const pkg = await validate(readFileSync(new URL('../web/install/' + pin.url, import.meta.url)), model, kind);
        assert.equal(pkg.product, target);
        const origin = config.model + (kind === 'release' ? '_016' : '_19668');
        assert.equal(chooseOperation({model: config.model, text: origin}).kind, kind);
        const pending = readPending({getItem: () => JSON.stringify({model, kind, source: origin, sha: pin.sha})});
        const loader = 'ota-' + config.model;
        assert.equal(chooseOperation({model: loader, text: loader + '_900'}, pending).mode, 'resume');
    }
}
for (const origin of ['19669','19673','19674','19675','19676','19677','19678','19679','19680','19681','19682','19683','19684']) {
    const model = 'SMK-37 Pro';
    assert.equal(chooseOperation({model, text: model + '_' + origin}).kind, 'update');
}
assert.throws(() => chooseOperation({model:'SMK-37 Elite',text:'SMK-37 Elite_19681'}));
assert.equal(oldOperation({model:'SMK-37 Pro',text:'SMK-37 Pro_016'}).kind, 'release');
console.log('PASS Companion and legacy installer package identities, checksums, CRCs and resume routing.');

for(const model of ['SMK-37 Pro','SMK-37 Elite']){
 for(const version of ['19684','19696','19697'])assert.equal(chooseOperation({model,text:model+'_'+version}).kind,'update');
}
assert.throws(()=>chooseOperation({model:'SMK-37 Elite',text:'SMK-37 Elite_19845'}));

assert.notEqual(PENDING,v150.PENDING);
for(const [model,config] of Object.entries(v150.PINS)){
  const loader={model:'ota-'+config.model,text:'ota-'+config.model+'_900'};
  for(const kind of ['release','update']){
    const pin=config[kind];
    const source=config.model+(kind==='release'?'_016':'_19684');
    const image=readFileSync(new URL('../web/install/legacy-1-5-0/'+pin.url,import.meta.url));
    assert.equal((await v150.validate(image,model,kind)).product,config.model+'_19696');
    const record={model,kind,source,sha:pin.sha};
    assert.equal(v150.chooseOperation(loader,record).mode,'resume');
    assert.throws(()=>chooseOperation(loader,record));
    await assert.rejects(validate(image,model,kind));
  }
}
