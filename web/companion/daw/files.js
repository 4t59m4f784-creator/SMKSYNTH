// SPDX-License-Identifier: GPL-3.0-only
import {rate,ppq} from './plan.js?v=loop2';
const text=s=>new TextEncoder().encode(s);
const be=(n,w)=>Array.from({length:w},(_,i)=>n>>>(8*(w-1-i))&255);
const vlq=n=>{const a=[n&127];while(n>>>=7)a.unshift(128|(n&127));return a;};
function track(name,events,end,tempoUs){
 const title=text(name),data=[0,255,3,...vlq(title.length),...title];
 if(tempoUs)data.push(0,255,81,3,...be(tempoUs,3),0,255,88,4,4,2,24,8);
 let last=0;
 for(const [tick,...msg] of events){
  if(tick<last||tick>end)throw Error('Invalid MIDI position');
  data.push(...vlq(tick-last),...msg);last=tick;
 }
 data.push(...vlq(end-last),255,47,0);
 return [...text('MTrk'),...be(data.length,4),...data];
}
export function midiFile(plan,parts,events,multi){
 const end=plan.ticks,tracks=[];
 if(multi)tracks.push(track(plan.stem,[],end,plan.tempoUs));
 for(const p of parts)tracks.push(track(p.file,events[p.t],end,multi?0:plan.tempoUs));
 return Uint8Array.from([...text('MThd'),0,0,0,6,0,+multi,0,tracks.length,...be(ppq,2),...tracks.flat()]);
}
// 24-bit interleaved little-endian stereo. No independent normalization.
export function wav(frames){
 const a=new Uint8Array(44+frames*6),v=new DataView(a.buffer);
 a.set(text('RIFF'));v.setUint32(4,a.length-8,true);a.set(text('WAVEfmt '),8);
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
 v.setUint32(24,rate,true);v.setUint32(28,6*rate,true);v.setUint16(32,6,true);v.setUint16(34,24,true);
 a.set(text('data'),36);v.setUint32(40,frames*6,true);
 return a;
}
const table=Uint32Array.from({length:256},(_,c)=>{for(let j=0;j<8;j++)c=c&1?(c>>>1)^0xedb88320:c>>>1;return c;});
function crc(data){let c=-1;for(let i=0;i<data.length;i++)c=(c>>>8)^table[(c^data[i])&255];return ~c>>>0;}
// Store entries as immutable Blob segments so a large mix needs no second ZIP-sized JS buffer.
export class Archive{
 chunks=[];directory=[];size=0;
 add(path,data){
  if(typeof data==='string')data=text(data);
  const name=text(path),n=data.length,header=new Uint8Array(30),h=new DataView(header.buffer);
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,2048,true);
  h.setUint16(12,33,true);h.setUint32(14,crc(data),true);
  h.setUint32(18,n,true);h.setUint32(22,n,true);h.setUint16(26,name.length,true);
  const entry=new Uint8Array(46+name.length),v=new DataView(entry.buffer);
  v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);entry.set(header.subarray(4),6);
  v.setUint32(42,this.size,true);entry.set(name,46);this.directory.push(entry);
  this.chunks.push(new Blob([header,name,data]));this.size+=30+name.length+n;
 }
 finish(){
  const end=new Uint8Array(22),v=new DataView(end.buffer),n=this.directory.length;
  v.setUint32(0,0x06054b50,true);v.setUint16(8,n,true);v.setUint16(10,n,true);
  v.setUint32(12,this.directory.reduce((a,b)=>a+b.length,0),true);v.setUint32(16,this.size,true);
  return new Blob([...this.chunks,...this.directory,end],{type:'application/zip'});
 }
}
