// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {previewKeyboard,resumePreview} from '../web/companion/preview-input.js';

const gestures=new EventTarget(), ctx=new EventTarget();
ctx.state='suspended';
let attempts=0;
ctx.resume=async()=>{
  if(++attempts===1)return new Promise(()=>{});
  ctx.state='running';
};
const unlocking=resumePreview(ctx,gestures,500);
gestures.dispatchEvent(new Event('touchend'));
await unlocking;
gestures.dispatchEvent(new Event('click'));
assert.equal(attempts,2);
ctx.state='suspended';
ctx.resume=()=>new Promise(()=>{});
await assert.rejects(resumePreview(ctx,gestures,10),/timeout/);
const closing=resumePreview(ctx,gestures);
ctx.state='closed';
ctx.dispatchEvent(new Event('statechange'));
await assert.rejects(closing,/Cancelled/);

let ready, startup;
const cold=()=>{startup=new Promise(resolve=>{ready=resolve;});};
const notes=[], errors=[];
const keys=previewKeyboard(()=>startup,(_,n,on)=>notes.push(on?n:-n),err=>errors.push(err));
function key(n){
  const b={setPointerCapture(){}};
  keys.bind(b,n);
  return (type,id=1,pointerType='touch')=>b['onpointer'+type]?.({preventDefault(){},pointerId:id,pointerType});
}
const c=key(60), e=key(64);
cold();
const first=c('down');
c('up');
ready({});
await first;
assert.deepEqual(notes,[60]);
await wait(185);
assert.deepEqual(notes.splice(0),[60,-60]);

cold();
const cancelled=c('down');
c('cancel');
const stopped=e('down',2);
keys.reset();
ready({});
await Promise.all([cancelled,stopped]);
assert.deepEqual(notes,[]);

await c('down');
c('up');
await c('down',3);
await e('down',4);
c('cancel',1); // stale pointer, same note
await wait(130);
assert.deepEqual(notes,[60,-60,60,64]);
c('up',3);
e('cancel',4);
assert.deepEqual(notes.splice(0),[60,-60,60,64,-60,-64]);

const b={setPointerCapture(){}};
keys.bind(b,67);
const ev={pointerId:8,preventDefault(){}};
await b.onpointerdown(ev);
b.onlostpointercapture(ev);
keys.reset();
assert.deepEqual(notes,[67,-67]);
assert.deepEqual(errors,[]);
console.log('PASS preview unlock, cold tap, stop, repeat, chord, cancel and capture loss');
