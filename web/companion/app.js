import {openWorkspace} from './workspace.js?v=1';
import {shelfState,restoreShelf,prepareShelves,finishShelves,ordered,shelfGroup,shelfRow,sleeve,includedReady,amberDescription} from './shelves.js?v=workspace1';
import {previewBuild} from './live-steps.js?v=a3';
import {openStudio} from './studio.js?v=workspace1';
import {ui,language,bindLanguage} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {patchName,fromSession,fromBank,readFile,session,patternInfo,libraryPresets,makeFile,projectPayload,presetPayload,b64,editorDocument,factoryCatalog,instrumentCatalog,scenePreset,bytes} from './codec.js?v=1.5.1';
import {readPreview,seedVerifiedBank} from './usb-read.js?v=1.5.1';
import {comparison,destination} from './compare.js?v=1.5.1';
import {guardPreviewTouches,previewKeyboard,resumePreview} from './preview-input.js?v=keys2';
import {phraseFor,PHRASES} from './preview.js';
import {groupedDocuments,collectionSounds,collectionMeta} from './library-model.js?v=p12';
import * as lib from './storage.js?v=p19';
import {withVerifiedPatternBackup} from './transfer-safety.js?v=1.5.1';
import {digest} from '../backup/client.js?v=1.5.1';
import {ReadSession} from './read-session.js?v=1.5.1';
import {supportedIdentity} from '../backup/compatibility.js?v=1.5.1';
import {findCompanion} from './discovery.js';
const $=id=>document.getElementById(id), colors=['#7dbaff','#ecb462','#7fd2aa','#ba97f3'];
const displayOrigin=p=>p.kind==='collection'?p.origin:ui(p.origin);
const previewGain=.38;
const legacyVolumeKey='smksynth.companion.patternVolume';
const patternVolumeKey=legacyVolumeKey+'.unity';
const volumeSlider=$('patternVolume');
const validPercent=(value,max=100)=>/^(?:0|[1-9][0-9]{0,2})$/.test(value) && Number(value)<=max;
try{
 const saved=localStorage.getItem(patternVolumeKey);
 if(validPercent(saved,Number(volumeSlider.max)))volumeSlider.value=saved;
 else {
  // The previous slider's maximum was 0.38. Preserve listening level on upgrade.
  const old=localStorage.getItem(legacyVolumeKey);
  if(validPercent(old))volumeSlider.value=String(Math.round(Number(old)*.38));
  localStorage.setItem(patternVolumeKey,volumeSlider.value);
 }
}catch{}
function patternGain(){return volumeSlider.valueAsNumber/100;}
function showPatternVolume(){
 const value=volumeSlider.value+'%';
 $('patternVolumeValue').textContent=value;
 volumeSlider.setAttribute('aria-valuetext',value);
 const label=language==='pt-BR'?'Volume master · somente na escuta de patterns no Companion':'Master volume · only for pattern playback in Companion';
 volumeSlider.setAttribute('aria-label',label);
 volumeSlider.title=label;
 $('patternVolumeValue').style.color=volumeSlider.valueAsNumber>100?'#ffbf73':'';
}
bindLanguage(()=>{
 showPatternVolume();
 for(const id of ['category','categoryFilter','previewStyle','batchCategory'])
  for(const option of $(id).options)if(categories.includes(option.value))option.text=ui(option.value);
 if(project){renderProject();renderPresets();sessionNotice();}
 if(tab==='library')void renderLibrary();
 for(const b of document.querySelectorAll('.fxToggle'))b.textContent='FX Bypass · '+ui(fxBypass?'On':'Off');
 $('play').textContent='▶ PLAY';
 if(!playing)$('transportInfo').textContent=ui('Stopped');
 if(editorFrame)$('editorStatus').textContent=editorPreset?ui('Part A · Start the simulator below. Edit, then save the current sound to Library or compare it with an SMK slot.'):ui('Session loaded. Start the simulator, edit and save, then apply.');
 editorFrame?.contentWindow?.postMessage({t:'companion-language',lang:language},location.origin);
 void updateBankButton().catch(()=>{});
 status(language==='pt-BR'?'Português (Brasil)':'English');
});
const categories=['Uncategorized','Bass','Lead','Pad','Poly','Keys','Strings','Brass','Organ','Pluck','Sequence','FX','Drums','Other'];

