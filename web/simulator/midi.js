// SPDX-License-Identifier: GPL-3.0-only
// Input only: no MIDI outputs, SysEx, program changes or external transport.

// The SMK-37 Pro's own controls, as the stock firmware's default controller setup sends them
// (read from a unit on firmware 016). Only used when the selected input is an SMK-37.
//   K1-K8:  CC 48-55, channel 6, absolute 0-127
//   F1-F4:  CC 64-67, channel 1, absolute 0-127
//           (CC64 is also what a sustain pedal on the SMK sends, so it moves F1 and is still sustain)
//   pads:   notes 36-51, channel 10, with velocity; top row 1-8 = 40-43, 48-51; bottom row 9-16 = 36-39, 44-47
export const SMK37={
  knobCh:5,knobCC:48,faderCh:0,faderCC:64,padCh:9,
  padNotes:[40,41,42,43,48,49,50,51,36,37,38,39,44,45,46,47],
  match:port=>/SMK-?37/i.test(`${port?.name||''} ${port?.manufacturer||''}`),
};

export class MidiInputController {
  constructor({navigator,secureContext,send,isRunning,isListening=()=>true,onPorts=()=>{},onStatus=()=>{},onNote=()=>{},onWheel=()=>{},onKnob=()=>{},onFader=()=>{},onPad=()=>{}}){
    Object.assign(this,{navigator,secureContext,send,isRunning,isListening,onPorts,onStatus,onNote,onWheel,onKnob,onFader,onPad});
    this.access=null;this.input=null;this.selectedId='';this.generation=0;this.notes=new Map();this.request=null;
    this.smk=false;this.knobs=new Map();this.pads=new Set();
  }
  async connect(){
    if(!this.secureContext||!this.navigator.requestMIDIAccess){this.onStatus('unsupported');return;}
    if(this.request)return this.request;
    this.onStatus('permission');
    const task=(async()=>{try{
      if(!this.access){this.access=await this.navigator.requestMIDIAccess({sysex:false});this.access.onstatechange=()=>this.refresh();}
      this.refresh();
      const ports=this.ports();
      if(!this.selectedId&&ports.length===1)await this.select(ports[0].id);
      else if(!this.selectedId)this.onStatus(ports.length?'choose':'empty');
    }catch(e){this.onStatus(e.name==='NotAllowedError'||e.name==='SecurityError'?'denied':'error');}
    })();
    this.request=task;
    try{return await task;}finally{this.request=null;}
  }
  ports(){return this.access?[...this.access.inputs.values()].filter(p=>p.state==='connected'):[];}
  refresh(){
    const ports=this.ports();
    if(this.selectedId&&!ports.some(p=>p.id===this.selectedId)){
      void this.select('','disconnected');
    }
    this.onPorts(ports.map(p=>({id:p.id,name:p.name||p.manufacturer||'MIDI'})),this.selectedId);
  }
  async select(id,offStatus='off'){
    const serial=++this.generation,old=this.input;
    this.input=null;this.selectedId=id;this.smk=false;
    if(old){old.onmidimessage=null;this.release();}
    this.onPorts(this.ports().map(p=>({id:p.id,name:p.name||p.manufacturer||'MIDI'})),id);
    try{
      if(old)await old.close();
      if(serial!==this.generation)return;
      if(!id){this.onStatus(offStatus);return;}
      const input=this.access?.inputs.get(id);
      if(!input||input.state!=='connected')throw Error('disconnected');
      this.onStatus('opening');await input.open();
      if(serial!==this.generation){if(this.selectedId!==id)await input.close();return;}
      if(input.state!=='connected')throw Error('disconnected');
      this.input=input;this.smk=SMK37.match(input);
      input.onmidimessage=event=>{if(this.input===input)this.message(event.data);};
      this.onStatus('connected',input.name||input.manufacturer||'MIDI');
    }catch{if(serial===this.generation){this.input=null;this.selectedId='';this.refresh();this.onStatus('error');}}
  }
  message(data){
    if(!this.isRunning()||!this.isListening()||!data||data.length!==3)return;
    const [st,d1,d2]=data,kind=st&0xf0,ch=st&15;
    if(st<0x80||st>=0xf0||d1>127||d2>127)return;
    if(this.smk&&this.smkControl(kind,ch,d1,d2))return;
    if(kind===0x90||kind===0x80){
      const id=ch*128+d1;
      if(kind===0x90&&d2)this.notes.set(id,d1);else this.notes.delete(id);
      this.onNote(d1,[...this.notes.values()].includes(d1));
      this.send({t:'midi',st:kind===0x90&&d2?st:0x80|ch,d1,d2:kind===0x90&&d2?d2:0});
    }else if(kind===0xe0){this.send({t:'midi',st,d1,d2});this.onWheel('pitch',d1|(d2<<7));}
    else if(kind===0xb0&&d1===1){
      // The firmware reads modulation from the SMK wheel ADC, rather than CC1.
      const raw=620-Math.round(d2*320/127);this.send({t:'wheel',w:1,v:raw});this.onWheel('mod',raw);
    }else if(kind===0xb0&&[64,120,123].includes(d1)){
      this.send({t:'midi',st,d1,d2});
      if(d1!==64)for(const [id,note]of this.notes)if((id>>7)===ch){this.notes.delete(id);this.onNote(note,[...this.notes.values()].includes(note));}
    }
  }
  // The SMK-37's knobs, faders and pads drive the simulator's own controls. 1: consumed.
  smkControl(kind,ch,d1,d2){
    if(kind===0xb0&&ch===SMK37.knobCh&&d1>=SMK37.knobCC&&d1<SMK37.knobCC+8){
      const e=d1-SMK37.knobCC;
      if(e===7){this.send({t:'master',v:Math.round(d2*1023/127)});return 1;}   // MASTER: absolute volume
      const prev=this.knobs.get(e);this.knobs.set(e,d2);
      if(prev===undefined)return 1;                     // the first value only sets the reference
      let steps=d2-prev;
      if(!steps&&(d2===0||d2===127))steps=d2?1:-1;      // at the ends of its range the knob keeps turning the encoder
      if(steps){this.send({t:'enc',e,steps});this.onKnob(e,steps);}
      return 1;
    }
    if(kind===0xb0&&ch===SMK37.faderCh&&d1>=SMK37.faderCC&&d1<SMK37.faderCC+4){
      const f=d1-SMK37.faderCC;this.send({t:'fader',f,v:d2});this.onFader(f,d2);
      // F1 shares CC64 with a sustain pedal plugged into the SMK, so CC64 also stays sustain.
      if(d1===64)this.send({t:'midi',st:0xb0|ch,d1,d2});
      return 1;
    }
    if((kind===0x90||kind===0x80)&&ch===SMK37.padCh){
      const p=SMK37.padNotes.indexOf(d1);if(p<0)return 0;
      const v=kind===0x90?d2:0;
      if(v)this.pads.add(p);else this.pads.delete(p);
      this.send({t:'pad',p,v});this.onPad(p,v>0);return 1;
    }
    return 0;
  }
  release(){
    for(const p of this.pads){if(this.isRunning())this.send({t:'pad',p,v:0});this.onPad(p,false);}this.pads.clear();this.knobs.clear();
    for(const note of new Set(this.notes.values()))this.onNote(note,false);this.notes.clear();
    if(!this.isRunning())return;
    for(let ch=0;ch<16;ch++){
      this.send({t:'midi',st:0xb0|ch,d1:64,d2:0});
      this.send({t:'midi',st:0xe0|ch,d1:0,d2:64});
    }
    this.send({t:'wheel',w:1,v:620});this.send({t:'panic'});this.onWheel('pitch',8192);this.onWheel('mod',620);
  }
}
