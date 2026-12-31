// SPDX-License-Identifier: GPL-3.0-only
import {bytes,patternInfo} from '../codec.js?v=1.0-c6';
import {header,step,hits} from '../sequence.js?v=a2';
export const rate=44100,ppq=960,divisions=[1,2,3,4,6,8,12],letters='ABCD';
export const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9 _-]+/g,' ').trim().replace(/\s+/g,' ').slice(0,48);
export const number=n=>String(n+1).padStart(2,'0');
export function plan(record,bpm,loops,tail){
 const info=patternInfo(record);
 if(!info?.sceneValid||info.parts.some(p=>p.engine==='VOICE (legacy)')||!Number.isInteger(bpm)||bpm<40||bpm>240||![1,2,4,8,16].includes(loops)||![0,1,2,4,8].includes(tail))throw Error('Invalid export settings');
 const p=bytes(record.data),off=info.mixSolo?~info.mixSolo:info.mixMute;
 let drumIndex=0;
 const parts=info.parts.map(({name,engine},t)=>{
  const h=header(t),len=info.lengths[t],div=divisions[p[h+2]],swing=Math.max(50,Math.min(75,p[h+3]))/50-1;
  const drum=engine==='DRUM-X',ch=drum?9+drumIndex++:t;
  let active=false;
  for(let j=0;j<len;j++){
   const o=step(t,j);
   if(!(p[o+6]&128)&&p[o+7]&&(drum?hits(p,t,j):p[o])){active=true;break;}
  }
  return {t,name,engine,drum,ch,len,div,swing,active,muted:!!(off>>t&1)||!info.mixLevels[t],
          file:letters[t]+' - '+(clean(name)||engine),beats:(len+(len%2?swing:0))/div};
 });
 const beats=Math.max(0,...parts.filter(x=>x.active).map(x=>x.beats))*loops;
 // Match the encoded MIDI End of Track and integer microseconds per quarter.
 const ticks=Math.round(beats*ppq),tempoUs=Math.round(60000000/bpm);
 const frames=Math.round(ticks*tempoUs/(ppq*1e6)*rate),total=frames+rate*tail;
 return {parts,beats,ticks,tempoUs,frames,total,tail,bpm,loops,stem:'P'+number(record.slot)+(clean(record.tag)?' - '+clean(record.tag):'')+' - '+bpm+' BPM'};
}
export function jobs(plan,opts){
 const chosen=plan.parts.filter(p=>p.active&&opts.tracks.includes(p.t));
 const passes=opts.master?[{t:-1,fx:true,file:'Master FX'}]:[];
 for(const fx of [false,true])if(fx?opts.wet:opts.dry)for(const p of chosen)passes.push({t:p.t,fx,file:(fx?'FX/':'Dry/')+p.file});
 for(const pass of passes)pass.frames=pass.fx?plan.total:plan.frames;
 return {chosen,passes,size:passes.reduce((bytes,p)=>bytes+p.frames*6+44,0),hasMidi:!!(opts.midi&&chosen.length)};
}
