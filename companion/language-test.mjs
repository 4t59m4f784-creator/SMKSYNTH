import assert from 'node:assert/strict';
import {chooseLanguage,ui,bindLanguage} from './dist/companion/language.js?v=1.0';
import {isC3} from './dist/companion/preset-write.js';
import {supportedIdentity} from './dist/backup/compatibility.js';
assert.equal(chooseLanguage('pt','en','en-US'),'pt-BR');
assert.equal(chooseLanguage('en','pt-BR','pt-BR'),'en');
assert.equal(chooseLanguage(null,'pt-BR','en-US'),'pt-BR');
assert.equal(chooseLanguage('bad',null,'pt-BR'),'pt-BR');
const selector={},text={data:'Save pattern bank to SMK',parentElement:{closest:()=>null}};
globalThis.NodeFilter={SHOW_TEXT:4};
globalThis.document={getElementById:()=>selector,body:{},documentElement:{},title:'SMKSYNTH',createTreeWalker:()=>{let seen=false;return {nextNode(){if(!seen){seen=true;return text;}}}},querySelectorAll:()=>[]};
globalThis.location={href:'https://example.org/companion/?other=keep#library'};
let saved;
globalThis.localStorage={setItem:(_,v)=>saved=v};
globalThis.history={replaceState:(_,t,url)=>{assert.equal(url.hash,'#library');assert.equal(url.searchParams.get('other'),'keep');assert.equal(url.searchParams.get('lang'),selector.value);}};
bindLanguage(()=>{});
selector.value='pt-BR';selector.onchange();
assert.equal(text.data,'Salvar banco de patterns no SMK');
assert.equal(saved,'pt-BR');assert.equal(ui('Send to Synth'),'Enviar ao Synth');
assert.equal(ui('PATTERNS'),'PATTERNS');assert.equal(ui('RESTAURAR'),'RESTAURAR');
assert.equal(ui('  Bass '),'  Baixo ');
selector.value='en';selector.onchange();assert.equal(text.data,'Save pattern bank to SMK');
assert.equal(ui('Iniciar simulador'),'Start simulator');
for(const id of ['19793','19794','19795']){
 const d={text:'SMK-37 Pro_'+id,model:'SMK-37 Pro'};
 assert.equal(isC3(d),id!=='19795');assert.equal(supportedIdentity(d),id!=='19795');
 assert(!isC3({...d,model:'SMK-37 Elite'}));
}
console.log('PASS language, dynamic labels, USB identity and confirmation safeguards');
