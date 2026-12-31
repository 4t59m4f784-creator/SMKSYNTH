// SPDX-License-Identifier: GPL-3.0-only
// Audited SMK-37 Pro builds sharing the SMK16P1 bank and B2R1 protocol.
// SS1–SS3: 19619–19621; UI1: 19622; ENDLESS E1–E5: 19623–19627; SP1: 19628; pedal/Panic PED1: 19630; MIDI M1/M1.1: 19631/19632/19633.
export const B2_FIRMWARES=Object.freeze(["19615", "19616", "19617", "19618", "19619", "19620", "19621", "19622", "19623", "19624", "19625", "19626", "19627", "19628", "19630", "19631", "19632", "19633", "19634", "19635", "19636", "19637", "19638", "19639", "19640", "19641", "19642", "19643", "19644", "19645", "19646", "19647", "19648", "19649", "19650", "19651", "19652", "19653", "19654", "19655", "19656", "19657", "19658", "19659", "19660", "19661", "19662", "19663", "19664", "19665", "19666", "19667", "19668", "19669", "19673", "19674", "19675", "19676", "19677", "19678", "19679", "19680", "19681", "19682", "19683", "19684", "19791", "19792", "19793", "19794", "19795", "19796", "19845","19696", "19697"]);
export const ELITE_FIRMWARES=Object.freeze(["19618", "19629", "19634", "19635", "19636", "19637", "19638", "19639", "19640", "19641", "19642", "19643", "19644", "19645", "19646", "19647", "19648", "19649", "19650", "19651", "19652", "19653", "19654", "19655", "19656", "19657", "19658", "19659", "19660", "19661", "19662", "19663", "19664", "19665", "19666", "19667", "19668", "19682", "19683", "19684", "19696", "19697"]);
export const canRestore=(firmware,model='SMK-37 Pro')=>model==='SMK-37 Elite'?ELITE_FIRMWARES.includes(firmware):model==='SMK-37 Pro'&&B2_FIRMWARES.includes(firmware);
export const supportedFirmware=(firmware,model='SMK-37 Pro')=>(model==='SMK-37 Pro'&&firmware==='19614')||canRestore(firmware,model);
export function supportedIdentity(id){
 const firmware=id?.text?.split('_')[1];
 return ['SMK-37 Pro','SMK-37 Elite'].includes(id?.model)&&supportedFirmware(firmware,id.model)&&id?.text===`${id?.model}_${firmware}`;
}