let editorFrame=null,editorDoc=null,editorPreset=null,editorPresetId=null,defaultPreferences=null,manualBpm=120,scopeGain=1,monitorMute=0,monitorSolo=0;
let factorySounds=[],view='instrument',collection=null,savedRows=[],categoryMap=new Map(),pendingSlot=null,playing=false,liveBpm=null;
let project, sounds=[],selected=0,chosen=null, extras=[], tab='patterns', selectedPresets=new Set(), audio=null, generation=0, busy=false;
const status=s=>$('status').textContent=ui(s);
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
for(const c of categories){$('category').add(new Option(ui(c),c));$('categoryFilter').add(new Option(ui(c),c));$('previewStyle').add(new Option(ui(c),c));$('batchCategory').add(new Option(ui(c),c));}
const blank=()=>{scopeGain=1;document.querySelectorAll('.scope').forEach(c=>{const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);});document.querySelectorAll('.scope-meter').forEach(e=>e.textContent='—');};
function stop(){
 presetStart=null;keys.reset();

 generation++;pendingSlot=null;playing=false;liveBpm=null;monitorMute=monitorSolo=0;if(audio){const {ctx,worklet}=audio;worklet?.port.postMessage({t:'shutdown'});worklet?.disconnect();void ctx.close().catch(()=>{});audio=null;}
 blank();document.querySelectorAll('.track i').forEach(e=>e.style.width='0');$('play').textContent='▶ PLAY';$('transportInfo').textContent=ui('Stopped');document.querySelectorAll('.pad.queued').forEach(p=>p.classList.remove('queued'));renderMonitor();
}
function draw(m){if(studioHost?.tick){studioHost.tick(m);return;}const canvas=document.querySelector('#'+tab+' .scope');if(!canvas)return;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;const peak=m.peak||0;
 // Visual gain only, with fast attack and slower release. Noise floor prevents idle amplification.
 const target=peak>.0005?Math.min(128,.85/peak):1;scopeGain=target<scopeGain?target:scopeGain+(target-scopeGain)*.45;
 c.clearRect(0,0,w,h);c.strokeStyle='#345160';c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
 c.strokeStyle='#7be9bb';c.lineWidth=1.6;c.beginPath();m.wave.forEach((v,i)=>{const x=i*w/Math.max(1,m.wave.length-1),y=h*(.5-Math.max(-1,Math.min(1,v*scopeGain))*.47);i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();
 const meter=document.querySelector('#'+tab+' .scope-meter');if(meter)meter.textContent=peak>.0005?(ui('PEAK ')+(20*Math.log10(peak)).toFixed(1)+' dBFS · '+scopeGain.toFixed(1)+'×'):ui('SILENCE');
 if(tab==='patterns'){
 if(audio?.mode==='pattern'){playing=!!m.running;liveBpm=m.bpm;
  const next=m.pattern-1;if(playing&&next>=0&&next<16&&next!==selected){monitorMute=monitorSolo=0;selected=next;pendingSlot=null;renderProject();}
  if(m.queue)pendingSlot=m.queue-1;else if(pendingSlot===selected)pendingSlot=null;
  if(playing&&$('tempoMode').value==='pattern'&&document.activeElement!==$('bpm'))$('bpm').value=m.bpm;
  $('transportInfo').textContent=playing?ui('PLAYING P')+String(selected+1).padStart(2,'0')+' · '+m.bpm+' BPM'+(pendingSlot!==null?ui(' · NEXT P')+String(pendingSlot+1).padStart(2,'0'):''):ui('Stopped');
  renderMonitor();document.querySelectorAll('.pad').forEach((p,i)=>{p.classList.toggle('queued',i===pendingSlot);const em=p.querySelector('em');if(em)em.textContent=i===pendingSlot?ui('QUEUED'):project.patterns[i]?ui('SAVED'):ui('EMPTY');});
 }
 const lengths=patternInfo(project.patterns[selected])?.lengths||[];document.querySelectorAll('.track i').forEach((e,i)=>e.style.width=m.running&&lengths[i]?Math.min(100,100*(m.position[i]+1)/lengths[i])+'%':'0');}}

let fxBypass=false;
for(const b of document.querySelectorAll('.fxToggle'))b.onclick=()=>{
 remember();
 fxBypass=!fxBypass;
 for(const el of document.querySelectorAll('.fxToggle')){
  el.setAttribute('aria-pressed',String(fxBypass));el.textContent='FX Bypass · '+(fxBypass?ui('On'):ui('Off'));
 }
 send({t:'fx-bypass',value:fxBypass});
};
let wasmPromise;
function getWasm(){return wasmPromise??=fetch('../simulator/obervave-voice.wasm').then(r=>{if(!r.ok)throw Error(ui('Engine missing'));return r.arrayBuffer();});}
async function start(store,mode,draft=null){
 stop();const token=generation;let ctx,worklet;
 try{
  if(!window.AudioContext||!window.AudioWorkletNode||!window.isSecureContext)throw Error(ui('Use Chrome/Edge via localhost or HTTPS for audio.'));
  ctx=new AudioContext({sampleRate:44100,latencyHint:'interactive'});audio={ctx,worklet:null,mode,token};
  if(mode==='pattern')await ctx.resume();else await resumePreview(ctx);
  if(ctx.sampleRate!==44100)throw Error(ui('44.1 kHz output not available.'));
  const wasm=await getWasm();await ctx.audioWorklet.addModule('./audio-worklet.js?v=studio3');
  const studio=draft&&await digest(wasm)===previewBuild?{build:previewBuild,data:bytes(draft.data),slot:draft.slot}:null;
  if(token!==generation)throw Error('Cancelled');
  worklet=new AudioWorkletNode(ctx,'smksynth-companion',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{wasm,store,mode,studio,fxBypass,tempoMode:$('tempoMode').value,monitorBase:project?.patterns.map(r=>r?{mute:patternInfo(r).mixMute,solo:patternInfo(r).mixSolo,levels:patternInfo(r).mixLevels}:{mute:0,solo:0,levels:[100,100,100,100]})}});
  audio.worklet=worklet;
  const gain=audio.outputGain=ctx.createGain();
  gain.gain.value=mode==='pattern'?patternGain():previewGain;
  worklet.connect(gain).connect(ctx.destination);
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error(ui('Audio initialization timeout'))),10000);worklet.port.onmessage=({data:m})=>{if(token!==generation){clearTimeout(timeout);reject(Error('Cancelled'));return;}if(m.t==='ready'){worklet.live=!!m.live;clearTimeout(timeout);resolve();}else if(m.t==='studio-sync'){studioHost?.sync?.(m);}else if(m.t==='error'){clearTimeout(timeout);reject(Error(m.message));status(m.message);}else if(m.t==='monitor-reset'){monitorMute=monitorSolo=0;renderMonitor();}else if(m.t==='meter')draw(m);};});
  if(token!==generation)throw Error('Cancelled');return worklet;
 }catch(e){if(token===generation){stop();status(e.message);}else if(ctx?.state!=='closed')void ctx.close().catch(()=>{});throw e;}
}
const send=(m)=>audio?.worklet?.port.postMessage(m);
function buttonState(){const info=project&&patternInfo(project.patterns[selected]);$('play').disabled=!info?.sceneValid||info.parts.some(p=>p.engine==='VOICE (legacy)');$('exportDaw').disabled=$('openStudio').disabled=$('sendPattern').disabled=$('play').disabled;for(const id of ['expPreset','audition','savePreset','editPreset','comparePreset','sendPreset','category'])$(id).disabled=!chosen;$('expCollection').disabled=!selectedPresets.size;}
const tr=(en,pt)=>language==='pt-BR'?pt:en;
const tabs=['patterns','presets','library','simulator'];
const compact=()=>window.matchMedia?.('(max-width:739px), (max-height:500px) and (max-width:1024px)').matches;
const positions={};
let listTop=0,autoPreview=false;
function resizeDock(){
 const dock=$('previewPanel');
 const height=tab==='presets'&&compact()?dock.offsetHeight:0;
 document.documentElement?.style.setProperty('--dock-h',height+'px');
}
if(window.ResizeObserver)new ResizeObserver(resizeDock).observe($('previewPanel'));
window.addEventListener('resize',resizeDock);
function expandPreview(expanded){
 $('previewPanel').classList.toggle('expanded',expanded);
 $('previewPanel').scrollTop=0;
 remember();
 $('previewMore').setAttribute('aria-expanded',String(expanded));
 $('previewMore').querySelector('span').textContent=expanded?ui('Close'):tr('More','Mais');
 resizeDock();
}
$('previewMore').onclick=()=>expandPreview($('previewMore').getAttribute('aria-expanded')!=='true');
function setTab(t){
 if(!tabs.includes(t))return;
 if(tab==='simulator'&&t!==tab&&editorFrame){
  if(!confirm(ui('Close the simulator? Unapplied edits will be discarded.')))return;
  closeEditor();
 }
 const switching=tab!==t;
 if(switching){
  if(sessionReady)positions[tab]=window.scrollY||0;
  if(sessionReady&&window.history&&t!=='library'&&['#library','#community'].includes(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
  if(tab==='presets'){listTop=$('presetList').scrollTop;expandPreview(false);}
  stop();
 }
 tab=t;
 for(const b of document.querySelectorAll('#workspaceNav button')){
  b.classList.toggle('active',b.dataset.tab===t);
  if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 for(const s of document.querySelectorAll('main > section'))s.hidden=s.id!==t;
 resizeDock();
 const loaded=t==='library'?renderLibrary():null;
 if(t==='presets')$('presetList').scrollTop=listTop;
 if(sessionReady&&switching&&window.scrollTo){
  const y=t==='presets'?Math.max(navTop(),positions[t]??previewTop()):positions[t]??navTop();
  window.scrollTo(0,y);
  if(loaded)loaded.then(()=>{if(tab===t)window.scrollTo(0,y);});
 }
 remember();
 return loaded;
}
function previewTop(){
 const y=navTop();
 if(!compact()){
  const bottom=$('keys').getBoundingClientRect().bottom+scrollY;
  return Math.max(y,bottom+18-innerHeight);
 }
 // Even in landscape leave room for the first results above the keyboard.
 const first=$('presetList').getBoundingClientRect().top+scrollY;
 const room=innerHeight-$('previewPanel').offsetHeight;
 if(first+112<=room+y)return y;
 const top=$('workspaceNav').offsetHeight+10;
 for(const selector of ['#presetViews','.preset-browser','.filters','#presetList']){
  const start=$('presets').querySelector(selector).getBoundingClientRect().top+scrollY-top;
  if(first+112<=room+start||selector==='#presetList')return Math.max(y,start);
 }
}
function navTop(){
 const toolbar=document.querySelector('.toolbar');
 return toolbar.offsetTop+toolbar.offsetHeight+parseFloat(getComputedStyle(toolbar).marginBottom);
}
for(const b of document.querySelectorAll('#workspaceNav button'))b.onclick=()=>{
 if(tab===b.dataset.tab){window.scrollTo(0,navTop());return;}
 setTab(b.dataset.tab);
};
function masterBpm(){return project?.globals?Math.min(240,Math.max(40,atob(project.globals).charCodeAt(2)||120)):120;}
showPatternVolume();
volumeSlider.oninput=()=>{
 showPatternVolume();
 if(audio?.mode==='pattern' && audio.outputGain){
  const param=audio.outputGain.gain, now=audio.ctx.currentTime;
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
  else {const current=param.value;param.cancelScheduledValues(now);param.setValueAtTime(current,now);}
  param.linearRampToValueAtTime(patternGain(),now+.015);
 }
};
volumeSlider.onchange=()=>{try{localStorage.setItem(patternVolumeKey,volumeSlider.value);}catch{}};
function effectiveBpm(){const mode=$('tempoMode').value;return mode==='manual'?manualBpm:mode==='pattern'?(patternInfo(project?.patterns[selected])?.bpm||masterBpm()):masterBpm();}
function refreshBpm(){if($('tempoMode').value!=='manual')$('bpm').value=effectiveBpm();else $('bpm').value=manualBpm;}
function renderMonitor(){
 const live=!!audio?.worklet&&audio.mode==='pattern'&&playing;
 for(const p of document.querySelectorAll('#parts .part')){const i=Number(p.dataset.part),m=!!(monitorMute&(1<<i)),so=!!(monitorSolo&(1<<i));p.classList.toggle('mon-silent',m||(!!monitorSolo&&!so));p.classList.toggle('mon-solo',so);
 for(const b of p.querySelectorAll('.mon')){b.disabled=!live;b.setAttribute('aria-pressed',String(b.classList.contains('mute')?m:so));}}
 $('clearMonitor').disabled=!live||!(monitorMute|monitorSolo);
}
function toggleMonitor(i,type){if(!playing)return;if(type==='mute')monitorMute^=1<<i;else monitorSolo^=1<<i;send({t:'monitor',mute:monitorMute,solo:monitorSolo});renderMonitor();}
$('clearMonitor').onclick=()=>{monitorMute=monitorSolo=0;send({t:'monitor',mute:0,solo:0});renderMonitor();};
// The USB working copy is separate from both the file and the A/B read cache.
const banks={project:null,synth:null};
let activeBank='project';
const displayProject=()=>project.source.firmware==='factory'&&project.name==='Factory demos'?ui(project.name):project.name;
const bankTitle=k=>k==='synth'?ui('My Synth'):ui('Project');
function drawBanks(){
 remember();
 for(const k of ['synth','project']){
  const bank=banks[k],doc=bank?.doc;
  const note=!bank?ui('Read SMK via USB'):(k==='synth'?(doc.source.model||'SMK')+(bank.cached?tr(' · Local copy · ',' · Cópia local · '):ui(' · Read '))+bank.time:doc.name==='Factory demos'&&doc.source.firmware==='factory'?ui(doc.name):doc.name)
   +' · '+doc.patterns.filter(Boolean).length+'/16 patterns'+(bank.changed?ui(' · Edited locally'):'');
  for(const area of ['patterns','presets']){
   const b=$(area+(k==='synth'?'Synth':'Project'));
   b.setAttribute('aria-pressed',String(activeBank===k));b.title=note;
   b.disabled=busy||(!bank&&k==='project');
   b.querySelector('span').textContent=k==='synth'&&bank?.cached?tr('Local copy · ','Cópia local · ')+bank.time:note;
  }
 }
 const label=bankTitle(activeBank).toUpperCase();
 $('patternBankLabel').textContent=label+(activeBank==='synth'?ui(' · LOCAL COPY'):'');
 $('slotLabel').textContent=label+ui(' · 99 SLOTS');
 $('editorSummary').textContent=bankTitle(activeBank)+' · '+displayProject()+ui(' · The simulator opens a local copy of this bank.');
}
function markChanged(){
 const bank=banks[activeBank];bank.changed=true;bank.version++;drawBanks();
}
function useBank(key,fresh=null){
 if(!fresh&&!banks[key])return;
 const old=banks[activeBank];
 if(old&&project){
  old.selected=selected;old.tempo=$('tempoMode').value;old.manual=manualBpm;
  if(view==='instrument'||view==='user'||view==='patterns'){
   old.view=view;old.cursor=sounds.indexOf(chosen);
  }
 }
 stop();
 if(fresh)banks[key]=fresh;
 activeBank=key;
 const bank=banks[key];project=bank.doc;selected=bank.selected;
 manualBpm=bank.manual??masterBpm();$('tempoMode').value=bank.tempo;
 switchView(bank.view);
 if(sounds[bank.cursor]){chosen=sounds[bank.cursor];renderPresets();}
 renderProject();
}
for(const area of ['patterns','presets'])for(const key of ['project','synth']){
 const b=$(area+(key==='synth'?'Synth':'Project'));
 b.onclick=()=>{
  if(busy||!project)return;
  if(!banks[key])return readDevice();
  if(key!==activeBank)useBank(key);
  else if(area==='presets'&&!['instrument','user','patterns'].includes(view))switchView('instrument');
  status(bankTitle(key)+' · '+displayProject()+ui(' · local preview'));
 };
}
function renderProject(){
 remember();
 drawBanks();
 $('source').textContent=bankTitle(activeBank)+' · '+displayProject()+' · '+ui(project.source.firmware||'1.0')+' · '+(project.source.model||'')+ui(' · local only');
 $('projectTitle').textContent=displayProject();$('counts').textContent=project.patterns.filter(Boolean).length+ui('/16 saved patterns · ')+project.presets.length+ui(' user overrides');
 $('pads').replaceChildren();
 project.patterns.forEach((r,i)=>{const p=node('button','pad '+(r?'saved ':'')+(selected===i?'active':''));p.setAttribute('aria-pressed',String(i===selected));p.append(node('b','',String(i+1).padStart(2,'0')),node('em','',r?ui('SAVED'):ui('EMPTY')));const dots=node('div','dots');if(r)patternInfo(r).lengths.forEach((n,t)=>{const el=node('i');el.style.background=n?colors[t]:'#45505f';dots.append(el);});if(r?.tag){p.append(node('span','pad-tag',r.tag));p.title='Pattern '+ptNumber(i)+' · '+r.tag;}p.append(dots);p.onclick=()=>{if(audio?.mode==='pattern'&&audio.worklet&&playing){const inf=patternInfo(r);if(!inf?.sceneValid||inf.parts.some(x=>x.engine==='VOICE (legacy)')){status(ui('This pattern cannot be auditioned.'));return;}if(i===selected&&pendingSlot===null)return;pendingSlot=i;send({t:'queue-pattern',slot:i});p.classList.add('queued');status(ui('Queued pattern ')+(i+1)+ui(' · next bar'));return;}stop();selected=i;renderProject();};$('pads').append(p);});
 const info=patternInfo(project.patterns[selected]);$('selectedPattern').textContent='Pattern '+String(selected+1).padStart(2,'0');const bpm=project.globals?atob(project.globals).charCodeAt(2):120;
 const tag=project.patterns[selected]?.tag;
 $('tagPattern').hidden=!info;$('tagPattern').textContent=tag?'Tag · '+tag+'  ✎':ui('+ Add tag');
 $('tempoInfo').textContent=info?(info.bpm?ui('Saved pattern BPM ')+info.bpm+' · ':ui('No per-pattern BPM · '))+'Master '+bpm+' BPM'+(!info.sceneValid?ui(' · Missing scene: preview disabled'):''):ui('Empty storage position');
 $('parts').replaceChildren();if(info)info.parts.forEach((p,i)=>{const el=node('div','part');el.dataset.part=i;el.style.setProperty('--c',colors[i]);el.append(node('small','',String.fromCharCode(65+i)+' · '+p.engine),node('b','',p.name));const track=node('div','track');track.append(node('i'));el.append(track,node('small','',info.lengths[i]+ui(' steps')));
 const actions=node('div','part-actions'),m=node('button','mon mute','M'),so=node('button','mon solo','S'),edit=node('button','',ui('Edit')),save=node('button','',ui('Save')),transfer=node('button','','A/B');
 m.title=ui('Temporary mute');so.title=ui('Temporary solo');m.onclick=()=>toggleMonitor(i,'mute');so.onclick=()=>toggleMonitor(i,'solo');transfer.disabled=!info.sceneValid;transfer.title=ui('Compare with a slot');transfer.onclick=()=>openComparison(categorized(scenePreset(project.patterns[selected],i)));
 edit.disabled=save.disabled=!info.sceneValid;edit.onclick=()=>openPresetEditor(categorized(scenePreset(project.patterns[selected],i)));
 save.onclick=attempt(async()=>{const p=categorized(scenePreset(project.patterns[selected],i)),r=await lib.save(p.name,await makeFile('preset',presetPayload(p)));await refreshLibrary();status(r.updated?ui('Scene preset updated in library.'):ui('Scene preset saved to library.'));});
 const ram=node('button','',ui('Send to Synth'));ram.disabled=!info.sceneValid;ram.onclick=()=>openSend(categorized(scenePreset(project.patterns[selected],i)),i);
 actions.append(m,so,edit,save,transfer,ram);el.append(actions);$('parts').append(el);});
 refreshBpm();buttonState();renderMonitor();
}
const categoryOf=p=>categoryMap.get(p.data)||p.category||'Uncategorized';
const categorized=p=>({...p,category:categoryOf(p)});
function instrument(){return project?instrumentCatalog(project,factorySounds).map(categorized):[];}
function viewSounds(){
 if(view==='instrument')return instrument();
 if(view==='factory')return factorySounds.slice(0,70).map(categorized);
 if(view==='user')return instrument().filter(p=>p.kind==='user');
 if(view==='patterns')return project?libraryPresets(project).filter(p=>p.origin.startsWith('P')).map(p=>categorized({...p,kind:'pattern'})):[];
 if(view==='collection')return (collection?.presets||[]).map(p=>categorized({...p,origin:collection.name,kind:'collection'}));
 return savedRows.filter(r=>r.file.kind==='preset').map(r=>categorized({...r.file.payload,origin:'Saved preset',kind:'saved',libraryId:r.id}));
}
function switchView(v){stop();listTop=0;$('presetList').scrollTop=0;view=v;sounds=viewSounds();chosen=sounds[0]||null;selectedPresets.clear();$('search').value='';$('categoryFilter').value='';$('engineFilter').value='';renderPresets();}
function visibleIndices(){const term=$('search').value.toLowerCase(),engine=$('engineFilter').value,cat=$('categoryFilter').value;return sounds.map((p,i)=>({p,i})).filter(({p})=>[p.name,p.notes,p.origin,displayOrigin(p),p.category,ui(p.category),p.slot===undefined?'':String(p.slot+1).padStart(2,'0')].join(' ').toLowerCase().includes(term)&&(!engine||p.engine===engine)&&(!cat||p.category===cat));}
function renderSelection(){remember();$('batchTools').hidden=!selectedPresets.size;const vs=visibleIndices();$('presetCount').textContent=vs.length+' / '+sounds.length+ui(' sounds · ')+selectedPresets.size+ui(' selected');$('selectVisible').checked=vs.length>0&&vs.every(({i})=>selectedPresets.has(i));$('selectVisible').indeterminate=vs.some(({i})=>selectedPresets.has(i))&&!$('selectVisible').checked;buttonState();$('createCollection').disabled=!selectedPresets.size;$('applyBatch').disabled=!selectedPresets.size;$('addCollection').hidden=!collection||view==='collection';$('addCollection').disabled=!selectedPresets.size;$('removeCollection').hidden=view!=='collection'||!collection;$('removeCollection').disabled=!selectedPresets.size;}
function previewPosition(vs){
 const index=vs.findIndex(item=>item.p===chosen);
 $('previewPrev').disabled=index<=0;
 $('previewNext').disabled=index<0||index===vs.length-1;
 $('previewIndex').textContent=(index<0?'–':index+1)+' / '+vs.length;
 $('autoPreview').setAttribute('aria-pressed',String(autoPreview));
 $('previewMore').querySelector('span').textContent=$('previewMore').getAttribute('aria-expanded')==='true'?ui('Close'):tr('More','Mais');
}
function pickSound(p,reveal=false){
 if(!p||busy)return;
 stop();
 chosen=p;
 const vs=visibleIndices(),rows=$('presetList').children;
 let active;
 for(let i=0;i<vs.length;i++){
  const row=rows[i],selected=vs[i].p===p;
  row.classList.toggle('active',selected);
  row.querySelector('button').setAttribute('aria-pressed',String(selected));
  if(selected)active=row;
 }
 showChosen(vs);
 if(reveal&&active){
  if(compact()&&$('previewMore').getAttribute('aria-expanded')==='true')$('previewPanel').scrollTop=0;
  const r=active.getBoundingClientRect();
  const top=$('workspaceNav').getBoundingClientRect().bottom+6;
  if(compact()){
   const bottom=$('previewPanel').getBoundingClientRect().top-6;
   if(r.bottom>bottom||r.top<top)window.scrollBy(0,r.top-top-Math.max(0,(bottom-top-r.height)/2));
  }else{
   const list=$('presetList'),box=list.getBoundingClientRect();
   const start=Math.max(box.top,top),end=Math.min(box.bottom,innerHeight);
   if(r.top<start||r.bottom>end)list.scrollTop+=r.top-start-(end-start-r.height)/2;
   const target=active.getBoundingClientRect();
   if(target.top<top)window.scrollBy(0,target.top-top);
   else if(target.bottom>innerHeight)window.scrollBy(0,target.bottom-innerHeight+8);
  }
 }
 if(autoPreview&&tab==='presets'&&p.engine!=='VOICE (legacy)')void auditionPhrase();
}
function movePreview(delta){
 const vs=visibleIndices(),at=vs.findIndex(item=>item.p===chosen);
 if(at>=0&&vs[at+delta])pickSound(vs[at+delta].p,true);
}
$('previewPrev').onclick=()=>movePreview(-1);
$('previewNext').onclick=()=>movePreview(1);
document.addEventListener('keydown',e=>{
 if(tab!=='presets'||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||
    e.target.closest('input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();movePreview(e.key==='ArrowLeft'?-1:1);
 }
});
$('autoPreview').onclick=()=>{
 autoPreview=!autoPreview;
 $('autoPreview').setAttribute('aria-pressed',String(autoPreview));
 remember();
};
function renderPresets(){
 const list=$('presetList'),offset=list.scrollTop;
 const vs=visibleIndices();document.querySelectorAll('#presetViews button').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view));});
 $('collectionTools').hidden=view!=='collection'||!collection;
 $('presetList').replaceChildren();
 for(const {p,i} of vs){
 const row=node('div','sound'+(chosen===p?' active':'')),check=node('input');check.type='checkbox';check.checked=selectedPresets.has(i);check.setAttribute('aria-label',ui('Select ')+p.name);check.onchange=()=>{check.checked?selectedPresets.add(i):selectedPresets.delete(i);renderSelection();};
 const b=node('button');const num=p.slot===undefined?'':String(p.slot+1).padStart(2,'0')+' · ';
 b.setAttribute('aria-pressed',String(chosen===p));b.append(node('b','',num+p.name),node('small','',p.engine+' · '+ui(p.category)+(p.factoryName?ui(' · Factory: ')+p.factoryName:'')));
 b.onclick=()=>pickSound(p);
 const badge=node('span','origin-badge '+(p.kind==='user'?'user':p.engine==='DRUM-X'?'drums':''),displayOrigin(p).toUpperCase());row.append(check,b,badge);$('presetList').append(row);
 }
 if(!vs.length)list.append(node('p','',ui('No matches.')));
 list.scrollTop=offset;
 showChosen(vs);
}
function showChosen(vs){
 previewPosition(vs);
 remember();
 $('presetTitle').textContent=chosen?.name||ui('Select a preset');$('presetMeta').textContent=chosen?[chosen.engine,displayOrigin(chosen),chosen.slot===undefined?'':ui('Slot ')+(chosen.slot+1)].filter(Boolean).join(' · '):ui('Click a sound to audition');$('category').value=chosen?.category||'Uncategorized';
 $('editDetails').disabled=!chosen;
 for(const key of $('keys').children)key.disabled=!chosen;
 $('presetNotes').hidden=!chosen?.notes;$('presetNotes').textContent=chosen?.notes||'';
 $('slots').replaceChildren();for(const p of instrument()){const slot=node('button','slot '+(p.kind==='user'?'user':p.kind==='init'?'init':'factory')+(chosen?.slot===p.slot&&view==='instrument'?' active':''),String(p.slot+1));slot.title=p.name+' · '+p.origin;slot.onclick=()=>{if(view!=='instrument')switchView('instrument');if(!visibleIndices().some(x=>x.p.slot===p.slot))switchView('instrument');pickSound(sounds.find(x=>x.slot===p.slot));};$('slots').append(slot);}
 renderSelection();
}
for(const b of document.querySelectorAll('#presetViews button'))b.onclick=()=>{switchView(b.dataset.view);if(compact())expandPreview(false);};
$('selectVisible').onchange=()=>{for(const {i} of visibleIndices())$('selectVisible').checked?selectedPresets.add(i):selectedPresets.delete(i);renderPresets();};
function activate(doc,id=null,key='project',time=''){
 if(key==='project'&&banks.project?.changed&&!confirm(ui('Replace the open project and discard its unsaved edits? My Synth stays open.')))return false;
 closeEditor();
 if(key==='project'&&id&&banks.synth?.id===id)banks.synth.id=false;
 useBank(key,{doc,id,time,selected:Math.max(0,doc.patterns.findIndex(Boolean)),tempo:'pattern',view:'instrument',cursor:0,version:0,changed:false});
 setTab('patterns');status(ui('Verified locally · ')+doc.warnings.join(' '));return true;
}
function acceptRead(snapshot,time){
 const stay=tab==='presets';
 activate(structuredClone(snapshot),false,'synth',time);
 if(stay)setTab('presets');
}
async function refreshLibrary(){savedRows=groupedDocuments(await lib.list());remember();}
async function loadFactory(){const r=await fetch('../simulator/factory-session.bin');if(!r.ok)throw Error(ui('Factory session missing'));activate(fromSession(await r.arrayBuffer()));}
$('factory').onclick=()=>loadFactory().catch(e=>status(e.message));
function openCollection(name,presets,meta={},id=null){delete positions.presets;collection={name:meta.name||name.replace(/\.smkbank$/i,''),author:meta.author||'',description:meta.description||'',presets:presets.map(categorized),id};$('collectionName').value=collection.name;$('collectionAuthor').value=collection.author;$('collectionDesc').value=collection.description;switchView('collection');setTab('presets');}
async function loadFile(f,id=null){const r=await readFile(f);if(r.kind==='project')return activate(r.doc,id);else if(r.kind==='collection'){openCollection(f.name,r.presets,r.meta,id);status(r.presets.length+ui(' sounds · collection open independently'));}else{openCollection(f.name,r.presets,{},null);status(ui('Individual preset opened for audition'));}}

