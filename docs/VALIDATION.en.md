# SMKSYNTH Companion 1.5.1

The DEVICE to USB Host transition was validated on an SMK-37 Pro with candidate HF1. All 70 bank sectors were checked after updating. The Companion reads before and after the update were identical. The public build uses ID 19697. The tested candidate used 19696.

Automated tests cover 50 round trips, both arrow buttons, timeout, resumed USB traffic and transfer protection. First installation and the Elite packages were tested in software. Host remains in beta. A sleeping computer can appear disconnected. Confirm only after physically unplugging the cable.

---

# SMKSYNTH Companion 1.5.0

Physical testing of this edition covers a preserving update on SMK-37 Pro. First installation and Elite were verified in software. USB Host remains in beta with simulator testing. Dense Supersaw and DRUM-X arrangements may still cause dropouts, particularly Synth Orchestra in STABLE mode. Try PERFORMANCE and restart after switching profiles. USB audio clicks can occur when recording video on iPhone.

## Version 1.5.0 checks

- After the USB update, the Pro reported ID 19696. A full readback matched all 286,720 bytes of saved data across 70 sectors after testing.
- The test covered 77 presets and 16 temporary scenes with 35,128 note events on four channels. About 19 minutes of stereo USB capture at 48 kHz completed without a capture error or an unexpected reboot. HOLD was disabled in three temporary scenes to allow playback to end in INT mode.
- Chrome confirmed 231 of 231 temporary transfers. A separate test bridge missed one acknowledgement. Two receivers confirmed all 308 transfers in four subsequent bridge runs. The cause of the isolated event remains unknown. If an acknowledgement is missing, check the part on the keyboard before sending again.
- In simulation, 64 comparisons against LAB3 and 20 runs with pattern changes during MIDI input produced identical digital audio. Median processing time differed by less than 1.6% per group. These are computer benchmarks. They do not measure CPU load or internal audio deadlines on the chip.
- The SEQ → TRANSPOSE redraw test covered ANALOG and DRUM-X on all four parts in simulation. Physical screen inspection is pending.

---

# Public validation 1.3.1

Approved runtime: PS3 /19667. Firmware sources are byte-identical to the approved PS3; promotion changes build version/identity to 19668 for Pro and Elite. Static RAM 96,384/98,304 bytes; pool 332,180/344,064; unchanged polyphony. No additional synthesis changes were introduced in the promotion.

The user confirmed the first kick when entering pattern 1 and strong stability during repeated recalls with different tempos. Development checks covered PS1/PS2/PS3 native regressions, sanitizers, first attack in the recall CTL, 10,128 rapid requests and 253 commits, same-engine recall PCM identical to PS2, dual-core audio/fallback, controls, MIDI and WASM.

All four final public packages are checked for SHA-256, CRC, model and loader identities. Initial-install/update applications match; only first installation seeds the unchanged factory bank. Updating preserves bank, theme and MIDI maps. Backup accepts identities 19664–19668 and earlier compatible versions.

Host tests do not replace physical CPU measurement or installation of each package on each model. PS3 runtime was hardware-approved; all four final 1.3.1 packages have not been individually installed. Known iPhone USB-video clicks remain. The 1.3.0 manual/PDFs still apply because no features changed.

[Release](RELEASE-1.3.1.en.md) · [Manifest](../RELEASE.json)
