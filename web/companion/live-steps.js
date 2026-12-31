// SPDX-License-Identifier: GPL-3.0-only
// Private to the current browser simulator. The active SEQ4 is separate from
// sim_blob() storage. This build has step getters but no public step setter.
// Require this exact build, matching source steps and an unchanged slot.
export const previewBuild='ba982584130587ed6b4afe9ce0930da0a3256085338747ca1776dda746005471';
const ACTIVE=1140392, FIRST=36, END=9252, DRUM=13416, MASK=13424, LIMIT=14448;
const valid=p=>p instanceof Uint8Array&&[13416,14448,14460,14476].includes(p.length)
 &&p[0]===83&&p[1]===69&&p[2]===81&&p[3]===52;
function equal(a,b,start,end){
 for(let i=start;i<end;i++)if(a[i]!==b[i])return false;
 return true;
}
export function liveSteps(x,config){
 if(config?.build!==previewBuild||!valid(config.data)||config.slot!==x.sim_pattern())return null;
 const slot=config.slot;
 let prev=config.data;
 const drum=prev.length>=LIMIT;
 const matches=live=>x.sim_pattern()===slot&&valid(live)&&equal(live,prev,FIRST,DRUM)
   &&(!drum||equal(live,prev,DRUM,LIMIT));
 if(x.memory.buffer.byteLength<ACTIVE+LIMIT||!matches(new Uint8Array(x.memory.buffer,ACTIVE,LIMIT)))return null;
 for(let t=0;t<4;t++){
  const off=FIRST+t*256*9;
  if(x.sim_step_note(t,0,0)!==prev[off]||x.sim_step_gate(t,0)!==prev[off+5])return null;
 }
 let page=null,phase=0,raw=prev,prepared=false;
 const scratch=prev.slice();
 function tile(live,shift){
  const {track:t,start,n,len}=page;
  for(let i=0;i<len;i++){
   const j=start+(i+shift)%n;
   const dst=FIRST+9*(256*t+i),src=FIRST+9*(256*t+j);
   for(let k=0;k<9;k++)scratch[dst+k]=raw[src+k];
   if(drum&&raw[13420+t]===1)scratch[MASK+256*t+i]=raw[MASK+256*t+j];
   if(raw[END]===65)for(let l=0;l<4;l++){
    const a=9260+(t*4+l)*260;
    scratch[a+i]=raw[a+j];
   }
  }
  apply(live,scratch);
 }
 function apply(live,data){
  live.set(data.subarray(FIRST,DRUM),FIRST);
  if(drum)live.set(data.subarray(MASK,LIMIT),MASK);
  prev=data;
 }
 function update(next,loop){
  const live=new Uint8Array(x.memory.buffer,ACTIVE,LIMIT);
  if(!valid(next)||!matches(live)||prev.length!==next.length||
     !equal(next,raw,0,FIRST)||!equal(next,raw,END,MASK)||
     !equal(next,raw,LIMIT,next.length))return false;
  // Keep track lengths and transport untouched. Repeat the chosen steps
  // over their track in the preview only, in phase with the other parts.
  if(loop){
   const {track:t,start,n}=loop;
   if(!Number.isInteger(t)||t<0||t>3||!Number.isInteger(start)||start<0||
      !Number.isInteger(n)||n<1||n>32)return false;
   const len=next[4+t*8]+256*next[5+t*8];
   if(start+n>len)return false;
   if(!page||page.track!==t||page.start!==start||page.n!==n){phase=0;prepared=false;}
   page={track:t,start,n,len};
   raw=next;scratch.set(raw);
   tile(live,prepared?(phase+len)%n:phase);
  }else{
   page=null;phase=0;prepared=false;raw=next;
   apply(live,next);
  }
  return true;
 }
 // For uneven pages, prepare the next cycle after the last step has fired.
 // The worklet runs this after audio rendering, independent of UI throttling.
 update.tick=()=>{
  if(!page||page.len%page.n===0)return;
  const pos=x.sim_seq_pos(page.track);
  if(pos===page.len-1&&!prepared){
   const live=new Uint8Array(x.memory.buffer,ACTIVE,LIMIT);
   if(!matches(live))return;
   tile(live,(phase+page.len)%page.n);prepared=true;
  }else if(prepared&&pos===0){phase=(phase+page.len)%page.n;prepared=false;}
 };
 update.positions=positions=>{
  if(page)positions[page.track]=page.start+(positions[page.track]+phase)%page.n;
  return positions;
 };
 return update;
}