$('open').onchange=async e=>{const f=e.target.files[0];if(f)try{await loadFile(f);}catch(err){status(ui('File rejected: ')+err.message);}e.target.value='';};
$('play').onclick=async()=>{if(playing)return;try{const w=await start(session(project,{startSlot:selected,tempo:$('tempoMode').value,bpm:effectiveBpm(),monitorPreview:true}),'pattern');w.port.postMessage({t:'play'});status(ui('Playing pattern ')+(selected+1)+ui(' · browser engine only'));$('play').textContent='▶ PLAY';}catch{}};
$('tempoMode').onchange=()=>{refreshBpm();if(audio?.mode==='pattern')send({t:'tempo',bpm:effectiveBpm(),mode:$('tempoMode').value});};
$('bpm').onchange=()=>{const value=Number($('bpm').value);if(!Number.isInteger(value)||value<40||value>240){refreshBpm();status(ui('BPM must be 40–240.'));return;}manualBpm=value;$('tempoMode').value='manual';refreshBpm();if(audio?.mode==='pattern')send({t:'tempo',bpm:value,mode:'manual'});status(ui('Preview BPM ')+value+ui(' · saved master unchanged'));};document.querySelectorAll('.stop').forEach(b=>b.onclick=()=>{stop();status(ui('Playback stopped'));});
for(const id of ['search','engineFilter','categoryFilter'])$(id).oninput=()=>{
 const vs=visibleIndices();
 if(!vs.some(item=>item.p===chosen)){stop();chosen=vs[0]?.p||null;}
 $('presetList').scrollTop=0;
 renderPresets();
};
async function setCategories(items,category){
 if(!items.length)return;await lib.setCategories(items.map(p=>p.data),category);for(const p of items){categoryMap.set(p.data,category);p.category=category;}
 for(const p of sounds)p.category=categoryOf(p);if(collection)collection.presets=collection.presets.map(categorized);
 // preserve categories in actual edited project and saved collection exports
 for(const bank of Object.values(banks))if(bank)bank.doc.presets=bank.doc.presets.map(categorized);
 if(view==='collection'&&collection?.id)await saveCollection(false);
 renderPresets();status(items.length+ui(' category assignment(s) saved locally · no new preset files.'));
}
$('category').onchange=e=>{send({t:'panic'});if(chosen)void setCategories([chosen],e.target.value).catch(err=>status(err.message));};
$('applyBatch').onclick=()=>{const cat=$('batchCategory').value;if(cat)void setCategories([...selectedPresets].map(i=>sounds[i]).filter(Boolean),cat).catch(err=>status(err.message));};

let presetStart;
async function ensurePreset(){
 if(!chosen||chosen.engine==='VOICE (legacy)')throw Error(ui('Unsupported preset engine'));
 if(presetStart)return presetStart;
 if(audio?.mode==='preset'&&audio.worklet){
  const current=audio;
  if(current.ctx.state==='suspended'||current.ctx.state==='interrupted')await resumePreview(current.ctx);
  if(current!==audio)throw Error('Cancelled');
  return current.worklet;
 }
 const pending=start(session(project,{preset:chosen}),'preset');
 presetStart=pending;
 try{return await pending;}finally{if(presetStart===pending)presetStart=null;}
}
function note(w,n,on){w.port.postMessage({t:'midi',st:on?144:128,d1:n,d2:on?100:0});}
$('audition').onclick=auditionPhrase;
async function auditionPhrase(){try{
 keys.reset();
 const requested=chosen,w=await ensurePreset();
 if(chosen!==requested||audio?.worklet!==w)return;
 const p=phraseFor(chosen,$('previewStyle').value);w.port.postMessage({t:'phrase',notes:p.notes});status(ui('Auditioning ')+chosen.name+' · '+p.category+ui(' phrase'));}catch(e){if(e.message!=='Cancelled')status(e.message);}};
$('previewStyle').onchange=()=>{keys.reset();send({t:'panic'});};

const keys=previewKeyboard(ensurePreset,note,error=>status(error.message));
guardPreviewTouches($('keys'),$('presets'));
const previewNotes=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'];
for(let i=0;i<previewNotes.length;i++){
 const b=node('button',previewNotes[i].includes('♯')?'black':'');
 b.setAttribute('aria-label',previewNotes[i]+(i===12?'5':'4'));
 keys.bind(b,60+i);
 $('keys').append(b);
}
window.addEventListener('blur',()=>{keys.reset();send({t:'panic'});});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
const download=(o,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);};
const filename=s=>s.replace(/[^a-z0-9_-]/gi,'_').slice(0,65)||'smksynth';
const protectProject=()=>{if(project.patterns.some(r=>r&&!patternInfo(r).sceneValid))throw Error(ui('A saved pattern lacks its own scene; independent export is unsafe. Keep the original backup.'));};
const attempt=fn=>async()=>{try{await fn();}catch(e){status(e.message);}};
$('expProject').onclick=attempt(async()=>{protectProject();download(await makeFile('project',projectPayload(project)),filename(project.name)+'.smkproject');});
$('expPreset').onclick=attempt(async()=>download(await makeFile('preset',presetPayload(chosen)),filename(chosen.name)+'.smkpreset'));
$('expCollection').onclick=attempt(async()=>download(await makeFile('collection',[...selectedPresets].map(i=>presetPayload(sounds[i]))),'SMKSYNTH-collection.smkbank'));
$('saveProject').onclick=attempt(async()=>{protectProject();const bank=banks[activeBank],version=bank.version;
 const r=await lib.save(bank.doc.name,await makeFile('project',projectPayload(bank.doc)),bank.id);
 bank.id=r.id;if(bank.version===version)bank.changed=false;
 for(const other of Object.values(banks))if(other&&other!==bank&&other.id===r.id)other.id=false;
 drawBanks();status(r.updated?ui('Project updated in library.'):ui('Project saved locally.'));await refreshLibrary();});
