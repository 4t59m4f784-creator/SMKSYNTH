import {ui} from './language.js?v=1.5.0';
// SPDX-License-Identifier: GPL-3.0-only
// Diagnostics live only in the current dialog. Never log MIDI payloads.
export function communicationLog(id,operation){
 const panel=document.getElementById(id+'Log'),body=document.getElementById(id+'Stats');
 const stats=[],events=[operation];
 let start=performance.now();
 const render=()=>{
  const total=k=>stats.reduce((n,s)=>n+(s[k]||0),0);
  const t=Math.floor((performance.now()-start)/1000);
  const lines=[Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+' elapsed'];
  if(stats.length)lines.push(total('commands')+' requests · '+total('retries')+' retries · '+total('reopens')+' reconnects',
   total('txBytes')+' B sent · '+total('rxBytes')+' B received');
  body.textContent=[...lines,...stats.flatMap(s=>s.interruptions||[]),...events].join('\n');
  panel.hidden=false;
 };
 const note=msg=>{if(msg&&events.at(-1)!==msg)events.push(msg);render();};
 const track=client=>{stats.push(client.stats);note(client.model+' · '+client.firmware);};
 const phase=msg=>{
  const clean=msg.replace(/ · \d+%$/,'');
  if(events.at(-1)!==clean)note(clean);
  if(clean.startsWith('Reconnecting USB'))return ui('Reconnecting to keyboard…');
  if(clean.includes(' · Sector ')||clean.includes(' · Preset sector '))return clean.includes('Preset sector')?ui('Reading preset slots…'):ui('Reading keyboard…');
  return clean;
 };
 const error=e=>{
  note((e.code?'Code '+e.code+' · ':'')+e.message);
  return ui(e.message);
 };
 panel.open=false;panel.hidden=true;body.textContent='';
 return {track,note,phase,error,render};
}
