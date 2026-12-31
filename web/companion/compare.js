import {ui} from './language.js?v=1.5.1';
// SPDX-License-Identifier: GPL-3.0-only
import {instrumentCatalog} from './codec.js';
import {phraseFor} from './preview.js';
export function comparison(source,bank,factory,style='category'){
 const slots=instrumentCatalog(bank,factory);
 const firstFree=slots.findIndex(p=>p.kind==='init');
 return {source:{...source},slots,firstFree,phrase:phraseFor(source,style)};
}
export function destination(source,p){
 if(!p)return ui('Choose a destination to hear B.');
 if(p.data===source.data)return ui('Identical sound. No replacement needed.');
 if(p.kind==='user')return ui('Occupied · Saving here replaces the sound in B.');
 if(p.kind==='factory')return ui('Factory · Saving here would override the factory sound. Choose a free slot to keep it available.');
 return ui('Free · INIT with no saved user sound in this bank.');
}