$('savePreset').onclick=attempt(async()=>{if(!chosen)return;const r=await lib.save(chosen.name,await makeFile('preset',presetPayload(chosen)),chosen.libraryId);status(r.updated?ui('Saved preset updated.'):ui('Preset added to library.'));await refreshLibrary();if(view==='saved')selectSaved(r.id);});
$('createCollection').onclick=()=>{const entries=[...selectedPresets].map(i=>presetPayload(sounds[i]));if(entries.length){if(collection&&!confirm(ui('Open a new collection? Save or export the current collection first if needed.')))return;openCollection('New collection',entries);}};
$('addCollection').onclick=()=>{if(!collection)return;const entries=[...selectedPresets].map(i=>presetPayload(sounds[i]));const known=new Set(collection.presets.map(p=>p.data));let added=0;for(const p of entries){if(known.has(p.data))continue;known.add(p.data);collection.presets.push(p);added++;}switchView('collection');status(added+ui(' sounds added to open collection. Save collection to keep changes.'));};
$('removeCollection').onclick=()=>{if(!collection||view!=='collection'||!selectedPresets.size)return;if(!confirm(ui('Remove the selected sounds from the open collection? Source sounds are unchanged.')))return;collection.presets=collection.presets.filter((_,i)=>!selectedPresets.has(i));switchView('collection');status(ui('Collection edited locally. Save collection to keep changes.'));};
function collectionPayload(){if(!collection)throw Error(ui('Open a collection first'));collection.name=$('collectionName').value.trim()||'Untitled collection';collection.author=$('collectionAuthor').value.trim();collection.description=$('collectionDesc').value.trim();return {name:collection.name,author:collection.author,description:collection.description,presets:collection.presets.map(p=>presetPayload(categorized(p)))};}
async function saveCollection(show=true){const data=collectionPayload(),f=await makeFile('collection',data),r=await lib.save(data.name,f,collection.id);collection.id=r.id;remember();await refreshLibrary();if(show)status(r.updated?ui('Collection updated.'):ui('Collection saved.'));}
$('saveCollection').onclick=attempt(()=>saveCollection());
$('exportCurrentCollection').onclick=attempt(async()=>{const data=collectionPayload();download(await makeFile('collection',data),filename(data.name)+'.smkbank');});
let shelfRequest=0;
async function renderLibrary(){
 const request=++shelfRequest;
 prepareShelves();
 void renderIncluded();
 try{const pending=await lib.patternQueue?.get();await refreshLibrary();if(request!==shelfRequest)return;$('libraryList').replaceChildren();for(const [kind,title] of [['backup',ui('Safety backups')],['recovery',ui('Recovery')],['project',ui('Projects')],['collection',ui('Collections')],['preset',ui('Saved presets')]]){
  const group=node('section','library-group');const items=ordered(savedRows.filter(r=>r.file.kind===kind&&libraryMatch(r)));group.append(node('h3','',title+' · '+items.length));shelfGroup(group,kind,items.length);
  if(kind==='recovery')group.append(node('p','',ui('Replaced user presets · Original slot and date. Compare before saving back.')));
  if(!items.length)group.append(node('p','',$('librarySearch').value?ui('No matches.'):ui('Nothing saved yet.')));
  for(const r of items){const row=node('div','library-item');row.append(node('strong','',r.name));appendMetadata(row,r);
   if(kind==='recovery'){
    const p=r.file.payload,actions=node('div','actions');
    row.append(node('p','',ui('Slot ')+slotNumber(p)+' · '+new Date(r.updatedAt).toLocaleString()));
    const recover=node('button','primary',ui('A/B & Recover…')),exp=node('button','',ui('Export')),del=node('button','',ui('Remove'));
    recover.onclick=attempt(async()=>openComparison(await recoveredPreset(r)));
    exp.onclick=attempt(async()=>download(await makeFile('preset',presetPayload(await recoveredPreset(r))),filename(r.name)+'.smkpreset'));
    del.onclick=attempt(async()=>{if(confirm(ui('Remove this recovery copy of ')+r.name+'?')){await lib.remove(r.id);await renderLibrary();}});
    actions.append(recover,exp,del);shelfRow(row,actions,r);group.append(row);continue;
   }
   const count=kind==='backup'?r.file.payload.patterns+ui('/16 occupied patterns · Full verified device snapshot · ')+r.file.payload.model:kind==='project'?r.file.payload.patterns.filter(Boolean).length+' patterns · '+(r.file.payload.presets||[]).length+ui(' user sounds'):kind==='collection'?collectionSounds(r.file).length+(language==='pt-BR'?' timbres':' sounds'):categoryMap.get(r.file.payload.data)||r.file.payload.category;
   row.append(node('p','',count+(r.ids.length>1?' · '+r.ids.length+ui(' identical saves grouped'):'')));const actions=node('div','actions'),open=node('button','',ui('Open')),exp=node('button','',ui('Export')),del=node('button','',ui('Remove'));
   open.onclick=attempt(async()=>{const text=JSON.stringify(kind==='backup'?r.file.payload:r.file);if(kind==='preset'){switchView('saved');chosen=sounds.find(p=>p.libraryId===r.id)||chosen;renderPresets();setTab('presets');}else await loadFile({size:text.length,name:r.name,text:async()=>text},kind==='backup'?null:r.id);});
   exp.onclick=attempt(async()=>{if(kind==='backup'){download(r.file.payload,filename(r.name)+'.smksynth');return;}let f=r.file;if(kind==='project')f=await makeFile('project',{...f.payload,presets:(f.payload.presets||[]).map(p=>({...p,category:categoryOf(p)}))});if(kind==='preset')f=await makeFile('preset',presetPayload(categorized(f.payload)));if(kind==='collection')f=await makeFile('collection',{...collectionMeta(f),name:r.name,presets:collectionSounds(f).map(p=>presetPayload(categorized(p)))});download(f,filename(r.name)+({project:'.smkproject',collection:'.smkbank',preset:'.smkpreset'}[kind]));});
   del.onclick=attempt(async()=>{if(confirm(ui('Remove ')+r.name+ui(' from this local library?'))){for(const id of r.ids)await lib.remove(id);if(collection?.id&&r.ids.includes(collection.id))collection.id=null;for(const bank of Object.values(banks))if(bank&&r.ids.includes(bank.id))bank.id=false;await renderLibrary();}});const edit=node('button','',kind==='preset'?ui('Edit details'):ui('Rename')),dup=node('button','',ui('Duplicate'));
   edit.onclick=()=>documentDialog(r,false);dup.onclick=()=>documentDialog(r,true);
   actions.append(open,edit,dup,exp);
   if(kind==='backup'){
    if(r.ids.includes(pending?.backupId))del.disabled=true;
    const restore=node('button','restore-risk',ui('Restore…'));
    restore.disabled=!eligible(r);
    restore.title=restore.disabled?ui('Requires an SMK-37 Pro/Elite 1.5.0 / 1.5.1 safety backup'):ui('Check the keyboard before restoring this full bank');
    restore.onclick=()=>openRecovery(r);actions.append(restore);
    if(!restore.disabled&&recoveryMarker.get()===r.file.sha256){del.disabled=true;restore.textContent=ui('Resume restore…');}
   }
   actions.append(del);shelfRow(row,actions,r);group.append(row);
  }$('libraryList').append(group);
 }finishShelves();}catch(e){if(request!==shelfRequest)return;$('libraryList').replaceChildren();finishShelves(true);status(ui('Library unavailable: ')+e.message);}
}

function editorLayout(preset){
 $('simTitle').textContent=preset?ui('Edit · ')+preset.name:ui('Current session');
 $('editorSummary').hidden=document.querySelector('.sim-options').hidden=$('openSim').hidden=$('expSim').hidden=!!preset;
 $('viewCapture').hidden=true;
}
function closeEditor(){if(!editorFrame)return;editorLayout(null);editorFrame.remove();editorFrame=null;editorDoc=null;editorPreset=null;editorPresetId=null;$('openSim').disabled=false;$('closeSim').hidden=true;$('editorStatus').textContent=ui('Open the current session to begin.');}
function currentEditorDoc(){return project;}
function pref(){return {defaultData:defaultPreferences,theme:'zoom',tempo:'pattern'};}
function editorStore(doc,preset=null){return session(doc,{startSlot:selected,preset,preserveGlobals:true,simPreferences:pref()});}
function launchEditor(preset=null){
 if(editorFrame){if(!confirm(ui('Discard unapplied simulator edits?')))return;closeEditor();}
 stop();editorDoc=currentEditorDoc();editorPreset=preset;editorPresetId=null;setTab('simulator');editorLayout(preset);
 const frame=node('iframe');frame.title=ui('SMKSYNTH integrated simulator');frame.allow='autoplay; midi; midi-sysex';frame.src='./editor/?v=1.0-mw2-touch1&lang='+language;editorFrame=frame;$('editorHost').replaceChildren(frame);$('openSim').disabled=true;$('closeSim').hidden=false;
 $('editorStatus').textContent=preset?ui('Opening preset ')+preset.name+ui(' in an isolated edit buffer…'):ui('Loading ')+editorDoc.patterns.filter(Boolean).length+ui(' patterns and ')+editorDoc.presets.length+ui(' virtual user presets…');
}
function openPresetEditor(p){if(p.engine==='VOICE (legacy)'){status(ui('Unsupported preset engine'));return;}launchEditor(p);}
$('editPreset').onclick=()=>{if(chosen)openPresetEditor(chosen);};
$('openSim').onclick=attempt(async()=>launchEditor());
$('closeSim').onclick=()=>{if(confirm(ui('Discard unapplied simulator edits?')))closeEditor();};
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==editorFrame?.contentWindow||!editorDoc)return;
 if(e.data?.t==='companion-editor-ready'){
  const store=editorStore(editorDoc,editorPreset);editorFrame.contentWindow.postMessage({t:'companion-load',store,name:editorPreset?ui('Edit · ')+editorPreset.name:editorDoc.name,factoryDemo:!editorPreset&&editorDoc.source.firmware==='factory'&&editorDoc.name==='Factory demos',kind:editorPreset?'preset':'project'},location.origin,[store]);$('editorStatus').textContent=editorPreset?ui('Part A · Start the simulator below. Edit, then save the current sound to Library or compare it with an SMK slot.'):ui('Session loaded. Start the simulator, edit and save, then apply.');
 }
 if(e.data?.t==='companion-capture'&&editorPreset){
  (async()=>{const capturedFrame=editorFrame,captureCategory=editorPreset.category;try{const captured=fromSession(e.data.store,ui('Preset capture')),p=captured.presets.find(p=>p.slot===e.data.slot);if(!p)throw Error(ui('Captured slot not found'));
    const categorizedPatch={...p,category:captureCategory,notes:editorPreset?.notes};
    if(e.data.intent==='send'){openSend(categorizedPatch);return;}
    if(e.data.intent==='compare'){openComparison(categorizedPatch);return;}
    const r=await lib.save(p.name,await makeFile('preset',presetPayload(categorizedPatch)),editorPresetId);if(editorFrame===capturedFrame)editorPresetId=r.id;await refreshLibrary();if(editorFrame!==capturedFrame)return;$('editorStatus').textContent=p.name+(r.updated?' updated':' saved')+ui(' in Library → Saved presets. You can keep editing.');
    $('viewCapture').hidden=false;
    capturedFrame.contentWindow.postMessage({t:'capture-result',saved:true,message:p.name+ui(' salvo em Library → Saved presets. Pode continuar editando.')},location.origin);
   }catch(err){$('editorStatus').textContent=ui('Capture rejected: ')+err.message;capturedFrame.contentWindow?.postMessage({t:'capture-result',message:err.message},location.origin);}})();
 }
 if(e.data?.t==='companion-apply'&&!editorPreset){
  try{
   if(!(e.data.store instanceof ArrayBuffer))throw Error(ui('Invalid editor response'));
   const edited=fromSession(e.data.store,editorDoc.name);
   if(!confirm(ui('Apply saved patterns and presets to the ')+bankTitle(activeBank)+ui(' working copy? The keyboard and backups remain unchanged.')))return;
   const metadata=new Map(editorDoc.presets.map(p=>[p.slot,p]));
   edited.presets=edited.presets.map(p=>({...p,category:metadata.get(p.slot)?.category||p.category,notes:metadata.get(p.slot)?.notes}));
   edited.patterns.forEach((p,i)=>{if(p&&editorDoc.patterns[i]?.tag)p.tag=editorDoc.patterns[i].tag;});
   edited.source=editorDoc.source; // Explicitly applied simulator session retains its saved globals; preview BPM was never injected.
   closeEditor();project=banks[activeBank].doc=edited;markChanged();switchView('instrument');renderProject();setTab('patterns');status(ui('Saved simulator session applied locally. Export or save to library to keep it.'));
  }catch(err){status(ui('Editor session rejected: ')+err.message);}
 }
});
$('expSim').onclick=attempt(async()=>download({format:'obervave-voice-lab-1',storageSchema:'smksynth-sim-21blocks-v1',patternSlots:16,build:'1.3.1',storage:b64(new Uint8Array(editorStore(currentEditorDoc())))},'smksynth-companion-session.json'));

