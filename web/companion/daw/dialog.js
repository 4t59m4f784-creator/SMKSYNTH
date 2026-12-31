// SPDX-License-Identifier: GPL-3.0-only
import {plan,jobs,letters,rate,number} from './plan.js?v=loop2';
import {language} from '../language.js?v=1.0-c6';
export function exportDialog({doc,slot,bpm,getWasm}){
 const pt=language==='pt-BR',tr=(en,br)=>pt?br:en;
 const r=doc.patterns[slot],base=plan(r,bpm,1,0),d=document.createElement('dialog');
 d.id='dawExport';d.setAttribute('aria-labelledby','dawTitle');
 const check=(key,label,checked=false)=>`<label class="daw-check"><input type="checkbox" name="${key}" ${checked?'checked':''}>${label}</label>`;
 d.innerHTML=`
 <div class="daw-head"><div><small>SMKSYNTH &nbsp; / &nbsp; PATTERN ${number(slot)}</small><h2 id="dawTitle">Export to DAW</h2></div>
 <button type="button" class="daw-close" aria-label="${tr('Close','Fechar')}">×</button></div>
 <div class="daw-song"><strong></strong><b>${bpm} BPM</b></div>
 <form>
 <fieldset><legend>${tr('Files in ZIP','Arquivos no ZIP')}</legend>
 <div class="daw-grid">
 ${check('master',tr('Master with FX','Master com efeitos'),true)}
 ${check('midi',tr('Multitrack + individual MIDI','MIDI multitrack + individuais'),true)}
 ${check('dry',tr('Tracks without FX','Pistas sem efeitos'),true)}
 ${check('wet',tr('Tracks with FX','Pistas com efeitos'))}
 ${check('project',tr('Pattern project','Projeto do pattern')+' (.smkproject)',true)}
 ${check('cc',tr('MIDI automation (CC)','Automação MIDI (CC)'),true)}
 </div></fieldset>
 <fieldset><legend>${tr('Individual tracks and MIDI','Pistas individuais e MIDI')}</legend>
 <div class="daw-parts"></div>
 <p>${tr('The master uses the saved mix. Temporary mute and solo are ignored.','O master usa a mixagem salva. Mute e solo temporários ficam de fora.')}</p>
 </fieldset>
 <fieldset class="daw-grid">
 <label>${tr('Repetitions','Repetições')}<select name="loops">${[1,2,4,8,16].map(v=>`<option value="${v}">${v} ×</option>`).join('')}</select></label>
 <label>${tr('Master / FX tail','Cauda do master e FX')}<select name="tail">${[0,1,2,4,8].map(v=>`<option value="${v}" ${v===2?'selected':''}>${v?v+' s':tr('None · loop','Sem cauda · loop')}</option>`).join('')}</select></label>
 </fieldset>
 <details><summary>${tr('Timing and effects','Duração e efeitos')}</summary>
 <p>${tr('Each repeat runs for the longest programmed track. Shorter parts loop. Dry tracks end with the MIDI. Only the master and tracks with effects include the selected tail.','Cada repetição dura o tempo da pista com notas mais longa. As menores se repetem. As pistas sem efeitos terminam junto com o MIDI. Só o master e as pistas com efeitos recebem a cauda selecionada.')}</p>
 <p>${tr('Dry keeps the patch, its own drive, mixer level and pan. It removes chorus, delay, reverb and parallel drive. Individual tracks bypass saved mute and solo. Shared FX can make the master sound different from the sum.','As pistas secas mantêm o timbre, o drive do filtro, o volume e o pan. Saem chorus, delay, reverb e drive paralelo. As pistas individuais ignoram mute e solo salvos. Efeitos compartilhados podem fazer o master soar diferente da soma.')}</p>
 <p>${tr('MIDI includes notes, velocity and gates. Optional analog CC lanes cover cutoff, resonance, amp attack and release, glide and modulation. The project contains this pattern and its scene only.','O MIDI inclui notas, velocity e duração. Os CCs opcionais da ANALOG cobrem cutoff, ressonância, ataque e release de volume, glide e modulação. O projeto leva somente este pattern e sua cena.')}</p></details>
 <div class="daw-info"><span></span><b></b></div>
 <progress max="100" value="0" hidden></progress>
 <div class="daw-bottom"><div role="status" aria-live="polite"></div><button type="button" class="daw-cancel">${tr('Cancel','Cancelar')}</button><button type="submit" class="primary">${tr('Generate ZIP','Gerar ZIP')}</button><a class="button" hidden>${tr('Download ZIP','Baixar ZIP')}</a></div>
 </form>`;
 const find=q=>d.querySelector(q),form=find('form'),el=form.elements,box=find('.daw-parts'),submit=find('[type=submit]'),bar=find('progress'),msg=find('[role=status]'),a=find('a'),cancel=find('.daw-cancel');
 find('.daw-song strong').textContent=r.tag||doc.name||'Pattern '+number(slot);
 for(const p of base.parts){
  const l=document.createElement('label');l.dataset.part=p.t;
  l.innerHTML=`<input type="checkbox" value="${p.t}" name="track" ${p.active?'checked':'disabled'}><span>${letters[p.t]}</span><div><b></b><small></small></div>`;
  l.querySelector('b').textContent=p.name;
  l.querySelector('small').textContent=p.active?(p.muted?'MUTE · ':'')+p.len+tr(' steps',' passos'):tr('Empty','Vazia');
  box.append(l);
 }
 const tracks=[...box.querySelectorAll('input')];
 let worker=null,url=null,running=false,task=0;
 function options(){
  const o={loops:+el.loops.value,tail:+el.tail.value,tracks:tracks.filter(t=>t.checked).map(t=>+t.value)};
  for(const k of ['master','midi','dry','wet','project','cc'])o[k]=el[k].checked;
  return o;
 }
 function clear(){if(url)URL.revokeObjectURL(url);url=null;a.hidden=true;a.removeAttribute('href');}
 function refresh(){
  if(running)return;
  clear();bar.hidden=true;msg.textContent='';submit.hidden=false;
  const o=options(),pl=plan(r,bpm,o.loops,o.tail),j=jobs(pl,o);
  const fx=j.passes.some(p=>p.fx),loop=j.hasMidi||j.passes.some(p=>!p.fx);
  const durations=[];
  if(loop)durations.push('Loop '+(pl.frames/rate).toFixed(2)+' s');
  if(fx&&(!loop||pl.tail))durations.push('FX '+(pl.total/rate).toFixed(2)+' s');
  el.cc.disabled=!o.midi;el.tail.disabled=!fx;
  tracks.forEach((t,i)=>t.disabled=!pl.parts[i].active||(!o.midi&&!o.dry&&!o.wet));
  const notes=j.hasMidi?'MIDI × '+(j.chosen.length+1):'';
  const audio=j.passes.length?'WAV × '+j.passes.length+' · 24-bit / 44.1 kHz':'';
  find('.daw-info span').textContent=[audio,notes].filter(Boolean).join('  ·  ');
  find('.daw-info b').textContent=durations.join(' · ')+'  ·  '+(j.size?('≈ '+(j.size/1e6).toFixed(1)+' MB'):'< 1 MB');
  const err=!pl.frames?tr('No active notes.','Pattern sem notas ativas.'):!j.hasMidi&&!j.passes.length?tr('Select a format and tracks.','Selecione formato e pistas.'):j.size>550e6?tr('Over 550 MB. Reduce repeats or tracks.','Acima de 550 MB. Reduza as repetições ou pistas.'):'';
  submit.disabled=!!err;msg.textContent=err;
 }
 function lock(v){
  running=v;for(const f of form.querySelectorAll('fieldset'))f.disabled=v;
  submit.disabled=v;cancel.textContent=v?tr('Cancel','Cancelar'):tr('Close','Fechar');
 }
 function shutdown(){task++;worker?.terminate();worker=null;clear();}
 d.onclose=()=>{shutdown();d.remove();};
 find('.daw-close').onclick=()=>d.close();
 cancel.onclick=()=>{if(!running)return d.close();shutdown();lock(false);refresh();msg.textContent=tr('Cancelled','Cancelado');};
 form.onchange=refresh;
 form.onsubmit=async ev=>{
  ev.preventDefault();if(running||submit.disabled)return;
  const opts=options(),id=++task;lock(true);bar.hidden=false;bar.value=0;
  msg.textContent=tr('Loading engine…','Iniciando motor…');
  const fail=error=>{worker?.terminate();worker=null;lock(false);bar.hidden=true;msg.textContent=tr('Export failed. ','Erro ao exportar. ')+error;};
  try{
   const wasm=await getWasm();if(task!==id)return;
   worker=new Worker(new URL('./worker.js?v=loop2',import.meta.url),{type:'module'});
   worker.onerror=e=>fail(e.message||tr('Reload and try again.','Recarregue e tente de novo.'));
   worker.onmessage=({data})=>{
    if(task!==id)return;
    if(data.error)return fail(data.error);
    if(!data.blob){bar.value=data.percent;msg.textContent=data.percent+'% · '+data.label;return;}
    worker.terminate();worker=null;lock(false);bar.hidden=true;
    url=URL.createObjectURL(data.blob);a.href=url;a.download=data.name;a.hidden=false;submit.hidden=true;
    msg.textContent=tr('Ready','Pronto')+' · '+(data.blob.size<1000000?Math.ceil(data.blob.size/1000)+' KB':(data.blob.size/1e6).toFixed(2)+' MB');
    if(data.stats.some(s=>s.peak>=1))msg.textContent+=tr(' · Peak at 0 dBFS',' · Pico em 0 dBFS');
    if(!data.notes.some(Boolean))msg.textContent+=tr(' · No notes triggered',' · Nenhuma nota disparada');
    a.click();
   };
   worker.postMessage({doc,slot,bpm,opts,wasm});
  }catch(e){if(task===id)fail(e.message);}
 };
 document.body.append(d);refresh();d.showModal();
}
