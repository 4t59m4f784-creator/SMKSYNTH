// SPDX-License-Identifier: GPL-3.0-only
// Original audition phrases: [time ms, duration ms, note(s), velocity].
export const PHRASES={
 Bass:[[0,280,36,105],[320,150,36,88],[560,280,43,102],[900,400,48,96],[1400,180,34,95],[1620,500,36,105]],
 Lead:[[0,210,60,88],[240,230,64,99],[500,210,67,103],[760,450,69,110],[1240,180,67,93],[1480,750,72,105]],
 Pad:[[0,3000,[48,55,60,64],84],[3400,3000,[45,52,57,60],80]],
 Strings:[[0,2600,[55,59,62],82],[2950,2500,[57,60,64],90]],
 Poly:[[0,600,[48,55,60,64],91],[740,240,[50,57,62,65],105],[1080,900,[45,52,57,60],90]],
 Keys:[[0,420,[48,55,60,64],74],[500,240,67,100],[800,300,72,108],[1200,750,[53,60,65,69],90]],
 Brass:[[0,320,55,102],[410,170,60,118],[650,320,64,108],[1080,800,[55,60,64],112]],
 Organ:[[0,1200,[48,55,60,64],100],[1390,140,[50,57,62],100],[1580,900,[53,60,65,69],100]],
 Pluck:[[0,120,48,98],[220,100,55,87],[440,100,60,105],[660,100,64,92],[880,100,67,105],[1100,180,72,108],[1400,300,[48,60,64],90]],
 Sequence:[[0,2800,[48,55,60],95],[3000,2800,[45,52,57],95]],
 FX:[[0,2500,48,100],[3300,2200,72,100]],
 Drums:[[0,100,60,115],[240,70,63,80],[480,100,61,108],[720,70,63,92],[960,100,60,112],[1200,70,64,92],[1440,100,61,110],[1680,90,65,100],[1920,120,60,120]],
 Other:[[0,650,48,90],[850,650,60,100],[1700,1500,[55,60,64],90]],
 Uncategorized:[[0,450,48,92],[600,350,60,100],[1100,1800,[55,60,64],90]]
};
export function phraseFor(p,style='category'){
 const category=p.engine==='DRUM-X'?'Drums':style==='category'?p.category:style;
 return {category:PHRASES[category]?category:'Uncategorized',notes:PHRASES[category]||PHRASES.Uncategorized};
}
export function phraseEvents(phrase){
 const events=[];for(const [time,duration,notes,velocity] of phrase){for(const n of Array.isArray(notes)?notes:[notes]){events.push({ms:time,msg:{t:'midi',st:144,d1:n,d2:velocity}});events.push({ms:time+duration,msg:{t:'midi',st:128,d1:n,d2:0}});}}
 return events.sort((a,b)=>a.ms-b.ms||a.msg.st-b.msg.st);
}
// A real oscilloscope uses a contiguous time window (not 32 decimated samples).
// Trigger from the most recent rising zero crossing which leaves a full view.
export function scopeWindow(ring,write,count,width=1024){
 const n=Math.min(count,ring.length),actual=Math.min(width,n),ordered=new Float32Array(n);
 for(let i=0;i<n;i++)ordered[i]=ring[(write-n+i+ring.length)%ring.length];
 let start=n-actual;
 for(let i=start;i>=Math.max(1,start-1024);i--)if(ordered[i-1]<=0&&ordered[i]>0){start=i;break;}
 const wave=ordered.slice(start,start+actual);let peak=0,rms=0;
 for(const v of wave){peak=Math.max(peak,Math.abs(v));rms+=v*v;}
 return {wave,peak,rms:Math.sqrt(rms/Math.max(1,wave.length))};
}