$('viewCapture').onclick=()=>{
 const id=editorPresetId;setTab('presets');if(tab!=='presets')return;
 switchView('saved');chosen=sounds.find(p=>p.libraryId===id)||chosen;renderPresets();
};
let ab=null,usbSnapshot=null,sourceList=null;
// Freeze the visible order for this dialog. The USB snapshot is a separate bank.
function renderSource(){
 const source=ab.source;
 $('hearA').querySelector('strong').textContent=source.name;
 $('hearA').disabled=source.engine==='VOICE (legacy)';
 $('phraseLabel').textContent=ui('Same phrase for A and B · ')+ui(ab.phrase.category);
 $('sourceNav').hidden=!sourceList;
 if(!sourceList)return;
 const {items,index}=sourceList;
 $('sourcePosition').textContent=(index+1)+' / '+items.length;
 $('sourcePrev').disabled=index===0;
 $('sourceNext').disabled=index===items.length-1;
}
function moveSource(step){
 if(!sourceList||!ab||busy||!$('compareDialog').open||
    $('oneDialog').open||$('sendDialog').open||$('usbDialog').open)return;
 const index=sourceList.index+step,source=sourceList.items[index];
 if(!source)return;
 const focus=document.activeElement;
 sourceList.index=index;
 ab.source={...source};
 ab.phrase=phraseFor(source,$('previewStyle').value);
 renderSource();
 // Keep B for comparisons, but never carry a just-written destination to the next sound.
 chooseSlot(ab.index===ab.justSaved?-1:ab.index);
 if(focus?.disabled){
  if(focus===$('sourceNext'))$('sourcePrev').focus({preventScroll:true});
  else if(focus===$('sourcePrev'))$('sourceNext').focus({preventScroll:true});
  else $('compareDialog').focus({preventScroll:true});
 }
}
$('sourcePrev').onclick=()=>moveSource(-1);
$('sourceNext').onclick=()=>moveSource(1);
$('compareDialog').onkeydown=e=>{
 if(!sourceList||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 e.preventDefault();moveSource(e.key==='ArrowRight'?1:-1);
};
const slotNumber=p=>String(p.slot+1).padStart(2,'0');
const compareStatus=message=>$('compareStatus').textContent=message;
function stopComparison(){
 stop();for(const id of ['hearA','hearB'])$(id).setAttribute('aria-pressed','false');
}
function chooseSlot(i){
 stopComparison();ab.index=i;const p=ab.slots[i];
 $('hearB').querySelector('strong').textContent=p?slotNumber(p)+' · '+p.name:ui('Select a slot');
 $('hearB').disabled=!p||p.engine==='VOICE (legacy)';
 $('writeOne').disabled=!ab.c3||!p||ab.source.engine==='VOICE (legacy)'||p.data===ab.source.data;
 $('writeOne').textContent=p?ui('Save A to slot ')+slotNumber(p)+'…':ui('Save A to Synth…');
 $('writeHelp').textContent=ab.c3?(!p?ui('Choose a destination slot.'):needsRecovery(p,factorySounds)?ui('B will be saved in Library → Recovery before replacement.'):ui('Factory and INIT sounds do not need a recovery copy.')):ui('Read SMK via USB with Pro/Elite 1.5.0 / 1.5.1 to enable permanent saving.');
 $('saveB').disabled=!p||p.kind==='init';
 $('risk').textContent=destination(ab.source,p);$('risk').className=p?.kind||'';
 Array.from($('destinations').children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
 compareStatus(p?.engine==='VOICE (legacy)'?ui('Legacy sound unavailable for audition.'):p?.kind==='factory'?ui('Factory sound from the 1.4.3 catalog. Older firmware may differ.'):'');
}
function showBank(source,snapshot){
 const bank=snapshot?.bank||project;
 ab=comparison(source,bank,factorySounds,$('previewStyle').value);
 ab.c3=!!snapshot&&isC3({model:bank.source.model,text:bank.source.model+'_'+bank.source.firmware});
 $('bankLabel').textContent=snapshot?ui('USB snapshot · ')+bank.source.model+' · '+snapshot.time:'Offline · '+bank.name+ui(' · Read USB to check the keyboard.');
 renderSource();
 $('freeSlot').disabled=ab.firstFree<0;
 $('legend').replaceChildren();
 for(const [kind,label] of [['init',ui('Free')],['factory',ui('Factory')],['user',ui('User')]]){
  $('legend').append(node('span',kind,label+' '+ab.slots.filter(p=>p.kind===kind).length));
 }
 $('destinations').replaceChildren();
 for(const p of ab.slots){
  const b=node('button','slot '+p.kind,slotNumber(p));
  b.title=slotNumber(p)+' · '+p.name+' · '+(p.kind==='init'?ui('Free'):displayOrigin(p));
  b.setAttribute('aria-label',b.title);b.onclick=()=>chooseSlot(p.slot);$('destinations').append(b);
 }
 chooseSlot(source.recoverySlot??ab.firstFree);
}
function openComparison(source,items=[]){
 if(!source)return;
 const index=items.indexOf(source);
 sourceList=index>=0&&items.length>1?{items,index}:null;
 editorFrame?.contentWindow?.postMessage({t:'compare-audio',active:true},location.origin);
 showBank(source,usbSnapshot);$('compareDialog').showModal();$('compareDialog').scrollTop=0;
}
$('comparePreset').onclick=()=>openComparison(chosen,visibleIndices().map(({p})=>p));
$('closeCompare').onclick=()=>$('compareDialog').close();
$('compareDialog').onclose=()=>{
 stopComparison();ab=null;
 const last=sourceList?.items[sourceList.index];
 sourceList=null;
 if(last&&last!==chosen&&sounds.includes(last)){chosen=last;renderPresets();}
 editorFrame?.contentWindow?.postMessage({t:'compare-audio',active:false},location.origin);
};
$('stopCompare').onclick=stopComparison;
$('freeSlot').onclick=()=>chooseSlot(ab.firstFree);
for(const id of ['hearA','hearB'])$(id).onclick=async()=>{
 stopComparison();const sound=id==='hearA'?ab.source:ab.slots[ab.index],phrase=ab.phrase;
 $(id).setAttribute('aria-pressed','true');
 try{
  const w=await start(session(project,{preset:sound}),'compare');
  w.port.postMessage({t:'phrase',notes:phrase.notes});
 }catch(e){if(e.message!=='Cancelled'&&ab)compareStatus(e.message);}
};
$('saveB').onclick=async()=>{
 const p=ab.slots[ab.index],current=ab;
 try{await lib.save(p.name,await makeFile('preset',presetPayload(categorized(p))));await refreshLibrary();
 if(ab===current)compareStatus(ui('Saved ')+p.name+ui(' in Library → Saved presets.'));}
 catch(e){compareStatus(e.message);}
};
$('readSlots').onclick=async()=>{
 if(busy){compareStatus(ui('A USB read is already running.'));return;}
 const current=ab;stopComparison();$('readSlots').disabled=true;
 try{await readDevice(false,true,current);}
 catch(e){if(ab===current)compareStatus(ui('USB read failed. Destination unchanged. ')+e.message);}
 finally{$('readSlots').disabled=false;}
};

import {communicationLog} from './communication-log.js?v=1.5.1';
let cancelled=false,usbTimer,usbLog;
function usbProgress(p,label){
 $('usbPhase').textContent=ui(usbLog.phase(label));
 if(p==null){$('usbMeter').removeAttribute('value');$('usbPercent').textContent='';}
 else{$('usbMeter').value=p;$('usbPercent').textContent=Math.floor(100*p)+'%';}
}
function requestCancel(){
 if(!busy){$('usbDialog').close();return;}if($('usbExit').disabled)return;
 cancelled=true;$('usbExit').disabled=true;$('usbInfo').textContent=ui('Cancelling after the current request…');
}
$('usbExit').onclick=requestCancel;
$('usbDialog').oncancel=e=>{if(busy||Object.values(banks).some(b=>b?.changed)){e.preventDefault();requestCancel();}};
function showRead(title){
 usbLog=communicationLog('usb',title);cancelled=false;
 $('usbHeading').textContent=title;$('usbExit').textContent=ui('Cancel read');$('usbExit').disabled=false;
 $('usbInfo').textContent=ui('Stay on this tab. Keep USB connected and leave the keyboard idle.');
 usbProgress(null,ui('Connecting to the SMK…'));usbTimer=setInterval(usbLog.render,500);$('usbDialog').showModal();
}
function finishRead(message,error=false){
 clearInterval(usbTimer);usbLog.note(message);$('usbInfo').textContent=message;
 if(!error)usbProgress(1,ui('Complete'));
 else{$('usbPhase').textContent=cancelled?ui('Cancelled'):ui('Read failed');$('usbMeter').value=0;$('usbPercent').textContent='';}
 $('usbExit').disabled=false;$('usbExit').textContent=ui('Close');status(message);
}
async function readDevice(safetyBackup=false,compareOnly=false,current=null){
 if(busy)return;if(!navigator.requestMIDIAccess||!navigator.locks?.request){showRead('USB MIDI');finishRead(ui('Use Chrome or Edge on desktop with Web MIDI enabled.'),true);return;}
 if(!safetyBackup&&!compareOnly&&banks.synth?.changed&&!confirm(ui('Read My Synth again? A successful read replaces its unsaved local edits. Project stays open.')))return;
 if(!confirm((safetyBackup?ui('Create and verify a safety backup in the Library?'):ui('Read saved flash only?'))+ui(' Save your changes on the SMK, stop PLAY/REC, release all keys and sustain. No hardware data is written.')))return;
 busy=true;$('usb').disabled=$('safetyBackup').disabled=true;stop();showRead(safetyBackup?ui('Safety backup'):compareOnly?ui('Read preset slots'):ui('Read instrument bank'));let resultText='';
 try{await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async l=>{
  if(!l)throw Error(ui('Another tab is using the instrument.'));
  const access=await navigator.requestMIDIAccess({sysex:true}),d=await findCompanion(access,supportedIdentity);
  try{
   const firmware=d.id.text.split('_')[1],client=new ReadSession(d.link,firmware,d.id.model);
   usbLog.track(client);if(cancelled)throw Error(ui('Read cancelled.'));
   if(safetyBackup){
    const result=await withVerifiedPatternBackup({client,reason:'manual',save:lib.saveBackup,load:lib.get,cancel:()=>cancelled,progress:(msg,p)=>{$('usbExit').disabled=cancelled||p===undefined||p===1;usbProgress(p===null?null:p===undefined ? .99 : p*.98,msg.replace(/ · [0-9]+%$/,''));}});
    seedVerifiedBank(bytes(result.file.bank));await refreshLibrary();if(tab==='library')await renderLibrary();resultText=ui('Backup verified. Export it from Library → Safety backups.');
   }else{
    await client.check();const st=await client.state();if(st?.pending)throw Error(ui('Pending operation. Resume the pattern bank in Patterns or the original restore in Library.'));
    const {raw,doc:snapshot,reused}=await readPreview(client,compareOnly,(p,msg)=>usbProgress(p===null?null:.98*p,msg),()=>cancelled);
    if(cancelled)throw Error(ui('Read cancelled.'));
    $('usbExit').disabled=true;usbProgress(.99,ui('Validating bank…'));
    if(raw)snapshot.source.sha256=await digest(raw);
    usbLog.note(reused+ui(' sectors reused'));
    resultText=compareOnly?ui('Preset slots refreshed. Select a slot to compare.'):ui('Bank ready · ')+snapshot.patterns.filter(Boolean).length+' patterns · '+snapshot.presets.length+ui(' user presets.');
    usbSnapshot={bank:snapshot,time:new Date().toLocaleString()};
    if(compareOnly){if(ab===current){stopComparison();showBank(current.source,usbSnapshot);}return;}
    acceptRead(snapshot,usbSnapshot.time);resultText+=ui(' · My Synth updated. Project retained.');
   }
  }finally{d.link.close();}
 });finishRead(resultText);}catch(e){finishRead(cancelled?ui('Read cancelled.'):usbLog.error(e),true);}finally{busy=false;$('usb').disabled=$('safetyBackup').disabled=false;drawBanks();}
}
$('usb').onclick=attempt(()=>readDevice(false));
$('safetyBackup').onclick=attempt(()=>readDevice(true));
window.addEventListener('beforeunload',e=>{flushWorkspace();if(busy||storageIssue&&Object.values(banks).some(b=>b?.changed)){e.preventDefault();e.returnValue='';}});
// The active document and bank are working copies. No USB link, A/B read,
// consent dialog, transport state or simulator connection is ever restored.
let workspace=null,sessionReady=false,resumed=false,storageIssue=false;
let saveTimer,positionTimer,dirty=false,scrollDirty=false;
const fields=['search','categoryFilter','engineFilter','previewStyle','collectionName','collectionAuthor','collectionDesc','librarySearch'];
function sessionNotice(){
 $('workspaceStatus').hidden=false;
 const home=document.querySelector('header .brand-logo');
 if(home)home.title=tr('SMKSYNTH home page','Página inicial do SMKSYNTH');
 $('workspaceStatus').classList.toggle('warning',storageIssue);
 $('sessionLabel').textContent=storageIssue?tr('Session unavailable · Export your changes','Sessão indisponível · Exporte suas alterações'):
  resumed?tr('Session restored · Local copy','Sessão retomada · Cópia local'):tr('Session on this device','Sessão neste dispositivo');
 $('clearSession').textContent=tr('Clear session','Limpar sessão');
 $('clearSession').hidden=!workspace;
 $('autoPreview').title=tr('Play a phrase when selecting a preset','Ouvir a frase ao selecionar um timbre');
 $('previewMore').setAttribute('aria-label',tr('Preset tools','Ferramentas do timbre'));
 const sim=document.querySelector('#workspaceNav [data-tab="simulator"] span');
 if(sim)sim.textContent=tr('Simulator','Simulador');
}
function storageError(){storageIssue=true;sessionNotice();}
function workingState(){
 const bank=banks[activeBank];
 const current={...bank,selected,manual:manualBpm,tempo:$('tempoMode').value};
 if(['instrument','user','patterns'].includes(view)){
  current.view=view;current.cursor=sounds.indexOf(chosen);
 }
 return {banks:{...banks,[activeBank]:current},active:activeBank,tab,view,collection,
  ui:{fields:Object.fromEntries(fields.map(k=>[k,$(k).value])),cursor:sounds.indexOf(chosen),
   chosenId:chosen?.libraryId,autoPreview,fxBypass,shelf:shelfState(),
   studio:studioHost?.draft?.(),expanded:$('previewMore').getAttribute('aria-expanded')==='true'}};
}
function flushWorkspace(){
 if(!workspace||!sessionReady||!project||(!dirty&&!scrollDirty))return;
 clearTimeout(saveTimer);clearTimeout(positionTimer);
 if(tab==='presets')listTop=$('presetList').scrollTop;
 const position={pages:{...positions,[tab]:window.scrollY},listTop};
 workspace.save(dirty?workingState():null,position);
 dirty=scrollDirty=false;
}
function remember(){
 if(!workspace||!sessionReady)return;
 dirty=true;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(flushWorkspace,120);
}
function rememberScroll(){
 if(!workspace||!sessionReady)return;
 scrollDirty=true;
 clearTimeout(positionTimer);
 positionTimer=setTimeout(flushWorkspace,180);
}
window.addEventListener('scroll',rememberScroll,{passive:true});
$('presetList').addEventListener('scroll',rememberScroll,{passive:true});
window.addEventListener('pagehide',flushWorkspace);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushWorkspace();});
document.addEventListener('input',e=>{
 if(fields.includes(e.target.id)||e.target.closest('#studio'))remember();
});
document.addEventListener('change',e=>{
 if(['tempoMode','bpm','shelfSort','previewStyle'].includes(e.target.id))remember();
});
document.addEventListener('click',e=>{
 if(e.target.closest('#shelfFilters,#studio'))remember();
});
$('clearSession').onclick=async()=>{
 if(busy||!workspace||!confirm(tr('Discard the current working session and reopen factory demos? Your Library and instrument are unchanged.',
  'Descartar a sessão atual e reabrir as demos de fábrica? A Biblioteca e o teclado serão preservados.')))return;
 sessionReady=false;
 try{
  await workspace.clear();
  for(const b of Object.values(banks))if(b)b.changed=false;
  location.reload();
 }catch{sessionReady=true;storageError();}
};
async function restoreWorkspace(saved){
 const state=saved.ui;
 const active=saved.banks[saved.active];
 if(saved.banks.synth)saved.banks.synth.cached=true;
 collection=saved.collection;
 Object.assign(banks,saved.banks);
 useBank(saved.active);
 autoPreview=state.autoPreview===true;
 if(state.fxBypass===true&&fxBypass===false)document.querySelector('#presets .fxToggle').click();
 restoreShelf(state.shelf);
 switchView(saved.view);
 for(const field of fields)if(typeof state.fields?.[field]==='string')$(field).value=state.fields[field];
 const vs=visibleIndices();
 chosen=vs.find(({p,i})=>state.chosenId?p.libraryId===state.chosenId:i===state.cursor)?.p||vs[0]?.p||null;
 renderPresets();
 const pos=state.position;
 for(const k of tabs)if(Number.isFinite(pos?.pages?.[k]))positions[k]=pos.pages[k];
 listTop=Number.isFinite(pos?.listTop)?pos.listTop:0;
 const destination=['#library','#community'].includes(location.hash)?'library':saved.tab;
 await setTab(destination);
 if(destination==='presets'&&state.expanded&&compact())expandPreview(true);
 if(destination==='patterns'&&state.studio&&state.studio.slot===active.selected&&!$('openStudio').disabled){
  openPatternStudio(state.studio);
 }
 resumed=true;
 sessionNotice();
 window.scrollTo(0,positions[destination]||0);
}
async function initialize(){
 const f=await fetch('./factory-presets.json?v=p08');
 if(!f.ok)throw Error(ui('Factory catalog missing'));
 factorySounds=factoryCatalog(await f.json());
 const sp=await fetch('./sim-preferences.json?v=p08');
 if(!sp.ok)throw Error(ui('Simulator preferences missing'));
 defaultPreferences=(await sp.json()).data;
 try{categoryMap=new Map((await lib.categories()).map(r=>[r.data,r.category]));await refreshLibrary();}
 catch(e){status(ui('Local library unavailable: ')+e.message);}
 try{
  workspace=await openWorkspace(storageError);
  const saved=await workspace.load();
  if(saved)await restoreWorkspace(saved);
 }catch(e){storageError();console.warn('Workspace restore failed',e.message);}
 if(!resumed){
  await loadFactory();
  if(['#library','#community'].includes(location.hash))await setTab('library');
 }
 sessionReady=true;
 sessionNotice();
 resizeDock();
}
initialize().catch(e=>status(e.message));

