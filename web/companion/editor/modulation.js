// SPDX-License-Identifier: GPL-3.0-only
// Simulator wheel ADC decreases as modulation increases. Rest at 624 fixes
// the upper calibration bound. After the 12-unit dead zone, 612..485
// gives exactly 127 steps without expanding the lower limit on first use.
export function setModulation(slider,send,amount){
 const level=Math.max(0,Math.min(127,amount|0));
 slider.value=String(level);
 send({t:'wheel',w:1,v:level===0?624:612-level});
}
