// SPDX-License-Identifier: GPL-3.0-only
import {translations} from './translations.js?v=1.5.1';
const key='smksynth.companion.language';
export function chooseLanguage(query,saved,browser){
 for(const value of [query,saved,browser]){
  if(/^pt(?:-BR)?$/i.test(value))return 'pt-BR';
  if(/^en(?:-\w+)?$/i.test(value))return 'en';
 }
 return 'en';
}
let saved;
try{saved=localStorage.getItem(key);}catch{}
export let language=chooseLanguage(new URLSearchParams(globalThis.location?.search).get('lang'),saved,globalThis.navigator?.language);
export function ui(value){
 if(typeof value!=='string')return value;
 const k=value.trim(),table=translations[language==='pt-BR'?'pt':'en'];
 return Object.hasOwn(table,k)?value.replace(k,()=>table[k]):value;
}
// Capture only the original markup, before any user files or instrument data are rendered.
export function bindLanguage(refresh){
 if(!globalThis.document?.createTreeWalker)return;
 const picker=document.getElementById('language'),bindings=[];
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  if(!n.data.trim()||n.parentElement.closest('script,style,#language'))continue;
  const source=n.data;
  bindings.push(()=>{n.data=ui(source);});
 }
 for(const e of document.querySelectorAll('[aria-label],[placeholder],[title]')){
  for(const attr of ['aria-label','placeholder','title']){
   const source=e.getAttribute(attr);
   if(source)bindings.push(()=>e.setAttribute(attr,ui(source)));
  }
 }
 const title=document.title;
 function apply(){
  document.documentElement.lang=language;
  if(picker)picker.value=language;
  document.title=ui(title);
  for(const bind of bindings)bind();
 }
 apply();
 if(picker)picker.onchange=()=>{
  language=chooseLanguage(picker.value);
  try{localStorage.setItem(key,language);}catch{}
  const url=new URL(location.href);url.searchParams.set('lang',language);
  history.replaceState(history.state,'',url);
  apply();refresh();
 };
 else window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.t!=='companion-language')return;
  language=chooseLanguage(e.data.lang);apply();refresh();
 });
}