import {c1Identity,sendEditBuffer} from './send.js?v=1.5.1';
let sendingPatch=null;
function openSend(p,part=0){
 if(!p||busy)return;
 stop();if(ab)stopComparison();
 sendingPatch=p;$('sendLog').hidden=true;
 $('sendName').textContent=p.name;
 $('sendPart').selectedIndex=part;
 $('sendProgress').hidden=true;
 $('sendNow').disabled=p.engine==='VOICE (legacy)';
 $('sendNote').textContent=$('sendNow').disabled?ui('Legacy VOICE is unsupported.'):ui('Stop PLAY/REC, release keys and sustain. Unsaved edits on this part will be replaced.');
 $('sendDialog').showModal();
}
$('sendPreset').onclick=()=>openSend(chosen);
$('sendSource').onclick=()=>openSend(ab?.source);
$('sendClose').onclick=()=>$('sendDialog').close();
$('sendDialog').oncancel=e=>{if(busy)e.preventDefault();};
$('sendDialog').onclose=()=>{sendingPatch=null;};
$('sendPart').onchange=()=>{$('sendProgress').hidden=true;$('sendNote').textContent=ui('Unsaved edits on the selected part will be replaced.');};
$('sendNow').onclick=async()=>{
 if(busy||!sendingPatch)return;
 const log=communicationLog('send',ui('Temporary preset'));
 const i=$('sendPart').selectedIndex,part='ABCD'[i],p=sendingPatch;
 busy=true;
 const disable=v=>{for(const id of ['sendPart','sendNow','sendClose'])$(id).disabled=v;};
 disable(true);
 const progress=$('sendProgress');progress.hidden=false;progress.removeAttribute('value');
 $('sendNote').textContent=ui('Looking for SMK-37 Pro/Elite · 1.5.0 / 1.5.1…');
 try{
  if(!navigator.requestMIDIAccess||!navigator.locks?.request)throw Error(ui('Use Chrome or Edge on desktop and allow MIDI with SysEx.'));
  await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async lock=>{
   if(!lock)throw Error(ui('Another tab is using the keyboard.'));
   const d=await findCompanion(await navigator.requestMIDIAccess({sysex:true}),c1Identity);
   try{
    $('sendNote').textContent=ui('Sending to part ')+part+'…';
    await sendEditBuffer(d,i,bytes(p.data),log.track);
   }finally{d.link.close();}
  });
  progress.value=1;
  const msg=p.name+ui(' received · Select part ')+part+ui(' on the keyboard to play. No slot was saved.');
  $('sendNote').textContent=msg;log.note(msg);status(msg);
 }catch(e){progress.hidden=true;$('sendNote').textContent=log.error(e);}
 finally{disable(false);busy=false;}
};

import {c2Identity,patternSlots,sendPattern as sendTemporaryPattern} from './pattern-send.js?v=1.5.1';
let ptRecord,ptMask=null,ptSlot=-1;
const ptNumber=i=>String(i+1).padStart(2,'0');
function ptDraw(){
 const pads=$('ptPads');pads.replaceChildren();
 const key=$('ptKey');key.replaceChildren();
 if(ptMask===null)key.textContent=busy?ui('Reading 16 pads…'):ui('Pads not read');
 else{
  const occupied=(ptMask & 65535).toString(2).split('1').length-1;
  key.append(node('span','free',(16-occupied)+ui(' free')),node('span','occupied',occupied+ui(' occupied')));
  if(ptSlot>=0)key.append(node('span','selected','Pad '+ptNumber(ptSlot)+ui(' selected')));
 }
 for(let i=0;i<16;i++){
  const kind=ptMask===null?'unknown':ptMask>>i&1?'occupied':'free';
  const b=node('button',kind);
  b.append(node('b','',ptNumber(i)),node('span','',kind==='unknown'?'—':kind==='free'?ui('Free'):ui('Occupied')));
  b.setAttribute('aria-pressed',String(i===ptSlot));
  b.setAttribute('aria-label','Pad '+ptNumber(i)+' · '+kind);
  b.disabled=busy||ptMask===null;
  b.onclick=()=>{
   ptSlot=i;ptDraw();pads.children[i].focus({preventScroll:true});$('ptProgress').hidden=true;
   $('ptStatus').textContent='Pad '+ptNumber(i)+(kind==='occupied'?ui(' · Occupied. Saving on the keyboard will ask before replacing it.'):ui(' · Free. Hold this pad to save after sending.'));
  };
  pads.append(b);
 }
 $('ptSend').disabled=busy||ptSlot<0||ptMask===null;
 $('ptRefresh').disabled=$('ptClose').disabled=busy;
 $('ptSend').textContent=ptSlot<0?ui('Send to Synth'):ui('Send to pad ')+ptNumber(ptSlot);
}
async function ptUsb(apply){
 if(busy)return;
 busy=true;
 if(!apply){ptMask=null;ptSlot=-1;}
 ptDraw();
 const log=communicationLog('pt',apply?ui('Temporary pattern'):ui('Read pads'));
 const meter=$('ptProgress'),note=$('ptStatus');
 meter.hidden=false;meter.removeAttribute('value');
 note.textContent=ui('Reading pads from SMK-37 Pro/Elite…');
 try{
  if(!navigator.requestMIDIAccess||!navigator.locks?.request)throw Error(ui('Open in Chrome or Edge and allow MIDI with SysEx.'));
  await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async lock=>{
   if(!lock)throw Error(ui('Another tab is using the SMK.'));
   const d=await findCompanion(await navigator.requestMIDIAccess({sysex:true}),c2Identity);
   try{
    if(!apply){
     ptMask=await patternSlots(d,log.track);meter.hidden=true;log.note(ui('Pads read'));
     note.textContent=ui('Choose a pad. Stop PLAY/REC and release keys and sustain before sending.');
     return;
    }
    const pad=ptNumber(ptSlot);
    await sendTemporaryPattern(d,ptRecord,ptSlot,ptMask,p=>{
     meter.value=p;note.textContent=p>.999?ui('Checking pattern…'):ui('Sending to pad ')+pad+' · '+Math.floor(p*100)+'%';
    },log.track);
    log.note(ui('Loaded pad ')+pad);
    note.textContent=ui('Loaded in RAM · Pad ')+pad+ui(' is flashing. Press PLAY to listen. Hold the flashing pad to save.')+(ptMask>>ptSlot&1?ui(' Tap it again to confirm replacement.'):'');
    status(note.textContent);ptSlot=-1;
   }finally{d.link.close();}
  });
 }catch(e){meter.hidden=true;ptSlot=-1;ptMask=null;note.textContent=log.error(e);}
 finally{busy=false;ptDraw();}
}
$('sendPattern').onclick=()=>{
 if(busy||!project?.patterns[selected])return;
 ptRecord=structuredClone(project.patterns[selected]);stop();
 const bpm=patternInfo(ptRecord).bpm;
 $('ptTitle').textContent='Pattern '+ptNumber(selected)+(ptRecord.tag?' · '+ptRecord.tag:'')+(bpm?' · '+bpm+' BPM':ui(' · No saved BPM'));
 $('patternDialog').showModal();void ptUsb(false);
};
$('ptClose').onclick=()=>$('patternDialog').close();
$('patternDialog').oncancel=e=>{if(busy)e.preventDefault();};
$('ptRefresh').onclick=()=>ptUsb(false);
$('ptSend').onclick=()=>ptUsb(true);

