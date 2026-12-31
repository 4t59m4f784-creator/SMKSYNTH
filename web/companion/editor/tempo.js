// SPDX-License-Identifier: GPL-3.0-only
// The firmware's tempo source toggle preserves the live BPM when switching
// to MASTER. In the Companion, keep the session's independent master BPM.
// All changes go through the same native panel K1/K5 handlers.
export class EditorTempo {
 constructor(engine,store){
  this.engine=engine;const a=new Uint8Array(store),v=new DataView(store);
  this.master=a[0]&&a[6]>=40&&a[6]<=240?a[6]:120;
  let profile=null;
  for(let i=19;i<21;i++){const o=i*16384;if(a.length<o+1004||v.getUint32(o,true)!==1000)continue;const gen=v.getUint32(o+8,true);if(!profile||(gen-profile.gen|0)>0)profile={gen,flags:a[o+15]};}
  this.pattern=!!(profile?.flags&2);
  this.pending=null;
 }
 input(m){
  const x=this.engine.ex;
  if(m.t==='enc'&&m.steps&&m.e===0&&x.sim_page()===34){
   const next=m.steps>0;
   if(next!==this.pattern){this.pattern=next;if(!next)this.pending='restore';else this.pending=null;}
  }else if(m.t==='enc'&&m.steps&&m.e===4&&!this.pattern&&!this.pending)this.pending='remember';
  this.engine.input(m);
 }
 poll(){
  if(!this.pending)return;
  const x=this.engine.ex;
  if(this.pending==='restore'){
   const delta=this.master-x.sim_tempo();if(delta)this.engine.input({t:'enc',e:4,steps:delta});
   this.pending=null;
  }else{this.master=x.sim_tempo();this.pending=null;}
 }
}
