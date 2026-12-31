// SPDX-License-Identifier: GPL-3.0-only
let saved;try{saved=globalThis.localStorage?.getItem('smksynth-language')}catch{}
const requested=(new URLSearchParams(globalThis.location?.search||'').get('lang')||saved);
export const lang=requested==='es'&&globalThis.smksynthSpanish?'es':requested==='en'?'en':'pt';
export const t=(pt,en)=>lang==='es'?(globalThis.smksynthSpanish[pt]??pt):lang==='en'?en:pt;
export function applyLanguage(){document.documentElement.lang=lang==='pt'?'pt-BR':lang;for(const el of document.querySelectorAll('[data-pt]'))el.textContent=el.dataset[lang]??t(el.dataset.pt,el.dataset.en);}
