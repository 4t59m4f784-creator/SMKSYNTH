// SPDX-License-Identifier: GPL-3.0-only
// Monitor controls only change a throwaway preview session's mixer levels.
export function monitorLevels(base,mute=0,solo=0){
 const inherited=base.solo?(~base.solo&15):base.mute;
 const off=solo?((~solo|mute)&15):((inherited|mute)&15);
 return base.levels.map((v,i)=>off&(1<<i)?0:v);
}

// Native screen encoders multiply deltas larger than one by three.
// Use separate control scans for unit steps, including the remainder.
export function mixerStep(current,target){
 const delta=target-current;
 if(!delta)return {steps:0,level:current};
 if(!target)return {steps:-43,level:0};
 const steps=Math.abs(delta)>=6?Math.trunc(delta/3):Math.sign(delta);
 return {steps,level:current+steps*(Math.abs(steps)>1?3:1)};
}