import {copyName,editSound,revise} from './metadata.js?v=1.5.1';
let detailsAction=null;
function details({kind,title,label,value,limit=120,notes,help,action,apply}){
 const dialog=$('detailsDialog'),input=$('detailsName');
 $('detailsKind').textContent=kind;$('detailsTitle').textContent=title;
 $('detailsLabel').textContent=label;input.maxLength=limit;input.value=value;
 $('notesField').hidden=notes===undefined;$('detailsNotes').value=notes||'';
 $('detailsHelp').textContent=help;$('detailsError').textContent='';
 $('detailsApply').textContent=action;detailsAction=apply;
 dialog.showModal();input.select();
}
$('detailsCancel').onclick=()=>$('detailsDialog').close();
$('detailsDialog').oncancel=e=>{if($('detailsApply').disabled)e.preventDefault()};
$('detailsForm').onsubmit=async e=>{
 e.preventDefault();if($('detailsApply').disabled)return;
 $('detailsCancel').disabled=$('detailsApply').disabled=true;
 try{await detailsAction($('detailsName').value.trim(),$('detailsNotes').value.trim());$('detailsDialog').close();}
 catch(err){$('detailsError').textContent=err.message;}
 finally{$('detailsCancel').disabled=$('detailsApply').disabled=false;}
};
$('tagPattern').onclick=()=>{
 const i=selected,r=project.patterns[i];if(!r)return;
 details({kind:'PATTERN '+ptNumber(i),title:ui('Pattern tag'),label:ui('Tag · Companion only'),limit:32,value:r.tag||'',
  help:ui('The SMK displays the pad number. Save or export the project to keep this tag. Leave blank to remove it.'),
  action:ui('Apply tag'),apply:tag=>{
   if((r.tag||'')!==tag)markChanged();if(tag)r.tag=tag;else delete r.tag;
   renderProject();status('Pattern '+ptNumber(i)+' · '+(tag?ui('Tag updated'):ui('Tag removed'))+ui('. Save the project to keep changes.'));
  }});
};
function libraryMatch(r){
 const f=r.file,p=f.payload,term=$('librarySearch').value.trim().toLowerCase();
 if(!term)return true;
 const fields=[r.name,r.credit,p.category,categoryMap.get(p.data),f.kind==='recovery'?ui('Recovery Slot ')+slotNumber(p):'',p.notes,p.author,p.description,p.model,p.firmware];
 if(f.kind==='project')p.patterns.forEach((x,i)=>{if(x)fields.push('Pattern '+ptNumber(i),x.tag);});
 if(f.kind==='collection'||f.kind==='project')for(const x of collectionSounds(f)||[])fields.push(x.name||patchName(bytes(x.data)),x.notes,x.category);
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return norm(fields.join(' ')).includes(norm(term));
}
function appendMetadata(row,r){
 const f=r.file,p=f.payload;
 if(f.kind==='backup')row.append(node('p','',new Date(p.createdAt).toLocaleString()+' · Firmware '+p.firmware));
 if(f.kind==='preset'&&p.notes)row.append(node('p','notes',p.notes));
 if(f.kind==='collection'&&p.author)row.append(node('p','',ui('By ')+p.author));
 if(f.kind==='project'){
  const tags=node('div','library-tags');
  p.patterns.forEach((x,i)=>{if(x?.tag){const chip=node('span');chip.append(node('b','',ptNumber(i)),document.createTextNode(' '+x.tag));tags.append(chip);}});
  if(tags.children.length){const details=node('details','shelf-tags');details.append(node('summary','',tags.children.length+' tags'),tags);details.open=!!$('librarySearch').value.trim();row.append(details);}
 }
}
$('librarySearch').oninput=()=>void renderLibrary();
function selectSaved(id){
 switchView('saved');chosen=sounds.find(x=>x.libraryId===id)||chosen;renderPresets();
}
const nameHint=ui('Up to 10 characters · A–Z, 0–9, spaces and hyphens. Notes are searchable and stay off the keyboard.');
function documentDialog(row,copy){
 const {file:f}=row,preset=f.kind==='preset';
 details({kind:ui('LIBRARY / ')+f.kind.toUpperCase(),title:copy?ui('Duplicate'):preset?ui('Preset details'):ui('Rename'),
  label:preset?ui('Synth Name'):ui('Name'),value:copy?copyName(row,savedRows):row.name,limit:preset?10:120,
  notes:preset?f.payload.notes||'':undefined,
  help:preset?nameHint:f.kind==='backup'?ui('Only the label and export filename change. The verified backup stays intact.'):copy?ui('Create an independent copy. The original stays open.'):ui('The saved item and its export name will be updated.'),
  action:copy?ui('Create copy'):ui('Save changes'),
  apply:async(name,notes)=>{
   const change=await revise(row,name,notes);
   if(copy&&change.name===row.name)throw Error(ui('Choose a different name for the copy.'));
   if(preset)change.file=await makeFile('preset',{...change.file.payload,category:categoryOf(f.payload)});
   const id=await lib.reviseDocument(row,change,copy);
   if(!copy){
    if(f.kind==='project'){for(const bank of Object.values(banks))if(bank&&row.ids.includes(bank.id))bank.doc.name=change.name;renderProject();}
    if(f.kind==='collection'&&row.ids.includes(collection?.id)){
     if($('collectionName').value===row.name)$('collectionName').value=change.name;
     collection.name=change.name;
     if(view==='collection'){for(const p of sounds)p.origin=change.name;renderPresets();}
    }
   }
   await refreshLibrary();
   if(preset&&view==='saved')selectSaved(copy?chosen?.libraryId:id);
   if(tab==='library'){if(copy)$('librarySearch').value='';await renderLibrary();}
   status(change.name+(copy?ui(' · Independent copy saved.'):ui(' · Updated in Library.')));
  }});
}
$('editDetails').onclick=()=>{
 if(!chosen)return;
 const source=chosen,index=sounds.indexOf(source),inCollection=view==='collection';
 if(source.libraryId){
  const row=savedRows.find(r=>r.id===source.libraryId);
  if(row)documentDialog(row,false);return;
 }
 details({kind:inCollection?ui('COLLECTION'):'PRESET',title:ui('Preset details'),label:ui('Synth Name'),value:source.name,limit:10,notes:source.notes||'',
  help:nameHint+' '+(inCollection?ui('Save the collection to keep your changes.'):ui('Creates a Library preset. The original stays unchanged.')),
  action:inCollection?ui('Apply to collection'):ui('Save to Library'),
  apply:async(name,notes)=>{
   const patch=editSound(source,name,notes);
   if(inCollection){
    collection.presets[index]=patch;chosen=sounds[index]={...patch,origin:collection.name,kind:'collection'};
    stop();renderPresets();status(ui('Preset updated. Save the collection to keep changes.'));
   }else{
    const r=await lib.save(patch.name,await makeFile('preset',patch));
    await refreshLibrary();selectSaved(r.id);status(ui('Saved in Library · ')+patch.name);
   }
  }});
};

const includedFiles=['SMKSYNTH-Amber37.smkbank','SMKSYNTH-Amber37.smkproject','Padrini_SMK_1.smkbank','Padrini_SMK_-_Patterns_and_Presets.smkproject'];
const includedCache=new Map();
let includedRequest=0;
async function includedFile(name){
 if(!includedCache.has(name))includedCache.set(name,(async()=>{
  const response=await fetch('./included/'+name+(name.startsWith('SMKSYNTH-Amber37.')?'?v=mw2':''));
  if(!response.ok)throw Error(ui('Could not load ')+name);
  const blob=await response.blob();
  const parsed=await readFile(blob);
  const file=JSON.parse(await blob.text());
  return {name:file.payload.name,credit:'Marcus Padrini',file,blob,parsed};
 })().catch(e=>{includedCache.delete(name);throw e;}));
 return includedCache.get(name);
}
async function renderIncluded(){
 const request=++includedRequest,results=await Promise.allSettled(includedFiles.map(includedFile));
 if(request!==includedRequest)return;
 const grid=$('includedCards');grid.replaceChildren();
 results.forEach((result,i)=>{
  if(result.status==='rejected'){
   const retry=node('button','',ui('Retry · ')+includedFiles[i]);retry.onclick=renderIncluded;grid.append(retry);return;
  }
  const row=result.value;
  if(!libraryMatch(row))return;
  const {parsed,blob,file}=row,full=parsed.kind==='project';
  const card=node('article',full?'included-project':'included-bank'),actions=node('div','actions');
  const open=node('button','primary',full?ui('Open full project'):ui('Open collection')),exp=node('button','',ui('Export'));
  const amber=includedFiles[i].startsWith('SMKSYNTH-Amber37.');
  if(amber)card.classList.add('amber37');
  card.append(sleeve(full,amber),node('small','',full?ui('FULL PROJECT'):ui('PRESET COLLECTION')),node('h3','',row.name),
   node('strong','',full?parsed.doc.patterns.filter(Boolean).length+' patterns · '+parsed.doc.presets.length+ui(' user presets'):parsed.presets.length+' presets'),
   node('p','',amber?amberDescription(full):full?ui('Tagged patterns, sounds and favorites. Global settings apply in the simulator only.'):ui(parsed.meta.description)));
  open.onclick=attempt(async()=>{
   if(!full&&collection&&!confirm(ui('Replace the open collection? Unsaved changes to it will be lost.')))return;
   if(await loadFile(blob,false)===false)return;
   status(row.name+ui(' · Working copy. Save to keep your edits in this browser.'));
  });
  exp.onclick=()=>download(file,includedFiles[i]);
  actions.append(open,exp);card.append(actions);grid.append(card);
 });
 includedReady();
}

import {eligible,isC2,recoverC2} from './restore.js?v=1.5.1';
const markerKey='smksynth-c2-restore-sha';
const recoveryMarker={
 get(){try{return localStorage.getItem(markerKey);}catch{return null;}},
 set(sha){localStorage.setItem(markerKey,sha);},
 clear(){try{localStorage.removeItem(markerKey);}catch{}}
};
function openRecovery(row){
 if(busy||!eligible(row))return;
 const dialog=$('recovery'),title=$('restoreTitle'),info=$('restoreStatus'),meter=$('restoreMeter');
 const cancel=$('restoreCancel'),check=$('restoreCheck'),write=$('restoreWrite'),phrase=$('restorePhrase');
 const p=row.file.payload;
 let stopRequested=false,writing=false,resolveConsent=null,done=false;
 const log=communicationLog('restore',ui('Restore safety backup'));
 log.note('SHA-256 '+p.sha256);
 title.textContent=ui('Restore safety backup');
 $('restoreName').textContent=row.name;
 $('restoreDetails').textContent=new Date(p.createdAt).toLocaleString()+' · '+p.patterns+'/16 patterns · '+p.presets+ui(' user presets');
 $('restoreWarning').hidden=false;
 info.textContent=ui('Connect only your SMK-37 Pro/Elite 1.5.0 / 1.5.1. Save any edits, stop PLAY/REC and release keys and sustain. Checking creates a verified safety copy if the bank differs. No writes until you confirm.');
 meter.hidden=write.hidden=$('restoreConsent').hidden=true;
 check.hidden=cancel.disabled=false;cancel.textContent=ui('Cancel');phrase.value='';write.disabled=true;
 const answer=value=>{
  const complete=resolveConsent;resolveConsent=null;
  $('restoreConsent').hidden=write.hidden=true;
  complete?.(value);
 };
 dialog.oncancel=e=>{e.preventDefault();cancel.click();};
 cancel.onclick=()=>{
  if(writing)return;
  if(done||!busy){dialog.close();return;}
  stopRequested=true;cancel.disabled=true;info.textContent=ui('Cancelling check…');answer('');
 };
 phrase.oninput=()=>{write.disabled=phrase.value!=='RESTAURAR';};
 write.onclick=()=>{if(resolveConsent&&!write.disabled&&phrase.value==='RESTAURAR')answer(phrase.value);};
 check.onclick=async()=>{
  if(busy||done)return;
  busy=true;stop();check.hidden=true;title.textContent=ui('Checking keyboard');
  const progress=(msg,fraction)=>{
   info.textContent=ui(log.phase(msg))+(fraction==null?'':' · '+Math.floor(fraction*100)+'%');
   meter.hidden=false;
   if(fraction==null)meter.removeAttribute('value');else meter.value=fraction;
  };
  progress(ui('Connecting via USB MIDI'),null);
  try{
   if(!navigator.requestMIDIAccess||!navigator.locks?.request)throw Error(ui('Use Chrome or Edge with Web MIDI enabled.'));
   const result=await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async lock=>{
    if(!lock)throw Error(ui('Another tab is using the keyboard.'));
    const access=await navigator.requestMIDIAccess({sysex:true});
    const device=await findCompanion(access,isC2);
    try{
     const peers=[...access.inputs.values()].filter(i=>i.state!=='disconnected'&&i!==device.link.input&&i.name===device.name);
     if(peers.length)throw Error(ui('Multiple matching MIDI ports. Connect only one SMK.'));
     return await recoverC2({device,track:log.track,row,load:lib.get,save:lib.saveBackup,marker:recoveryMarker,
      cancel:()=>stopRequested,progress,
      confirm:({index,sha,resume,safety})=>new Promise(resolve=>{
       resolveConsent=resolve;
       title.textContent=resume?ui('Resume interrupted restore?'):ui('Replace the entire saved bank?');
       $('restoreDetails').textContent=device.id.model+' · '+index.patterns+'/16 patterns · '+index.presets+ui(' user presets');
       info.textContent=(resume?ui('The keyboard is waiting for this backup. No new copy of a partial bank will be made.'):ui('Verified copy saved in Library · ')+safety)
        +(index.warnings.length?'\n'+index.warnings.join('\n'):'')+ui('\nKeep USB connected. Do not touch the keyboard or leave this tab.');
       meter.hidden=true;$('restoreConsent').hidden=write.hidden=false;phrase.focus();
      }),
      writing:()=>{
       writing=true;cancel.disabled=true;title.textContent=ui('Restoring · keep USB connected');
       usbSnapshot=null;ab=null;
       progress(ui('Do not disconnect, play or power off'),0);
      }
     });
    }finally{device.link.close();}
   });
   const restored=result==='complete';
   title.textContent=restored?ui('Restore verified'):result==='identical'?ui('Already identical'):ui('Cancelled');
   info.textContent=restored?ui('Keyboard data matches the backup. Power the keyboard off and on now, then use Read SMK via USB to refresh My Synth.'):
    result==='identical'?ui('The saved bank matches this backup. No flash write or restart needed.'):ui('No data was written by this check.');
   if(restored){
    usbSnapshot=null;ab=null;
    if(banks.synth){banks.synth.time=ui('before restore · read again');drawBanks();}
   }
  }catch(e){
   title.textContent=writing?ui('Restore not confirmed'):stopRequested?ui('Check cancelled'):ui('Check stopped');
   log.error(e);
   info.textContent=writing?e.message+ui('\nKeep the SMK powered. Reconnect USB if needed and retry this same backup in Library. Do not reinstall firmware.'):
    (stopRequested?'':e.message+'\n')+ui('No flash write started by this check.');
  }finally{
   log.note(title.textContent);writing=false;done=true;busy=false;
   meter.hidden=$('restoreWarning').hidden=write.hidden=$('restoreConsent').hidden=true;
   cancel.disabled=false;cancel.textContent=ui('Close');status(title.textContent);void renderLibrary();
  }
 };
 dialog.showModal();
}

