// SPDX-License-Identifier: GPL-3.0-only
// WebKit can leave an early resume() pending until an eligible touch ends.
// Retry within that gesture, even if the first promise has not settled.
export function resumePreview(ctx, events=document, timeout=10000){
 if(ctx.state==='running')return Promise.resolve();
 if(!ctx.addEventListener)return ctx.resume();
 return new Promise((resolve,reject)=>{
  const gestures=['pointerup','touchend','click'];
  let done=false;
  function finish(error){
   if(done)return;
   done=true;
   clearTimeout(timer);
   for(const type of gestures)events.removeEventListener(type,attempt,true);
   ctx.removeEventListener('statechange',check);
   if(error)reject(error);else resolve();
  }
  function check(){
   if(ctx.state==='running')finish();
   if(ctx.state==='closed')finish(Error('Cancelled'));
  }
  function attempt(){
   check();
   if(done)return;
   ctx.resume().then(check,error=>{
    if(!done&&error.name!=='NotAllowedError')finish(error);
   });
  }
  const timer=setTimeout(()=>finish(Error('Audio initialization timeout')),timeout);
  ctx.addEventListener('statechange',check);
  for(const type of gestures)events.addEventListener(type,attempt,true);
  attempt();
 });
}

// The iOS selection recognizer may choose a nearby label even when the key
// itself isn't selectable. Only suppress gestures that start on this keyboard.
// Keep pointer events for notes and touchend for Web Audio activation.
export function guardPreviewTouches(keybed,presets,doc=document,win=window){
 const touches=new Set();
 let guarding=false,timer;
 const editable=el=>el?.closest?.('input,textarea,select,[contenteditable="true"]');
 function clearSelection(){
  if(!guarding)return;
  const s=doc.getSelection();
  if(!s||s.isCollapsed||editable(s.anchorNode?.parentElement)||editable(s.focusNode?.parentElement))return;
  if(presets.contains(s.anchorNode)||presets.contains(s.focusNode))s.removeAllRanges();
 }
 function reset(){
  clearTimeout(timer);
  touches.clear();
  guarding=false;
  presets.classList.remove('playing-keys');
 }
 function prevent(e){if(e.cancelable)e.preventDefault();}
 keybed.addEventListener('touchstart',e=>{
  prevent(e);
  clearTimeout(timer);
  for(const t of e.changedTouches)touches.add(t.identifier);
  guarding=true;
  clearSelection();
  presets.classList.add('playing-keys');
 },{passive:false});
 keybed.addEventListener('touchmove',prevent,{passive:false});
 function release(e){
  for(const t of e.changedTouches)touches.delete(t.identifier);
  if(!touches.size){
   clearSelection();
   // WebKit may start word selection just after the second tap ends.
   clearTimeout(timer);
   timer=setTimeout(reset,400);
  }
 }
 for(const type of ['touchend','touchcancel'])keybed.addEventListener(type,release);
 for(const type of ['selectstart','contextmenu'])presets.addEventListener(type,e=>{
  if(guarding&&!editable(e.target))prevent(e);
 },true);
 presets.addEventListener('pointerdown',e=>{
  if(guarding&&!touches.size&&!keybed.contains(e.target))reset();
 },true);
 doc.addEventListener('selectionchange',clearSelection);
 win.addEventListener('blur',reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();});
}

// Each press owns its delayed note-off. Stop, cancellation and a new attack
// on the same key invalidate the old press, including any pending startup.
export function previewKeyboard(prepare,sendNote,onError){
 const presses=new Map();
 function cancel(n){
  const p=presses.get(n);
  if(!p)return;
  presses.delete(n);
  clearTimeout(p.timer);
  if(p.node)sendNote(p.node,n,false);
 }
 function release(n,p){
  p.released=true;
  if(!p.node)return;
  // A tap can end between audio blocks. Give it an audible attack.
  const ms=p.minimum-(performance.now()-p.started);
  if(ms<=0)cancel(n);
  else p.timer=setTimeout(()=>{if(presses.get(n)===p)cancel(n);},ms);
 }
 function reset(){for(const n of presses.keys())cancel(n);}
 function bind(button,n){
  button.onpointerdown=async event=>{
   event.preventDefault();
   button.setPointerCapture(event.pointerId);
   cancel(n);
   const p={id:event.pointerId,minimum:event.pointerType==='touch'?90:0};
   try{
    // Starting a fresh preview stops the previous session synchronously.
    const pending=prepare();
    presses.set(n,p);
    const node=await pending;
    if(presses.get(n)!==p)return;
    p.node=node;
    p.started=performance.now();
    sendNote(node,n,true);
    // A tap completed while the worklet loaded. Play it once, briefly.
    if(p.released){p.minimum=150;release(n,p);}
   }catch(error){
    if(presses.get(n)===p){cancel(n);if(error.message!=='Cancelled')onError(error);}
   }
  };
  button.onpointerup=event=>{
   const p=presses.get(n);
   if(p?.id!==event.pointerId)return;
   if(!p.released)release(n,p);
  };
  button.onpointercancel=button.onlostpointercapture=event=>{
   const p=presses.get(n);
   if(p?.id===event.pointerId&&!p.released)cancel(n);
  };
 }
 return {bind,reset};
}
