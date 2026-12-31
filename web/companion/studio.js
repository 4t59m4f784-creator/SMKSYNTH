// SPDX-License-Identifier: GPL-3.0-only
import {language} from './language.js?v=1.5.1';
import {patternInfo} from './codec.js?v=1.5.1';
import {clone,record,moveNote,header,step,length,resize,notes,hits,setNote,drumNames,readPage,paste,auto} from './sequence.js?v=a2';
const tr=(en,pt)=>language==='pt-BR'?pt:en;
const colors=['#81bcff','#c4a1ff','#70e0bd','#ff9a86'];
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const pitch=n=>names[n%12]+(Math.floor(n/12)-1);
const divs=['1/4','1/8','1/8T','1/16','1/16T','1/32','1/32T'];
const limits=[4,127,127,127,4,127,127,48,1,127,127,127,127,127,127,127,5,127,127,127,127,127,127,127,127,127,127,127,5,127,127,2,127,127,127,127,2,2,3,8,127,127,127,127,24,127,127,5,6,4,127,127,127,127,127,6,127,127,127,127,127,127,127];
const params='O1_WAVE O1_PW O1_LVL NOISE O2_WAVE O2_PW O2_LVL O2_SEMI SYNC XMOD ENV_O2 O2_FINE CUTOFF RESO FENV_AMT KEYTRK FTYPE DRIVE VEL_FLT VEL_AMP FA FD FS FR AA AD AS AR LFO_SHAPE LFO_RATE LFO_DELAY LFO_PHASE LFO_PITCH LFO_PWM LFO_FLT LFO_AMP LFO_PITCH_TO LFO_PWM_TO MODE UNI_N UNI_DET GLIDE VINTAGE SPREAD BEND VOLUME MOD_DEPTH ARP_MODE ARP_DIV ARP_OCT ARP_GATE FMORPH CHO_RATE CHO_DEPTH CHO_MIX DLY_TIME DLY_FB DLY_TONE DLY_MIX REV_SIZE REV_DAMP REV_PRE REV_MIX'.split(' ');
const fmt=i=>String(i).padStart(2,'0');
const range=n=>Array.from({length:n},(_,i)=>i);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function openStudio(r,host,saved){
 const d=document.createElement('dialog');d.id='studio';d.setAttribute('aria-label','Pattern Studio');
 const $=id=>d.querySelector('#st'+id),all=s=>d.querySelectorAll(s);
 const info=patternInfo(r),original=clone(r);
 let p=original.slice(),t=0,j=0,size=16,undo=[],redo=[],clip,drag=null,playing=false,loop=false,solo=false,token=0,follow=true,lane=0,last=-1,stale=false;
 let writing=false,picked=null;
 const drum=()=>info.parts[t].engine==='DRUM-X',len=()=>length(p,t),base=()=>Math.floor(j/size)*size,count=()=>Math.min(size,len()-base());
 const fields=[['Velocity',1,127,4],['Gate',0,127,5],['Ratchet',1,4,6],[tr('Chance %','Chance %'),0,100,7],['Nudge',0,127,8]];
 const active=(i,n)=>drum()?!!(hits(p,t,i)&1<<n):notes(p,t,i).includes(n);
 const has=i=>drum()?hits(p,t,i):notes(p,t,i).length;
 const val=(i,k)=>{const v=p[step(t,i)+fields[k][3]];return k===2?(v&3)+1:k===0?v||100:v;};
 const write=(i,k,v)=>{const x=step(t,i)+fields[k][3];p[x]=k===2?(p[x]&252)|(v-1):v;};
 d.innerHTML=`<div class="stTop"><div class="stBrand">SMK<span>SYNTH</span> <b>Studio</b> <small>ALPHA 3</small></div>
 <strong id="stTitle"></strong><span class="stSpace"></span>
 <button id="stUndo">↶ ${tr('Undo','Desfazer')}</button><button id="stRedo">↷ ${tr('Redo','Refazer')}</button>
 <button id="stApply">${tr('Apply to bank','Aplicar ao banco')} ✓</button><button id="stClose" aria-label="${tr('Close','Fechar')}">✕</button></div>
 <div class="stRow stTransport"><button id="stPlay">▶ PLAY</button><button id="stStop">■ STOP</button>
 <b>${host.bpm} BPM</b><button id="stSolo">Solo</button><button id="stLoop">↻ ${tr('Loop page · solo','Loop da página · solo')}</button>
 <button id="stFollow">${tr('Follow','Seguir')}</button><span id="stPos">—</span><span class="stSpace"></span>
 <label>Master <input id="stVol" type="range" max="140" value="${host.volume.value}"><output id="stDb"></output></label></div>
 <div id="stTracks"></div>
 <div class="stRow"><b id="stMode"></b>
 <label>${tr('Length','Passos')} <input type="number" min="0" max="256" id="stLen"></label>
 <label>Grid <select id="stDiv">${divs.map(v=>'<option>'+v+'</option>').join('')}</select></label>
 <label>Swing % <input type="number" min="50" max="75" id="stSwing"></label>
 <label id="stTransLabel">Transpose <input type="number" min="-24" max="24" id="stTrans"></label>
 <span class="stSpace"></span><button id="stCopy">${tr('Copy page','Copiar página')}</button><button id="stPaste">${tr('Paste','Colar')}</button>
 <button id="stClear">${tr('Clear page','Limpar página')}</button></div>
 <div class="stRow stNav"><div id="stTools" role="group" aria-label="Studio">
 <button id="stSelect">↖ ${tr('Select','Selecionar')}</button><button id="stWrite">✎ ${tr('Write','Escrever')}</button>
 <button id="stRemove">⌫ ${tr('Delete','Apagar')}</button></div><button id="stPrev">‹</button><div id="stPages"></div><button id="stNext">›</button>
 <button id="stCenter">◎ ${tr('Center','Centralizar')}</button><select id="stSize" aria-label="Zoom"><option>16</option><option>32</option></select></div>
 <div id="stBody"><section id="stSheet"><div id="stRoll"></div><div class="stRow stLane"><select id="stLane" aria-label="Lane"></select><span id="stHelp"></span></div><div id="stBars"></div></section>
 <aside><div class="stRow"><b id="stStep"></b><button id="stOn"></button></div><div id="stChord"></div><div id="stFields"></div>
 <p id="stHint"></p></aside></div>
 <footer><span id="stMessage" role="status"></span><span>${tr('Local draft · No hardware writes','Rascunho local · Não grava no teclado')}</span></footer>`;
 document.body.append(d);d.showModal();
 $('Title').textContent='Pattern '+fmt(r.slot+1)+(r.tag?' · '+r.tag:'');
 const msg=s=>$('Message').textContent=s;
 const volume=()=>{$('Db').textContent=$('Vol').value+'%';};
 volume();$('Vol').oninput=()=>{volume();host.volume.value=$('Vol').value;host.volume.oninput();};
 $('Vol').onchange=()=>host.volume.onchange();
 function state(){
  $('Undo').disabled=!undo.length;$('Redo').disabled=!redo.length;
  $('Apply').disabled=same(original,p);$('Play').textContent=stale?'↻ PLAY':'▶ PLAY';
  $('Stop').disabled=!playing;
  for(const [id,on] of [['Solo',solo||loop],['Loop',loop],['Follow',follow]])$(id).setAttribute('aria-pressed',on);
  $('Solo').disabled=loop;$('Loop').disabled=(!len()&&!loop)||(playing&&!live);
 }
 let live=false,revision=0;
 let initial=null;
 const compatible=()=>initial.length===p.length&&same(initial.subarray(13416,13424),p.subarray(13416,13424));
 const page=()=>loop&&count()&&base()+count()<=length(initial,t)?{track:t,start:base(),n:count()}:null;
 function sync(){
  if(!playing||!live)return;
  // Legacy drum conversion changes the record layout. Keep loop controls
  // responsive against the last playable copy until the next PLAY.
  const data=compatible()?p.slice():initial.slice();
  // Transport settings stay at their PLAY values until a deliberate restart.
  data.set(initial.subarray(0,36));
  data.set(initial.subarray(9252,13416),9252);
  host.update(data,++revision,page());
 }
 host.sync=m=>{
  if(!playing||m.id!==revision)return;
  stale=!m.ok||!compatible()||!same(initial.subarray(0,36),p.subarray(0,36))||!same(initial.subarray(9252,13416),p.subarray(9252,13416));state();
  msg(stale?restart:tr('Live · Changes play on the next pass','Ao vivo · Alterações na próxima passagem'));
 };
 function stop(){token++;revision++;live=false;playing=stale=false;host.stop();last=-1;cursor(-1);state();$('Pos').textContent='—';}
 function monitor(){host.monitor(solo||loop?1<<t:0);}
 async function play(){
  if(loop&&!len())return;
  stop();const id=token;playing=true;state();msg(tr('Loading…','Carregando…'));
  try{
   initial=p.slice();
   const ready=await host.play(record(r,initial));
   if(id!==token)return;
   live=ready;state();monitor();
   if(!live&&loop){loop=false;monitor();state();msg(restart);}
   else if(stale||loop)changed();
   else msg(live?tr('Live step editing','Edição de passos ao vivo'):tr('Playing draft','Tocando rascunho'));
  }catch(e){if(id===token){stop();msg(e.message);}}
 }
 const restart=tr('Press PLAY to hear your changes','Pressione PLAY para ouvir as alterações');
 function cursor(i){
  all('.stNow').forEach(el=>el.classList.remove('stNow'));
  if(i>=0)all('[data-i="'+i+'"]').forEach(el=>el.classList.add('stNow'));
 }
 host.tick=m=>{
  if(!playing||!m.running||!m.position)return;
  const i=m.position[t];
  if(i===last)return;last=i;$('Pos').textContent='ABCD'[t]+' · '+fmt(i+1);
  if(follow&&!loop&&!drag&&!stale&&i>=0&&i<len()&&(i<base()||i>=base()+size)&&!d.querySelector('input:focus')){j=i;picked=null;render(false);}
  cursor(i);
 };
 $('Play').onclick=play;$('Stop').onclick=()=>{stop();msg('');};
 $('Solo').onclick=()=>{solo=!solo;monitor();state();};
 $('Follow').onclick=()=>{follow=!follow;state();};
 $('Loop').onclick=()=>{
  if(!loop&&!len())return;
  loop=!loop;last=-1;state();
  if(playing){sync();monitor();}else msg('');
 };
 function close(){stop();host.tick=null;host.draft=null;d.close();d.remove();host.remember?.();}
 $('Close').onclick=()=>{if(same(original,p)||confirm(tr('Discard changes?','Descartar alterações?')))close();};
 d.oncancel=e=>{e.preventDefault();$('Close').click();};
 $('Apply').onclick=()=>{try{host.apply(record(r,p));close();}catch(e){msg(e.message);}};
 const snapshot=()=>({p:p.slice(),j,t,picked});
 function choose(n){
  picked=n;
  if(playing)follow=false;
 }
 function tool(writeMode){
  if(drag)return;
  writing=writeMode;d.classList.toggle('writing',writing);
  $('Select').setAttribute('aria-pressed',!writing);
  $('Write').setAttribute('aria-pressed',writing);
  bars();cursor(last);
 }
 $('Select').onclick=()=>tool(false);
 $('Write').onclick=()=>tool(true);
 $('Remove').onclick=()=>{
  if(!drag&&picked!==null&&active(j,picked))edit(()=>{
   p=setNote(p,t,j,drum(),picked,false);picked=null;
  });
 };
 function changed(){
  if(playing&&live){
   sync();
   return;
  }
  stale=playing;msg(playing?restart:same(original,p)?tr('Original pattern','Pattern original'):tr('Draft edited · Apply before closing','Rascunho editado · Aplique antes de fechar'));
 }
 function commit(before){
  if(!same(before.p,p)){undo.push(before);if(undo.length>96)undo.shift();redo=[];changed();}
  render(false);
 }
 function edit(fn){
  const before=snapshot();
  try{fn();commit(before);}catch(e){p=before.p;msg(e.message);render(false);}
 }
 function history(from,to){
  if(!from.length||drag)return;
  to.push(snapshot());({p,t,j,picked}=from.pop());lane=0;changed();render(true);monitor();
 }
 $('Undo').onclick=()=>history(undo,redo);$('Redo').onclick=()=>history(redo,undo);
 d.onkeydown=e=>{
  e.stopPropagation();
  if(drag||e.target.matches('input,select'))return;
  if(e.key==='Backspace'||e.key==='Delete'){
   e.preventDefault();if(!e.repeat)$('Remove').click();return;
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?$('Redo'):$('Undo')).click();}
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)(playing&&!stale?$('Stop'):$('Play')).click();}
 };
 function nav(a,i){
  if(drag)return;

  picked=null;
  if(t!==a){lane=0;t=a;last=-1;monitor();}
  else if(playing)follow=false;
  j=clamp(i,0,Math.max(0,len()-1));if(loop){if(!len())loop=false;sync();monitor();last=-1;}render(true);
 }
 $('Prev').onclick=()=>nav(t,base()-size);$('Next').onclick=()=>nav(t,base()+size);
 $('Size').onchange=()=>{size=+$('Size').value;nav(t,j);};
 $('Copy').onclick=()=>{clip=readPage(p,t,base(),count(),drum());render(false);msg(tr('Notes and step values copied · Automation stays in place','Notas e passos copiados · Automação fica no lugar'));};
 $('Paste').onclick=()=>edit(()=>{p=paste(p,t,base(),clip);});
 $('Clear').onclick=()=>edit(()=>{
  for(let i=base();i<base()+count();i++)for(const n of drum()?range(8):notes(p,t,i))if(active(i,n))p=setNote(p,t,i,drum(),n,false);
 });
 function number(el,fn){
  el.onchange=()=>{if(el.value!==''&&el.validity.valid)edit(()=>fn(+el.value));else render(false);};
 }
 number($('Len'),v=>{if(loop&&playing)stop();resize(p,t,v);j=clamp(j,0,Math.max(0,v-1));});
 number($('Swing'),v=>p[header(t)+3]=v);
 number($('Trans'),v=>p[header(t)+4]=v);
 $('Div').onchange=()=>edit(()=>p[header(t)+2]=$('Div').selectedIndex);
 $('On').onclick=()=>edit(()=>p[step(t,j)+6]^=128);
 $('Lane').onchange=()=>{lane=+$('Lane').value;bars();};
 $('Center').onclick=center;
 function tracks(){
  $('Tracks').replaceChildren();
  info.parts.forEach(({name,engine},a)=>{
   const b=document.createElement('button'),n=length(p,a);
   b.style.setProperty('--part',colors[a]);b.setAttribute('aria-pressed',a===t);
   b.innerHTML=`<i>${'ABCD'[a]}</i><strong></strong><small>${engine} · ${n}</small><div></div>`;
   b.querySelector('strong').textContent=name;
   for(let k=0;k<32;k++){
    let h=0;
    for(let i=Math.floor(k*n/32);i<Math.ceil((k+1)*n/32);i++)
     if((engine==='DRUM-X'?hits(p,a,i):notes(p,a,i).length)&&!(p[step(a,i)+6]&128))h=Math.max(h,p[step(a,i)+4]||100);
    const bar=document.createElement('span');bar.style.height=h?Math.ceil(h/10)+'px':'2px';bar.style.opacity=h?1:.25;b.lastChild.append(bar);
   }
   b.onclick=()=>nav(a,base()<n?base():0);$('Tracks').append(b);
  });
 }
 function center(){
  if(drum())return;
  let ns=range(count()).flatMap(k=>notes(p,t,base()+k));
  if(!ns.length)ns=range(len()).flatMap(k=>notes(p,t,k));
  const mid=ns.length?(Math.max(...ns)+Math.min(...ns))/2:60;
  const el=$('Roll');el.scrollTop=(127-mid)*21-el.clientHeight/2+26;
 }
 function inspect(){
  $('Step').textContent=tr('STEP ','PASSO ')+fmt(j+1);
  $('On').textContent=p[step(t,j)+6]&128?'OFF':'ON';
  $('On').setAttribute('aria-pressed',$('On').textContent==='ON');
  $('Chord').replaceChildren();
  const ns=drum()?range(8).filter(n=>active(j,n)):notes(p,t,j);
  ns.forEach(n=>{
   const b=document.createElement('button');b.textContent=drum()?drumNames[n]:pitch(n);b.setAttribute('aria-pressed',picked===n);
   b.onclick=()=>{choose(n);render(false);};$('Chord').append(b);
  });
  if(!ns.length)$('Chord').textContent=tr('Empty step','Passo vazio');
  $('Fields').replaceChildren();
  for(const k of range(fields.length)){
   if(drum()&&k===1)continue;
   const [name,min,max]=fields[k],v=val(j,k),label=document.createElement('label');
   label.innerHTML=`${name}${k===1&&v===127?' · TIE':''}<input type="number" min="${min}" max="${max}" value="${v}"><input type="range" aria-label="${name}" min="${min}" max="${max}" value="${v}">`;
   const [num,slider]=label.querySelectorAll('input');
   number(num,v=>write(j,k,v));number(slider,v=>write(j,k,v));
   slider.oninput=()=>num.value=slider.value;
   $('Fields').append(label);
  }
  $('Hint').textContent=tr('Values shared by all hits in this step.','Valores comuns a todo o passo.')+(drum()?'':tr(' Up to 4 notes. Gate 127 ties repeated notes.',' Até 4 notas. Gate 127 liga notas repetidas.'));
 }
 const markup=(i,n)=>active(i,n)?`<i class="${i===j&&n===picked?'picked':''}" style="--alpha:${.43+.57*val(i,0)/127};--gate:${drum()?100:Math.max(12,100*(val(i,1)+1)/128)}%">${val(i,2)>1?'×'+val(i,2):drum()?'':val(i,1)===127?'→':''}</i>`:'';
 const column=i=>`data-i="${i}" class="${i===j?'stSel ':''}${i>=len()?'stVoid ':''}${i%[1,2,3,4,6,8,12][p[header(t)+2]]===0?'stBeat ':''}${i<len()&&p[step(t,i)+6]&128?'stOff':''}"`;
 function roll(){
  const scroll=$('Roll').scrollTop,cols=range(size).map(k=>base()+k);
  const rows=drum()?range(8):range(127).map(k=>127-k);
  $('Roll').innerHTML=`<div class="stLine stHead"><b>${drum()?'DRUM-X':'KEY'}</b>${cols.map(i=>`<button ${column(i)}>${i<len()?fmt(i+1):''}</button>`).join('')}</div>`+
  rows.map(n=>`<div class="stLine ${drum()?'stDrum':n%12===0?'stC':names[n%12].includes('♯')?'stBlack':''}" data-n="${n}"><b>${drum()?drumNames[n]:pitch(n)}</b>${cols.map(i=>`<div ${column(i)}>${i<len()?markup(i,n):''}</div>`).join('')}</div>`).join('');
  $('Roll').scrollTop=scroll;
 }
 const addr=i=>auto(t,lane-5)+4+i;
 const maxVal=()=>lane<5?fields[lane][2]:limits[p[auto(t,lane-5)]]===4&&p[auto(t,lane-5)]===4&&!drum()?3:limits[p[auto(t,lane-5)]];
 const value=i=>lane<5?val(i,lane):p[addr(i)];
 function bar(i){
  const v=value(i);
  return (lane<5&&!has(i)||v===255)?'':`<i style="height:${Math.max(4,100*v/maxVal())}%"></i><span>${v}</span>`;
 }
 function bars(){
  $('Bars').innerHTML='<b>'+ (lane<5?'STEP':'AUTO')+'</b>'+range(size).map(k=>{const i=k+base();return `<div ${column(i)}>${i<len()?bar(i):''}</div>`;}).join('');
  $('Help').textContent=lane>=5?tr('Draw automation · Right click to erase','Desenhe a automação · Botão direito apaga'):!writing?tr('Click to select · Drag to move · Delete to remove','Clique para selecionar · Arraste para mover · Delete para apagar'):drum()?tr('Drag to add hits · Existing hits are kept','Arraste para adicionar batidas · As existentes são mantidas'):tr('Click empty space to add · Drag right to sustain','Clique no espaço vazio para inserir · Arraste para a direita para sustentar');
 }
 function render(recenter){
  if(j>=len()||picked!==null&&!active(j,picked))picked=null;
  $('Remove').disabled=picked===null;
  d.style.setProperty('--ink',colors[t]);d.style.setProperty('--cols',size);d.classList.toggle('dense',size===32);
  $('Mode').textContent=drum()?'DRUM GRID':'PIANO ROLL';
  $('Len').value=len();$('Div').selectedIndex=p[header(t)+2];$('Swing').value=p[header(t)+3];
  $('TransLabel').hidden=drum();$('Trans').value=(p[header(t)+4]<<24)>>24;
  $('Center').hidden=drum();$('Prev').disabled=!base();$('Next').disabled=base()+size>=len();
  $('Copy').disabled=$('Clear').disabled=!len();$('Paste').disabled=!clip||clip.drum!==drum()||clip.steps.length>count();
  $('Pages').replaceChildren();
  for(let i=0;i<len();i+=size){
   const b=document.createElement('button');b.textContent=fmt(i+1)+'–'+fmt(Math.min(len(),i+size));
   b.setAttribute('aria-pressed',base()===i);b.onclick=()=>nav(t,i);$('Pages').append(b);
  }
  const pg=$('Pages').querySelector('[aria-pressed=true]');if(pg)$('Pages').scrollLeft=pg.offsetLeft-$('Pages').offsetLeft-70;
  $('Lane').replaceChildren();
  fields.forEach(([name],k)=>{if(!drum()||k!==1)$('Lane').add(new Option(name,k));});
  if(p[9252]===65&&p[9253]===85&&p[9254]===84&&p[9255]===79)for(let l=0;l<4;l++){
   const id=p[auto(t,l)];if(params[id])$('Lane').add(new Option('AUTO '+(l+1)+' · '+params[id],l+5));
  }
  $('Lane').value=lane;
  d.querySelector('aside').hidden=!len();
  tracks();roll();bars();if(len())inspect();state();cursor(last);if(recenter)center();
  if(!drag)host.remember?.();
 }
 function hit(el){
  const cell=el?.closest('[data-i]');
  if(!cell||!d.contains(cell)||+cell.dataset.i>=len())return null;
  return {cell,i:+cell.dataset.i,n:Number(cell.parentElement.dataset.n)};
 }
 function paint(e,h){
  const {cell,i,n}=h;
  if(drag.bars){
   if(!cell.closest('#stBars'))return;
   const rect=cell.getBoundingClientRect(),v=clamp(Math.round((rect.bottom-e.clientY)*maxVal()/rect.height),lane<5?fields[lane][1]:0,maxVal());
   if(lane>=5)p[addr(i)]=drag.erase?255:v;else if(has(i))write(i,lane,v);
   cell.innerHTML=bar(i);j=i;inspect();return;
  }
  if(!Number.isInteger(n)||drag.end===cell)return;
  const {first,before}=drag;
  if(!writing&&!drag.moved){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
   drag.moved=true;
  }
  drag.end=cell;
  try{
   if(!writing){
    p=moveNote(before.p,t,drum(),first,h);
    j=i;picked=n;
   }else if(drum()){
    p=setNote(p,t,i,true,n,true);j=i;picked=n;
   }else{
    p=before.p.slice();
    const end=Math.max(first.i,i);
    for(let k=first.i;k<=end;k++){
     p=setNote(p,t,k,false,first.n,true);
     if(k<end)write(k,1,127);
    }
    j=end;picked=first.n;
   }
   const dirty=new Set([first.i,i,drag.prev??i]);
   if(writing&&!drum())for(let k=first.i;k<=Math.max(i,drag.prev??i);k++)dirty.add(k);
   for(const k of dirty){
    const keys=drum()?range(8):new Set([...notes(p,t,k),...notes(before.p,t,k),first.n,drag.prevN??n]);
    for(const key of keys){
     const el=$('Roll').querySelector('[data-n="'+key+'"] [data-i="'+k+'"]');
     if(el)el.innerHTML=markup(k,key);
    }
   }
   drag.prev=i;drag.prevN=n;bars();inspect();
  }catch(err){
   p=before.p.slice();j=first.i;picked=writing?null:first.n;roll();bars();inspect();
   msg(err.message==='poly'?tr('Four notes maximum','Máximo de quatro notas'):tr('Destination occupied · Original kept','Destino ocupado · Original mantido'));
  }
 }
 function down(e){
  if(drag||e.button!==0&&e.button!==2)return;
  const h=hit(e.target);if(!h)return;
  const isBars=!!h.cell.closest('#stBars'),head=!!h.cell.closest('.stHead');
  if(e.button===2&&(!isBars||lane<5))return;
  if(document.activeElement?.matches('input'))document.activeElement.blur();
  e.preventDefault();
  const before=snapshot();
  j=h.i;
  const exists=!head&&!isBars&&active(j,h.n);
  choose(exists?h.n:null);
  if(head||!isBars&&(writing?exists:!exists)){render(false);return;}
  drag={first:h,before,bars:isBars,erase:e.button===2,id:e.pointerId,x:e.clientX,y:e.clientY};
  d.setPointerCapture(e.pointerId);
  if(!writing&&!isBars){render(false);return;}
  paint(e,h);
 }
 $('Roll').onpointerdown=$('Bars').onpointerdown=down;
 $('Bars').oncontextmenu=e=>e.preventDefault();
 const target=e=>hit(document.elementFromPoint(e.clientX,e.clientY));
 d.onpointermove=e=>{if(drag?.id===e.pointerId){const h=target(e);if(h)paint(e,h);}};
 function cancel(e){
  if(drag?.id!==e.pointerId)return;
  ({p,j,picked}=drag.before);drag=null;render(false);
 }
 d.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  if(!writing&&!drag.bars){
   const h=target(e);
   if(!h||!Number.isInteger(h.n))return cancel(e);
   paint(e,h);
  }
  const before=drag.before;drag=null;commit(before);
 };
 d.onlostpointercapture=d.onpointercancel=cancel;
 // Recover only a draft for this exact pattern. Keep the original bank
 // untouched until Apply, including when reloading halfway through a drag.
 host.draft=()=>({slot:r.slot,source:r.data,p:drag?.before.p??p,t,j,size,lane,picked,writing,follow});
 if(saved?.source===r.data&&saved.p instanceof Uint8Array&&saved.p.length===original.length&&
    same(saved.p.slice(0,4),original.slice(0,4))&&range(4).every(i=>length(saved.p,i)<=256&&saved.p[header(i)+2]<=6)){
  if(!same(original,saved.p))undo.push(snapshot());
  p=saved.p.slice();t=clamp(saved.t|0,0,3);j=clamp(saved.j|0,0,Math.max(0,len()-1));
  size=saved.size===32?32:16;$('Size').value=size;
  lane=clamp(saved.lane|0,0,8);picked=Number.isInteger(saved.picked)?saved.picked:null;
  follow=saved.follow!==false;
 }
 tool(saved?.writing===true);
 render(true);msg(tr('Select a note to inspect it','Selecione uma nota para ver os detalhes'));
}
