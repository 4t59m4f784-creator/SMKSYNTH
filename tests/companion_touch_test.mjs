// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {guardPreviewTouches,previewKeyboard,resumePreview} from '../web/companion/preview-input.js';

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

// iOS can select text close to a held key, or after a rapid second tap.
const bed=new EventTarget(), presets=new EventTarget(), doc=new EventTarget(), win=new EventTarget();
const label={}, outside={}, editable={parentElement:{closest:()=>true}};
const selection={isCollapsed:false,anchorNode:label,focusNode:label,removeAllRanges(){this.isCollapsed=true;}};
doc.getSelection=()=>selection;
let active=false;
bed.contains=node=>node===bed;
presets.contains=node=>node===label||node===editable;
presets.classList={add(){active=true;},remove(){active=false;}};
guardPreviewTouches(bed,presets,doc,win);
function gesture(type,id){
  const ev=new Event(type,{cancelable:true});
  ev.changedTouches=[{identifier:id}];
  return bed.dispatchEvent(ev);
}
assert.equal(gesture('touchstart',1),false);
assert.ok(active&&selection.isCollapsed);
assert.equal(gesture('touchmove',1),false);
gesture('touchstart',2);
assert.equal(gesture('touchend',1),true);
await wait(440);
assert.ok(active);
for(const node of [outside,editable,label]){
  Object.assign(selection,{isCollapsed:false,anchorNode:node,focusNode:node});
  doc.dispatchEvent(new Event('selectionchange'));
  assert.equal(selection.isCollapsed,node===label);
}
gesture('touchcancel',2);
assert.equal(presets.dispatchEvent(new Event('selectstart',{cancelable:true})),false);
await wait(440);
assert.ok(!active);
assert.equal(presets.dispatchEvent(new Event('selectstart',{cancelable:true})),true);
gesture('touchstart',3);
win.dispatchEvent(new Event('blur'));
assert.ok(!active);
console.log('PASS preset selection guard, multitouch, cancellation, blur and editing');
