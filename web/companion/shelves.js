// SPDX-License-Identifier: GPL-3.0-only
import {ui,language} from './language.js?v=1.5.1';
const $=id=>document.getElementById(id);
const tr=(en,pt)=>language==='pt-BR'?pt:en;
const el=(tag,cls,txt)=>{const a=document.createElement(tag);a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
const icons={
 all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 included:'M12 2l2.8 6.5L22 9l-5.5 4.7L18 21l-6-3.8L6 21l1.5-7.3L2 9l7.2-.5z',
 project:'M2 6h8l2 2h10v12H2z M2 6V4h8l2 2',
 collection:'M3 5v15m5-17v17m5-15v15m4-15 4 15',
 preset:'M2 12h3l2-7 4 15 3-17 3 13 2-4h3',
 backup:'M12 2L3 6v5q0 7 9 11 9-4 9-11V6z M8 12l3 3 5-6',
 recovery:'M3 4v6h6 M3 10a9 9 0 1 1 1 7 M12 7v6l3 2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6'
};
function icon(k){
 const e=el('span','shelf-icon');
 e.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
 return e;
}
const kinds=['backup','recovery','project','collection','preset'];
const names=()=>({all:tr('All items','Todos os itens'),included:tr('Included','Incluídos'),project:ui('Projects'),collection:ui('Collections'),preset:ui('Saved presets'),backup:ui('Safety backups'),recovery:ui('Recovery')});
let selected='all',sort='recent',groups=[],counts={},pending=false,failed=false;
function controls(){
 const filters=$('shelfFilters'),titles=names();
 filters.replaceChildren();
 for(const key of ['all','included','project','collection','preset','backup','recovery']){
  if(key==='project'||key==='backup')filters.append(el('small','shelf-label',key==='project'?tr('MY FILES','MEUS ARQUIVOS'):tr('SAFETY','SEGURANÇA')));
  const btn=el('button','shelf-filter');btn.dataset.kind=key;
  btn.setAttribute('aria-pressed',String(selected===key));
  btn.append(icon(key),el('span','',titles[key]),el('b','',String(counts[key]??0)));
  btn.onclick=()=>{selected=key;paint();$('shelfFilters').querySelector('[data-kind="'+key+'"]')?.focus?.({preventScroll:true});};
  filters.append(btn);
 }
}
function paint(){
 const qty=$('includedCards').children.length;
 counts.included=qty;
 counts.all=qty+kinds.reduce((v,k)=>v+(counts[k]||0),0);
 const titles=names(),search=!!$('librarySearch').value.trim(),all=selected==='all';
 controls();
 $('included').hidden=!qty||!(all||selected==='included');
 $('shelfLocal').hidden=selected==='included'||(all&&counts.all===qty);
 for(const g of groups)g.hidden=!(all||selected===g.dataset.kind)||!counts[g.dataset.kind];
 for(const g of groups)if(g.children[0])g.children[0].hidden=!all;
 const n=counts[selected]||0,empty=$('shelfEmpty');
 empty.hidden=!!n||pending||failed&&selected!=='included';
 $('shelfTitle').textContent=titles[selected];
 $('shelfLocalTitle').textContent=ui('Saved in this browser');
 $('shelfSort').hidden=$('shelfLocal').hidden||!groups.some(g=>!g.hidden&&counts[g.dataset.kind]>1);
 $('shelfCount').textContent=pending?'…':n+' '+(n===1?tr('item','item'):tr('items','itens'));
 $('shelfAlert').hidden=!failed;
 $('shelfAlert').textContent=tr('Local files unavailable. Check browser storage permissions.','Arquivos locais indisponíveis. Confira as permissões de armazenamento do navegador.');
 if(!empty.hidden){
  const tips={
   project:tr('Save a project from Patterns.','Salve um projeto na aba Patterns.'),
   collection:tr('Select presets and create a collection in Presets.','Selecione timbres e crie uma coleção na aba Presets.'),
   preset:tr('Save a sound from Presets or the simulator.','Salve um timbre na aba Presets ou no simulador.'),
   backup:tr('Create a safety backup from Patterns with the keyboard connected.','Com o teclado conectado, crie um backup de segurança na aba Patterns.'),
   recovery:tr('Replaced user presets appear here with their original slot.','Os timbres de usuário substituídos aparecem aqui com a posição original.')
  };
  empty.replaceChildren(icon(search?'search':selected),el('strong','',search?ui('No matches.'):ui('Nothing saved yet.')),el('p','',search?tr('Try a different name, tag or note.','Tente outro nome, tag ou nota.'):tips[selected]));
  if(search){const clear=el('button','',tr('Clear search','Limpar busca'));clear.onclick=()=>{$('librarySearch').value='';$('librarySearch').oninput();};empty.append(clear);}
 }
}
export function prepareShelves(){
 pending=true;failed=false;
 $('shelfSearch').replaceChildren(icon('search'));
 $('shelfSort').replaceChildren(new Option(tr('Most recent','Mais recentes'),'recent'),new Option(tr('Name A–Z','Nome A–Z'),'name'));
 $('shelfSort').value=sort;$('shelfSort').setAttribute('aria-label',tr('Sort within categories','Ordenar por categoria'));
 $('shelfSort').onchange=()=>{sort=$('shelfSort').value;$('librarySearch').oninput();};
 $('shelfStorage').textContent=tr('Local storage','Armazenamento local');
 $('shelfTip').textContent=tr('Export your files before clearing browser data.','Exporte seus arquivos antes de limpar os dados do navegador.');
 $('shelfStatus').textContent=tr('Opening an item creates a working copy and leaves the keyboard untouched.','Abrir cria uma cópia de trabalho e mantém o teclado intacto.');
 $('shelfCreator').textContent=tr('Included with SMKSYNTH','Incluídos no SMKSYNTH');
}
export function finishShelves(err=false){
 pending=false;failed=err;groups=Array.from($('libraryList').children);
 counts={};for(const g of groups)counts[g.dataset.kind]=Number(g.dataset.count);
 paint();
}
export function includedReady(){paint();}
export function ordered(items){
 return items.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,language,{numeric:true}):new Date(b.updatedAt||0)-new Date(a.updatedAt||0));
}
export function shelfGroup(group,kind,n){
 group.dataset.kind=kind;group.dataset.count=n;
 if(kind==='backup')group.append(el('p','shelf-warning',tr('Open previews a copy. Restore replaces the entire saved bank, including global settings.','Abrir carrega uma cópia. Restaurar substitui o banco inteiro do teclado, inclusive os ajustes globais.')));
}
export function shelfRow(row,actions,r){
 const kind=r.file.kind;
 row.dataset.kind=kind;
 const info=el('div','shelf-info');
 info.append(icon(kind));
 if(kind!=='backup'&&kind!=='recovery'&&r.updatedAt)info.append(el('time','',new Date(r.updatedAt).toLocaleDateString(language,{year:'numeric',month:'short',day:'numeric'})));
 row.append(info);
 const extra=el('button','shelf-more','•••');
 extra.setAttribute('aria-label',tr('More actions for ','Mais ações para ')+r.name);
 extra.title=tr('More actions','Mais ações');
 const buttons=Array.from(actions.children);
 const secondary=buttons.filter(b=>b!==buttons[0]&&b.textContent!==ui('Export')&&b.className!=='restore-risk');
 const expand=on=>{
  extra.setAttribute('aria-expanded',String(on));
  for(const b of secondary)b.hidden=!on;
  row.classList.toggle('shelf-expanded',on);
 };
 expand(false);
 extra.onclick=()=>expand(secondary[0].hidden);
 actions.onkeydown=e=>{if(e.key==='Escape'){expand(false);extra.focus();}};
 buttons.at(-1).classList.add('shelf-delete');
 actions.append(extra);row.append(actions);
}
export function amberDescription(full){
 return full
  ?tr('All 57 presets and five Endless patterns. Use the saved tempo for each pattern. On the SMK, hold C4 to play in the original key.',
      'Os 57 timbres e cinco patterns Endless. Use o BPM salvo em cada pattern. No SMK, segure C4 para tocar no tom original.')
  :tr('Inspired by the Amber 37 factory bank. Each preset includes the original name and slot in its notes.',
      'Inspirada no banco de fábrica do Amber 37. As notas de cada timbre trazem o nome e a posição originais.');
}
export function sleeve(full,amber=false){
 const a=el('div','shelf-cover');a.setAttribute('aria-hidden','true');
 let art='';
 if(full){
  const tones=amber?['#ffc96b','#ff9c44','#ffd887','#ffac48']:['#ff9da6','#aebcff','#94caff','#79dbcb'];
  for(let i=0;i<16;i++){
   const x=11+(i%8)*20,y=67+Math.floor(i/8)*24,c=tones[i%4];
   art+=`<rect x="${x}" y="${y}" width="17" height="21" rx="3" fill="${c}" opacity="${amber?(i<5?1:.16):[.95,.35,.7,.4,.3,.65,.45,.95,.75,.4,.93,.64,.3,.95,.52,.33][i]}"/>`;
  }
 }else for(let i=0;i<19;i++){
  let path='';
  for(let x=0;x<180;x+=2){
   const h=Math.sin(Math.PI*x/180);
   path+=(x?'L':'M')+x+','+(35+i*5.5+Math.sin(x/18+i*.16)*h*29+Math.cos(x/8-i*.07)*h*12).toFixed(2);
  }
  art+=`<path d="${path}" fill="none" stroke="${amber?(i<10?'#ffda89':'#ff8c3c'):i<10?'#9dd7ff':'#ceaaff'}" stroke-width="1.8" opacity="${.45+i*.026}"/>`;
 }
 a.innerHTML=`<svg viewBox="0 0 174 174" width="100%" height="100%">${art}</svg>`;
 return a;
}

export function shelfState(){return {selected,sort};}
export function restoreShelf(state){
 selected=['all','included',...kinds].includes(state?.selected)?state.selected:'all';
 sort=state?.sort==='name'?'name':'recent';
}
