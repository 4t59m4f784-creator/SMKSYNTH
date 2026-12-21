// SPDX-License-Identifier: GPL-3.0-only
export class Capture {
 constructor(engine,send){this.engine=engine;this.send=send;this.task=null;}
 begin(){
  if(this.task)return;
  const x=this.engine.ex;
  if(x.sim_transport()||x.sim_preset_save_state()===1||x.sim_preset_save_state()===6||x.sim_pattern_pending()||x.sim_manual_pending()){this.send({t:'capture-error',message:'Pare PLAY/REC e finalize o salvamento pendente antes de capturar.'});return;}
  // BT short saves current part to current program, in virtual memory only.
  this.task={start:x.sim_ms(),released:false,seenPending:false,slot:x.sim_program(x.sim_track())};
  this.engine.input({t:'btn',b:11,down:true});
 }
 poll(){
  const t=this.task;if(!t)return;const x=this.engine.ex,elapsed=x.sim_ms()-t.start;
  if(!t.released&&elapsed>=100){this.engine.input({t:'btn',b:11,down:false});t.released=true;}
  if(!t.released)return;
  const v=x.sim_preset_save_state();
  if(v===2)t.seenPending=true;
  if(t.seenPending&&v===3){this.task=null;const data=this.engine.store(true);this.send({t:'capture-done',slot:t.slot,data});}
  else if(v===4||elapsed>12000){this.task=null;this.send({t:'capture-error',message:'Captura não concluída. Solte todas as notas, pare o transporte e tente novamente.'});}
 }
}
