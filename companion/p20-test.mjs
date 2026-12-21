import assert from 'node:assert/strict';
import fs from 'node:fs';
import {communicationLog} from './dist/companion/communication-log.js';
const html=fs.readFileSync('dist/companion/index.html','utf8');
assert(html.includes('Save pattern bank to SMK'));
assert(!html.includes('Send pattern bank'));
const els={};
global.document={getElementById:id=>{assert(html.includes('id="'+id+'"'));return els[id]??={};}};
for(const id of ['usb','bank','send','one','pt','restore']){
 const log=communicationLog(id,'Test');
 log.track({model:'SMK',firmware:'C3',stats:{commands:45,rxBytes:123,retries:2,reopens:1,interruptions:['CMD 6 expired']}});
 log.track({model:'SMK',firmware:'C3',stats:{commands:5,retries:3,txBytes:20}});
 assert.equal(log.phase('Checking · Sector 2 / 70'),'Reading keyboard…');
 assert.equal(log.phase('Reading · Preset sector 1 / 2'),'Reading preset slots…');
 assert.equal(log.phase('Reconnecting USB · 1/2 · rechecking data'),'Reconnecting to keyboard…');
 assert.equal(log.error(Object.assign(Error('Retry'),{code:3})),'Retry');
 const body=els[id+'Stats'].textContent;
 for(const s of ['50 requests','5 retries','1 reconnects','CMD 6 expired','Sector 2 / 70','20 B sent','123 B received','Code 3 · Retry'])assert(body.includes(s),s);
 assert.equal(els[id+'Log'].open,false);
 assert.equal(els[id+'Log'].hidden,false);
 communicationLog(id,'Next');assert.equal(els[id+'Stats'].textContent,'');
}
console.log('PASS P20 · all six logs, labels, reconnect, errors and resets');
