// SPDX-License-Identifier: GPL-3.0-only
// SEQ4 edits always start from a byte copy. Unknown fields remain opaque.
import {bytes,b64} from './codec.js?v=1.5.0';
export const drumNames=['Kick','Snare','Clap','Closed hat','Open hat','Tom','Rim','Bell'];
const keys=[36,38,39,42,46,45,37,56];
export const header=t=>4+8*t, step=(t,j)=>36+9*(256*t+j), mask=(t,j)=>13424+256*t+j;
export const auto=(t,l)=>9256+(4*t+l)*260;
export const length=(p,t)=>p[header(t)]+256*p[header(t)+1];
export function resize(p,t,n){
 if(!Number.isInteger(n)||n<0||n>256)throw Error('0–256');
 p[header(t)]=n&255;p[header(t)+1]=n>>8;
}
export function notes(p,t,j){
 const x=step(t,j),a=[];
 for(let i=0;i<4&&p[x+i];i++)a.push(p[x+i]);
 return a;
}
export function hits(p,t,j){
 if(p[13420+t]===1)return p[mask(t,j)];
 return notes(p,t,j).reduce((a,n)=>{
  const k=n>=60&&n<68?n-60:keys.indexOf(n);
  return k<0?a:a|(1<<k);
 },0);
}
function drums(p,t){
 if(p[13420+t]===1)return p;
 if(p.length===13416){
  const a=new Uint8Array(14448);a.set(p);a.set([68,82,83,49],13416);p=a;
 }
 for(let j=0;j<256;j++)p[mask(t,j)]=hits(p,t,j);
 p[13420+t]=1;
 return p;
}
export function setNote(p,t,j,drum,n,on){
 if(j<0||j>=length(p,t)||!Number.isInteger(n)||n<(drum?0:1)||n>(drum?7:127))throw Error('Range');
 const x=step(t,j),a=notes(p,t,j),empty=drum?!hits(p,t,j):!a.length;
 if(drum){
  p=drums(p,t);const i=mask(t,j);
  if(on)p[i]|=1<<n;else p[i]&=~(1<<n);
 }else{
  if(a.includes(n)===on)return p;
  if(on&&a.length===4)throw Error('poly');
  if(on)a.push(n);else a.splice(a.indexOf(n),1);
  p.fill(0,x,x+4);p.set(a,x);
 }
 if(on&&empty&&!p[x+4]&&!p[x+5]&&!p[x+7])p.set([100,96,0,100,0],x+4);
 return p;
}
export function readPage(p,t,j,n,drum){
 return {drum,steps:Array.from({length:n},(_,i)=>{
  const x=step(t,j+i);
  return {data:p.slice(x,x+9),bits:hits(p,t,j+i)};
 })};
}
export function paste(p,t,j,clip){
 if(j+clip.steps.length>length(p,t))throw Error('length');
 if(clip.drum)p=drums(p,t);
 clip.steps.forEach(({data,bits},i)=>{
  const x=step(t,j+i);
  if(clip.drum){p[mask(t,j+i)]=bits;p.set(data.subarray(4),x+4);}
  else p.set(data,x);
 });
 return p;
}
export function loopPage(p,t,j,n){
 const a=p.slice();
 resize(a,t,n);
 a.copyWithin(step(t,0),step(t,j),step(t,j)+9*n);
 if(a[13420+t]===1)a.copyWithin(mask(t,0),mask(t,j),mask(t,j)+n);
 if(p[9252]===65)for(let l=0;l<4;l++){
  const x=auto(t,l)+4;a.copyWithin(x,x+j,x+j+n);
 }
 return a;
}
export const record=(r,p)=>({...r,data:b64(p)});
export const clone=r=>bytes(r.data);

// Build each drag preview from the original. Collisions never consume the source.
export function moveNote(source,t,drum,from,to){
 const present=({i,n})=>drum?!!(hits(source,t,i)&(1<<n)):notes(source,t,i).includes(n);
 if(!present(from)||from.i===to.i&&from.n===to.n)return source.slice();
 if(present(to))throw Error('duplicate');
 let out=source.slice();
 if(!drum&&from.i===to.i){
  out[step(t,from.i)+notes(source,t,from.i).indexOf(from.n)]=to.n;
  return out;
 }
 const empty=drum?!hits(source,t,to.i):!notes(source,t,to.i).length;
 out=setNote(out,t,from.i,drum,from.n,false);
 out=setNote(out,t,to.i,drum,to.n,true);
 if(empty){
  const x=step(t,from.i);
  out.set(source.subarray(x+4,x+9),step(t,to.i)+4);
 }
 return out;
}