import {isC3,saveOne,needsRecovery,recoveredPreset} from './preset-write.js?v=1.5.1';
$('writeOne').onclick=()=>{
 if(busy||!ab?.c3||$('writeOne').disabled)return;
 const source={...ab.source},target={...ab.slots[ab.index]},number=slotNumber(target);
 const log=communicationLog('one',ui('Save preset · Slot ')+number);
 const dialog=$('oneDialog'),ok=$('oneConfirm'),exit=$('oneCancel'),meter=$('oneProgress'),info=$('oneInfo');
 let started=false,cancelledHere=false,done=false;
 stopComparison();
 $('oneTitle').textContent=ui('Save to slot ')+number+'?';
 $('oneName').textContent=source.name+' → '+number+' · '+target.name;
 $('oneRisk').textContent=destination(source,target);
 $('oneRisk').className=target.kind;
 info.textContent=(needsRecovery(target,factorySounds)?ui('The current sound will be saved in Library → Recovery. '):ui('No recovery copy needed for a factory or INIT sound. '))+ui('Stop PLAY/REC and release all keys and sustain. Keep only one Pro/Elite 1.5.0 / 1.5.1 connected.');
 ok.textContent=(target.kind==='init'?ui('Save to '):target.kind==='factory'?ui('Override factory '):ui('Replace user preset '))+number;
 ok.className=target.kind==='init'?'primary':'restore-risk';
 exit.textContent=ui('Cancel');exit.disabled=ok.hidden=false;meter.hidden=true;
 exit.onclick=()=>{
  if(started)return;
  if(!busy||done){dialog.close();return;}
  cancelledHere=true;exit.disabled=true;info.textContent=ui('Cancelling check…');
 };
 dialog.oncancel=e=>{e.preventDefault();exit.click();};
 ok.onclick=async()=>{
  if(busy||done)return;
  const saveStart=performance.now();busy=true;ok.hidden=true;meter.hidden=false;meter.value=0;
  $('oneTitle').textContent=ui('Preparing slot ')+number;
  info.textContent=ui('Checking Pro/Elite 1.5.0 / 1.5.1…');
  try{
   const result=await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async lock=>{
    if(!lock)throw Error(ui('Another tab is using the keyboard.'));
    const access=await navigator.requestMIDIAccess({sysex:true});
    const device=await findCompanion(access,isC3);
    try{
     if([...access.inputs.values()].some(i=>i.state!=='disconnected'&&i!==device.link.input&&i.name===device.name))
      throw Error(ui('Connect only one SMK.'));
     return await saveOne({device,track:log.track,source,target,factory:factorySounds,save:lib.saveRecovery,load:lib.get,
      cancel:()=>cancelledHere,writing:()=>{started=true;exit.disabled=true;$('oneTitle').textContent=ui('Saving slot ')+number;},
      progress:(msg,f)=>{if(cancelledHere)return;info.textContent=ui(log.phase(msg))+(f==null?'':' · '+Math.floor(f*100)+'%')+ui(' · Keep USB connected.');if(f==null)meter.removeAttribute('value');else meter.value=f;}
     });
    }finally{device.link.close();}
   });
   const time=new Date().toLocaleString();
   usbSnapshot={bank:result.bank,time};
   const synth=banks.synth;
   if(synth&&!synth.changed){
    const updated=result.bank.presets.find(p=>p.slot===target.slot);
     synth.doc.presets=synth.doc.presets.filter(p=>p.slot!==target.slot).concat(structuredClone(updated)).sort((a,b)=>a.slot-b.slot);
     delete synth.doc.source.sha256;synth.id=false;
    if(activeBank==='synth'){
     project=synth.doc;
     if(['instrument','user','patterns'].includes(view)){
      const slot=chosen?.slot;sounds=viewSounds();chosen=sounds.find(p=>p.slot===slot)??sounds[0];selectedPresets.clear();renderPresets();
     }
     renderProject();
    }
   }else if(synth)synth.time=ui('local edits · read again');

   showBank(source,usbSnapshot);chooseSlot(target.slot);
   $('oneTitle').textContent=ui('Slot ')+number+ui(' saved and verified');
   $('oneRisk').textContent=ui('Only this preset changed. Select it on the keyboard to play it.');
   log.note(ui('Save verified · ')+((performance.now()-saveStart)/1000).toFixed(1)+' s');
   info.textContent=(result.recovery?result.recovery+ui(' saved in Library → Recovery.'):ui('No recovery copy was needed.'));
   const receipt=source.name+ui(' saved to slot ')+number+ui(' · verified');
   status(receipt);
   if(sourceList){
    ab.justSaved=target.slot;
    dialog.close();
    compareStatus(receipt+(result.recovery?' · '+info.textContent:''));
    const arrow=$('sourceNext').disabled?$('sourcePrev'):$('sourceNext');
    arrow.focus({preventScroll:true});
   }
  }catch(e){
   $('oneTitle').textContent=cancelledHere?ui('Cancelled'):started?ui('Save not confirmed'):ui('Save blocked');
   info.textContent=log.error(e)+(started?ui(' Check the keyboard before trying again.'):ui(' No preset was written.'));
   if(!cancelledHere){usbSnapshot=null;ab.c3=false;$('writeOne').disabled=true;$('bankLabel').textContent=ui('Read SMK via USB again before saving.');}
  }finally{
   started=false;done=true;busy=false;meter.hidden=true;exit.disabled=false;exit.textContent=ui('Close');drawBanks();
   void refreshLibrary().catch(()=>{});
  }
 };
 dialog.showModal();exit.focus();
};

import {transferBank,packPatterns} from './pattern-bank.js?v=1.5.1';
async function updateBankButton(){
 const pending=await lib.patternQueue?.get();
 $('sendBank').textContent=pending?ui('Resume pattern bank…'):ui('Save pattern bank to SMK');
 return pending;
}
void updateBankButton().catch(()=>{});
$('sendBank').onclick=attempt(async()=>{
 if(busy||!project)return;
 const log=communicationLog('bank',ui('Save pattern bank'));
 const d=$('bankDialog'),title=$('bankHeading'),source=$('bankSource'),notice=$('bankNotice'),info=$('bankInfo'),meter=$('bankMeter');
 const ok=$('bankProceed'),exit=$('bankExit'),grid=$('bankGrid'),phrase=$('bankPhrase'),verify=$('bankVerify'),exp=$('bankExport');
 const name=bankTitle(activeBank)+' · '+displayProject(),patterns=structuredClone(project.patterns);
 const pending=await updateBankButton();
 let cancelled=false,started=false,answer=null,begin=0,reviewStart=0,reviewTime=0;
 title.textContent=pending?ui('Resume pattern bank'):ui('Save pattern bank to SMK');
 source.textContent=pending?.name||name;
 notice.textContent=pending?ui('Reconnect the same keyboard. Resume uses the previously confirmed patterns and verified backup.'):ui('All 16 positions will match this bank. Empty pads erase stored patterns. Preset slots, favorites and global settings stay unchanged. Tags stay here.');
 info.textContent=pending?ui('Check the transfer before continuing.'):ui('Save any edits on the keyboard first. Stop playback and leave USB connected. A full copy of saved data will be verified in Library before confirmation.');
 grid.replaceChildren();phrase.value='';meter.hidden=verify.hidden=exp.hidden=true;
 ok.hidden=ok.disabled=exit.disabled=false;ok.textContent=ui('Check keyboard');exit.textContent=ui('Cancel');
 exit.onclick=()=>{
  if(!busy){d.close();return;}
  if(started)return;
  cancelled=true;exit.disabled=true;answer?.('');
 };
 d.oncancel=e=>{e.preventDefault();exit.onclick();};
 const progress=(msg,f)=>{
  meter.hidden=false;
  if(f==null)meter.removeAttribute('value');else meter.value=f;
  info.textContent=ui(log.phase(msg))+(f==null?'':' · '+Math.round(100*f)+'%')+ui(' · Keep USB connected.');
 };
 const review=async rec=>{
  const backup=await lib.get(rec.backupId);
  if(cancelled)return '';
  meter.hidden=true;
  reviewStart=performance.now();
  title.textContent=rec.resume?ui('Resume confirmed bank'):ui('Review all 16 pads');
  source.textContent=rec.name;
  const removed=rec.rows.filter(r=>r.action==='Clear').length;
  notice.textContent=(rec.resume?ui('Changes relative to the original backup. '):'')+(removed?removed+ui(' stored pattern(s) will be erased. '):ui('No pads will be cleared. '))+ui('Only sequences and their scenes will be synced. Restart required.');
  for(const r of rec.rows){
   const pad=node('div',r.action);
   pad.append(node('b','',ptNumber(r.slot)+' · '+ui(r.action)),node('span','',[r.tag,r.bpm?r.bpm+' BPM':r.occupied?ui('Master BPM'):''].filter(Boolean).join(' · ')||ui('Empty')));
   grid.append(pad);
  }
  info.textContent=ui('Verified in Library · ')+rec.backupName;
  exp.hidden=verify.hidden=ok.hidden=false;ok.disabled=true;
  exp.onclick=()=>download(backup.file.payload,filename(backup.name)+'.smksynth');
  ok.textContent=rec.resume?ui('Resume transfer'):ui('Save pattern bank');
  phrase.oninput=()=>{ok.disabled=phrase.value.trim()!=='PATTERNS';};
  d.scrollTop=0;
  return new Promise(resolve=>{
   answer=resolve;
   ok.onclick=()=>{if(!ok.disabled){reviewTime=performance.now()-reviewStart;ok.hidden=exp.hidden=verify.hidden=true;grid.replaceChildren();answer=null;resolve(phrase.value.trim());}};
  });
 };
 ok.onclick=async()=>{
  if(busy)return;
  busy=true;stop();ok.hidden=true;title.textContent=ui('Checking keyboard');progress(ui('Connecting'),null);
  try{
   if(!navigator.locks?.request||!navigator.requestMIDIAccess)throw Error(ui('Use Chrome or Edge on desktop with Web MIDI.'));
   const result=await navigator.locks.request('obervave-smk37-firmware-update',{ifAvailable:true},async lock=>{
    if(!lock)throw Error(ui('Another tab is using the keyboard.'));
    const access=await navigator.requestMIDIAccess({sysex:true});
    const device=await findCompanion(access,isC3);
    try{
     if([...access.inputs.values()].some(i=>i.state!=='disconnected'&&i!==device.link.input&&i.name===device.name))throw Error(ui('Connect only one SMK.'));
     begin=performance.now();
     return await transferBank({device,track:log.track,name,patterns,queue:lib.patternQueue,save:lib.saveBackup,load:lib.get,confirm:review,cancel:()=>cancelled,progress,
      writing(){started=true;exit.disabled=true;title.textContent=ui('Saving pattern bank');notice.textContent=ui('Do not disconnect USB or turn off the keyboard.');progress(ui('Writing patterns'),0);}});
    }finally{device.link.close();}
   });
   title.textContent=result.cancelled?ui('Cancelled'):result.identical?ui('Already in sync'):ui('Pattern bank verified');
   info.textContent=result.cancelled?(result.resume?ui('Resume remains available.'):ui('No changes written. Backup kept in Library.')):result.identical?ui('No changes written. Backup saved in Library.'):(result.restart?ui('Turn the keyboard off and back on. '):'')+ui('Use Read SMK via USB to refresh My Synth.');
   if(result.verified){started=true;log.note('USB '+((performance.now()-begin-reviewTime)/1000).toFixed(1)+' s');}
  }catch(e){
   title.textContent=started?ui('Transfer not confirmed'):cancelled?ui('Cancelled'):ui('Check stopped');
   info.textContent=log.error(e)+(started?ui(' Keep USB connected. Choose Resume pattern bank in this browser.'):'');
  }finally{
   log.note(title.textContent);
   if(started){usbSnapshot=null;ab=null;if(banks.synth)banks.synth.time=ui('before transfer · read again');}
   busy=false;started=false;grid.replaceChildren();notice.textContent='';
   ok.hidden=exp.hidden=verify.hidden=meter.hidden=true;exit.disabled=false;exit.textContent=ui('Close');
   status(title.textContent);drawBanks();d.scrollTop=0;
   await updateBankButton().catch(()=>{});
  }
 };
 d.showModal();d.scrollTop=0;
});

let studioHost=null;
$('openStudio').onclick=()=>openPatternStudio();
function openPatternStudio(saved){
 stop();
 const doc=project,slot=selected,source=doc.patterns[slot],bank=banks[activeBank];
 const check=()=>{if(project!==doc||bank!==banks[activeBank]||doc.patterns[slot]!==source)throw Error(ui('Project changed'));};
 studioHost={
  bpm:effectiveBpm(),volume:volumeSlider,stop,
  monitor:solo=>send({t:'monitor',solo,mute:0}),
  update:(data,id,loop)=>send({t:'studio-steps',data,id,loop}),
  async play(draft){
   check();
   const patterns=doc.patterns.slice();patterns[slot]=draft;
   const w=await start(session({...doc,patterns},{startSlot:slot,tempo:$('tempoMode').value,bpm:this.bpm,monitorPreview:true}),'pattern',draft);
   w.port.postMessage({t:'play'});return w.live;
  },
  apply(draft){
   check();const one=Array(16).fill(null);one[slot]=draft;packPatterns(one);
   doc.patterns[slot]=draft;markChanged();renderProject();renderPresets();
   status(language==='pt-BR'?'Pattern aplicado localmente. Salve o projeto para manter as edições.':'Pattern applied locally. Save the project to keep your edits.');
  }
 };
 studioHost.remember=remember;
 openStudio(source,studioHost,saved);
 remember();
};

import {exportDialog} from './daw/dialog.js?v=loop2';
$('exportDaw').onclick=attempt(()=>{
 const bpm=effectiveBpm();
 stop();
 exportDialog({doc:project,slot:selected,bpm,getWasm});
});
