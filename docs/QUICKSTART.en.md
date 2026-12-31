# SMKSYNTH 1.5.1 - Companion - Quick start guide

[PDF](pdf/companion/SMKSYNTH-A3-EN.pdf) · [Português](README.md) · [English](README.en.md) · [Español](README.es.md)

Reference: firmware 1.5.1, SMK-37 Pro_19697 / SMK-37 Elite_19697.

## Contents

- SMKSYNTH Companion
- Transpose and USB Host beta
- New in 1.3.0: SUB OSC and performance
- Wireless MIDI and GLOBE
- Quick start / 1. First steps
- ENDLESS: record and perform
- MIDI MODE: independent controller
- MIDI MODE: bank B channels and layers
- Theme, oscilloscope and saving
- Battery and release identification
- Quick start / 2. Favourites and Split/Layer
- Quick start / 3. Patterns and drums
- Quick start / 4. Record, save and restore
- MIDI OUT - USB and TRS/DIN
- Sustain and MIDI PANIC

## AI-assisted development

Developed using AI: Marcus Padrini defined and directed the experience, created the patterns and tested on hardware. ChatGPT (OpenAI) contributed technical solutions and generated and revised code, tools, documentation and graphics. Original engines: authors in CREDITS.md. No OpenAI endorsement.

## SMKSYNTH Companion

### Start in the library

Open 4t59m4f784-creator.github.io/SMKSYNTH/companion/ in desktop Chrome or Edge. You can audition collections and try the simulator without a keyboard. Open Library and choose a collection or a full project.

The Amber 37 collection has 57 presets and its project includes five patterns. Padrini SMK 1 has 49 entries. Padrini SMK - Patterns and Presets combines 16 patterns with 45 user presets. Opening it creates a working copy.

### Compare before saving

In Synth mode, select USB DEVICE and connect a single keyboard with a USB data cable. Allow MIDI and SysEx. Save edits on the instrument, stop PLAY and REC, release keys and pedal, and read the entire bank. Export a backup before the first change.

In Presets open A/B. A is the new sound and B is the keyboard slot. Audition both with the same phrase. Use the arrows on A to browse the filtered list. Send A temporarily to try it. To save it, select a slot, check the name and confirm.

The library stays in this browser and site. Export files to move between computers or browsers. The expansion lives in Companion. The update preserves your saved instrument bank.

![SMKSYNTH Companion](images/companion-library-en.png)

## Transpose and USB Host beta

### Change key

With ENDLESS HOLD enabled, releasing keys keeps the sequence playing. INT ignores incoming MIDI Stop. Before reading the bank, stop with the panel PLAY button, release the pedal and wait for the sound to decay.

In Synth, open GLOBE and find TEMPO / TR. Use K3 for -12 to +12 semitones. K2 resets to zero. DRUM-X drum assignments stay fixed. The SEQ transpose page controls how the sequence responds to the keyboard.

### Switch between synth and controller

Hold OCT- and OCT+ together for one second. Release both and repeat to switch back. The gesture stops transport and releases notes. Leave recording, EDIT and step editing first. Disable Host. In MIDI mode the modulation wheel spans CC1 values 0 to 127.

### Connect a USB MIDI peripheral

Host is beta and starts disabled. Power the SMK independently. Disconnect the computer, stop transport and release keys and pedal. Use a compatible self-powered USB MIDI device or a powered hub.

In GLOBE > USB HOST, K1 selects DEVICE or HOST. K2 enables incoming clock and K3 incoming notes. K4 selects output OFF, CLOCK, NOTES or ALL. Avoid MIDI loops. To use Companion, disconnect the peripheral, switch to DEVICE, then reconnect the computer.

After using Companion, unplug the computer cable, wait one second and turn K1 toward HOST. If PC UNPLUGGED? appears, press the right arrow (YES) only after unplugging. The left arrow (NO) or eight seconds without a reply keeps DEVICE active. A sleeping computer can appear disconnected. If you see UNPLUG PC / WAIT, check the cable, wait and turn K1 again.

For demanding arrangements, try PERFORMANCE under THEME / CORES. A profile change requires a restart. Dense Supersaw and DRUM-X arrangements may cause audio interruptions, especially in STABLE.

![PC UNPLUGGED?](images/usb-host-confirm.png)

![Transpose and USB Host beta](images/usb-host-beta.png)

## New in 1.3.0: SUB OSC and performance

Hardware-tested dual-core ANALOG engine. Each voice has a simple additive SUB OSC, without reducing OSC1/OSC2: PARA > OSC1 > OSC2 > SUB OSC. K1 WAVE (SQUARE/SAWTOOTH), K3 LEVEL (0-100%), K4 OCT (-1/-2). Follows OSC1 fundamental without component spread; shares filter and envelopes. Older patches start with SUB off. Supersaw remains OSC1-only.

K5 controls 40-240 BPM on every synth page. BPM is visible on Performance, scope, Split/Layer, Mixer, ARP and SEQ. MIDI MODE keeps configurable K5. In Split/Layer, < selects LEVEL and > OCT for K2/K3.

Saving/copying a pattern stores internal BPM. GLOBE > TEMPO SOURCE, K1: MASTER (default) keeps current tempo; PATTERN recalls saved BPM, including during playback changes. Older patterns without BPM keep current tempo. External MIDI clock takes priority. Source is saved automatically when stopped and quiet; pattern saving remains manual.

GLOBE > INITIALIZE: K1 selects PART PATCH, SEQUENCES or PATTERN. PLAY opens review. Select CLEAR/RESET with K1 and confirm with PLAY. SEQUENCES clears all four parts while keeping sounds and mix. PATCH cancels. PLAY/PATCH have exclusive actions on this page. Initialized pattern: A/B/C INIT, D basic DRUM-X, equal levels, FX off, empty 16-step tracks and SINGLE. After execution: NOT SAVED for 2.2 s, then Performance. Nothing is saved until explicitly requested.

Zoom: patch/part names on Split/Layer, colored Mixer parts, persistent pad identity, SUB/SUPER voice meters and hold-REC clear feedback. ENDLESS READY means waiting for a key; progress follows selected part. First-record redraw and Master controls (volume, filter, drive and compressor) are fixed.

## Wireless MIDI and GLOBE

Cycle GLOBE to MODE, select MIDI with K1, confirm with PLAY and press PATCH. Left toggles Bluetooth MIDI. Select SMKSYNTH in the Bluetooth MIDI panel or in the instrument app on your device.

Right toggles direct Wi-Fi. Join the displayed network with the keyboard-generated password and enter the displayed IP and port in your RTP-MIDI client. In Pocket Studio, open SYS and use DIRECT WIFI or the displayed IP. The local network offers no internet. Bluetooth and Wi-Fi can operate together.

PATCH returns from details to the Wireless MIDI menu and then to the main MIDI screen. To return to the synth, open GLOBE in MIDI mode, turn K1, select SYNTH and confirm with PLAY.

In the synth, hold GLOBE for Mute (1–4), Solo (9–12) and Tap Tempo (16, T). SCALE pulses with transport stopped. In THEME / CORES, K2 selects PERFORMANCE (default, multicore) or STABLE (single-core) for the next boot. Wait for the save before cycling power.

## Quick start / 1. First steps

SMKSYNTH 1.5.1 Companion - M-VAVE SMK-37 Pro. Use this guide after installation. First installation requires official V016 and replaces the bank. Save and export your work before returning to official firmware.

1. Set K8/master to a suitable level and press PLAY.
2. K6 selects A-D; K7 changes the part preset.
3. KNOB BANK cycles Performance > Split/Layer > Patterns; Drum Pads is added when the selected part is DRUM-X.
4. In Patterns, tap P1-P5 for examples. P6-P16 are empty.
5. PLAY stops. Hold KNOB BANK 0.7 s to return to Performance/Favourites.

![knobs](diagrams/knobs-en.svg)

![faders](diagrams/faders-en.svg)

K1-K4 follow the screen. K5: tempo (40-240 BPM) on every synth page; remains configurable in MIDI MODE. Split/Layer: < LEVEL, > OCT. FADER BANK only changes faders. GLOBE > CONTROLS: JUMP engages immediately; CATCH waits to cross the stored value. Bank B F4 = K8/master.

Five examples start at 90 BPM. Eight favourites, no extra personal presets. PLAY/REC and engine choice preserve the pad bank; SEQ explicitly requests steps.

## ENDLESS: record and perform

ENDLESS is included in official version 1.2. It works in SINGLE, with four parts and independent lengths. Turn Split/Layer off. DRUM-X keeps its drum sequencer. Opening the page does not enable ENDLESS.

1. Select a part with K6 and cycle SEQ views to ENDLESS. Tap PARA to enable; tap PARA again to disable without deleting notes. REC also enables it and starts note entry.
2. With transport stopped, tap REC and enter notes or chords: after releasing all keys, the next press appends a step. Up to 256 steps per part.
3. During entry, right arrow adds a rest with no keys held or extends held notes; left arrow removes the last step after keys are released. Tap REC again to finish entry.
4. With ENDLESS enabled, a key triggers/transposes the parts together: C4 keeps original pitch, independently of the part editing octave. PLAY starts or stops transport. K4 HOLD keeps playback going after keys are released; with HOLD off, releasing the last key stops the session.
5. K1 RATE, K2 GATE, K3 DIR (FWD/REV/RND), K4 HOLD. Save in the pattern bank to retain sequences, sounds and settings.
6. Holding REC for over 1.2 s clears the selected part sequence and automation. Stopping, leaving the page or disabling ENDLESS does not delete recorded notes.

ENDLESS sends notes through USB and TRS/DIN using each part channel, like the regular sequencer. Outgoing clock is available in USB Host beta.

## MIDI MODE: independent controller

In MIDI MODE the synthesizer is silent and controls send MIDI through USB and TRS/DIN. PATCH opens Wireless MIDI with Bluetooth and direct Wi-Fi. Entering and leaving release notes and clear temporary modulation to preserve the patch on return to the synth.

1. In the synth, cycle GLOBE to MIDI MODE. Select MIDI with K1 and confirm with PLAY.
2. In MIDI MODE, GLOBE opens settings: K1 opens MODE, select SYNTH and confirm with PLAY; K2 selects MAP 1-4; K3 sets main channel 1-16; K4 selects ABS or REL encoders. This channel is independent of the synth part base channel.
3. KNOB BANK and FADER BANK switch banks A/B. Press both together to switch pad bank. OCT-/+ transpose the keyboard.
4. Tap PARA to edit. Move the desired control or use K5/OCT to select it. K1 selects an allowed type (OFF, CC, CC TOGGLE, NOTE or PITCH BEND), K2 the CC/note number, K3 channel (MAIN or 1-16), and K4 bank A pad colour. Bank B is reserved for keyboard channels and cannot be edited. Wheels follow keyboard channels (KEYS). Available types depend on the control.
5. BT saves all four maps, including configured channels, colours and behaviour. The temporary bank B selection is not saved. Release keys, pads and pedal before saving. PARA returns to the performance overview. ABS encoders accelerate with turning speed; REL uses relative messages.
6. The display keeps three independent areas: last controller value and bars, pads with activity, and a 37-key virtual keyboard showing chords. GLOBE + PLAY triggers MIDI PANIC.

The simulator demonstrates the interface and retains browser memory; it does not replace physical USB/TRS port testing. A .smksynth backup stores the synth bank; MIDI maps and theme use separate memory and are not included in that file.

## MIDI MODE: bank B channels and layers

This bank belongs only to MIDI MODE, which replaces the synth while active. Synth performance, Split/Layer and pattern banks keep their existing functions. ENDLESS still sends MIDI on each synth part channel, independently of controller bank B.

1. Enter MIDI MODE. Press KNOB BANK + FADER BANK together until CHANNELS / bank B appears.
2. Tap and release one pad alone: pad 1 selects channel 1, pad 3 channel 3, through pad 16 / channel 16. The keyboard then transmits on that channel. Bank B pads send neither notes nor CCs.
3. To create a layer, hold one pad while pressing the other desired channels. Example: hold 1, press 3 and 6, then release all pads. The keyboard transmits on channels 1, 3 and 6. Illuminated pads show the selection.
4. The selection remains after releasing pads and returning to bank A. A new single-pad gesture replaces the whole layer with that channel. No need to deselect previous channels.

| Source | Destination in MIDI MODE |
| --- | --- |
| Keyboard, pitch bend, mod wheel and sustain | All selected channels; USB and TRS/DIN. |
| Encoders, faders and bank A pads | Configured map channels; independent of the layer. |
| Previously held notes | Note Off retains original channels and pitches after changing layer or octave. |

Sustain release also reaches previously used channels. Entering MIDI MODE, switching MAP or changing main channel resets selection to that map main channel (default: 1). Bank B selection is temporary. Previous bank B pad mappings remain stored but inactive in this release.

## Theme, oscilloscope and saving

GLOBE > THEME / CORES: K1 selects OBERVAVE or ZOOM (default on fresh installs). The preference saves automatically after 1.5 s with transport stopped and audio quiet. No preset save is needed. Theme saving does not commit pending MIDI map edits.

Zoom uses larger labels and values. Part colour identifies the header line, part badge (white letter), and preset number. Text, values and grid retain the instrument palette. The pattern number stays visible in performance.

Performance values are the default view. A short PATCH opens the logo, overall-output oscilloscope and voices/drum pieces; another tap enters the Mixer cycle. A long PATCH returns to values. The oscilloscope keeps fixed colours and has no pattern indicator. Edits appear in a Zoom notice for about one second, then disappear.

| Flow | Screens and commands |
| --- | --- |
| Quick save | Short BT saves the sound to its current slot, retaining the name. |
| Save as / rename | Long BT opens editing. K1 moves cursor; K2 chooses character (up to 10); K7 selects slot 01-99. The screen shows the program already in the destination. |
| Review replacement | BT opens the name/destination review, showing the program to be replaced. Release and press BT again to write. |
| Back / cancel | PATCH from review returns to editing; PATCH from editing cancels without writing. |

## Battery and release identification

Companion identifies edition 1.5.1 on the splash and in GLOBE → THEME / CORES.

A discreet battery meter appears in Obervave and Zoom headers, the oscilloscope, ENDLESS view and MIDI MODE performance. It uses the existing instrument reading, filtered to avoid fluctuations. It does not change audio or write settings.

| Indicator | Meaning |
| --- | --- |
| 1 to 4 bars | Approximate charge bands, not a percentage. |
| Lowest band in red | Low battery; connect power. |
| Grey outline without bars | Reading unavailable or still settling; does not mean full. |

The meter does not detect charging or guarantee remaining runtime. Allow a few seconds for its initial reading to settle. Connecting USB does not automatically turn the icon into a full battery.

## Quick start / 2. Favourites and Split/Layer

### Bank 1 - Performance/Favourites

![performance](diagrams/performance-en.svg)

1-4: part A-D. 5/6: delay/reverb send on/off. 7/8: previous/next preset. 9-16: eight favourites. Tap to recall into the selected part; hold 0.7 s to capture. Stop and release notes/sustain; wait for FAVOURITES SAVED.

### Bank 2 - Split/Layer

![split](diagrams/split-en.svg)

1. In the same row, hold one A-D part and tap another to form the pair. Use two ANALOG parts.
2. Choose SINGLE, SPLIT or LAYER. K4 sets the split point.
3. < selects LEVEL; > selects OCT for K2/K3. K5 controls tempo.
4. Pad 8 or 16 selects the playing row (bright white). Editing the other row does not activate it.
5. Save the pattern to store both configurations and the active row.

K6 selects the recording part. BT saves a preset; it does not replace pattern/scene saving.

## Quick start / 3. Patterns and drums

### Bank 3 - Patterns/Scenes

![patterns](diagrams/patterns-en.svg)

Tap to load. During PLAY, the change is scheduled for the next bar. Hold 0.7 s to save the current pattern to that slot. If occupied, tap the same pad within 4 s to confirm OVERWRITE; another pad/PATCH cancels. Stop and wait for writing to complete.

Red: occupied; very dim red: empty; blue: selected; blinking blue: next; blinking red: confirm. A pattern stores sequence, four sounds, mix and Split/Layer. Changing patterns does not automatically save edits.

### Bank 4 - Drum Pads

![drums](diagrams/drums-en.svg)

1. K6 selects part. GLOBE until PART SETUP; K1 = DRUM-X, K2 = kit.
2. KNOB BANK to Drum Pads. Choosing a kit does not automatically activate this bank.
3. Pads 1-8 play with velocity; 9-16 are reserved. Violet at rest, white on live and sequenced hits.
4. PLAY, then REC: record live using pads. REC ends recording; PLAY stops.

With ANALOG selected, an already selected Drum Pads bank becomes inactive. Return to DRUM-X or use KNOB BANK.

## Quick start / 4. Record, save and restore

| Button | Immediate use |
| --- | --- |
| PATCH | Tap: Performance; on Performance opens the oscilloscope; the next tap opens Mixer; in Mixer cycles seven rows. Hold 0.7 s: return to Performance. |
| PARA | Tap: synthesis pages; in STEPS clears and advances a step (DRUM: clears the lane hit). Hold: edit/erase layer. |
| CHORD | ANALOG: FILTER ENV / AMP ENV. DRUM-X: DRUM SOUND. |
| NOTE REPEAT | ANALOG: LFO / LFO DEST / LFO +. DRUM-X redirects to DRUM SOUND. |
| ARP | Open ARP. Another tap on that page toggles the part’s HOLD. |
| SCALE | Hold in ANALOG STEPS: STEP+. Shows the beat when transport is stopped. |
| GLOBE | Tap: GLOBAL > TEMPO SOURCE > POLYPHONY > OUTPUT > PART SETUP > CONTROLS > THEME / CORES > MODE > INITIALIZE. Hold: pads for mute, solo and tap tempo. |
| FX | Tap: CHORUS > DELAY > REVERB > DRIVE. Hold: K1/K2/K3 chorus/delay/reverb returns; K4 delay time. |
| SEQ | Tap: sequencer views and explicit step-pad ownership. Hold: white keys become steps. |
| REC | Tap: arm while stopped; toggle recording while running. Hold over 1.2 s: clear selected track. |

1. Live recording: select K6, PLAY and REC; play; REC ends recording.
2. ANALOG step entry: PLAY stopped, REC off, SEQ > STEPS. Play note/chord and release to advance. K1 moves the step; leave empty for a rest.
3. If LENGTH = OFF, use TRACKS K3 to enable the track.
4. Save sound: tap BT. Save As: hold BT, choose K7, confirm BT. Save sequence/scene: hold a Patterns bank pad.
5. For backup, save on the instrument and wait for completion. Stop PLAY/REC and release notes/sustain. Export in the web tool.
6. Restoration replaces the entire bank: export the current one, choose the .smksynth and confirm. RESTORE PENDING requires the same file.

Holding REC over 1.2 s clears the selected track. Persistent transpose: SEQ > TRANSPOSE K1 enables capture; K2 adjusts, K3 resets. Performance K4 KEY TR disables capture without resetting its value.

## MIDI OUT - USB and TRS/DIN

MIDI output transmits all four parts, independently of panel focus. GLOBAL > MIDI CH sets A’s base channel (1-13). B, C and D use base +1, +2 and +3. OMNI input uses output channels 1-4.

| Part | Output channel | Example: base 3 |
| --- | --- | --- |
| A / 1 | BASE | 3 |
| B / 2 | BASE + 1 | 4 |
| C / 3 | BASE + 2 | 5 |
| D / 4 | BASE + 3 | 6 |

USB and TRS receive the same musical messages. Keys, pads, Split/Layer, arpeggios and sequencers transmit notes. DRUM-X uses its part channel, with no mandatory channel 10. Split/Layer transmits each part’s actual notes and octaves. Every Note Off retains the destination of its original Note On.

Connect 3.5 mm MIDI OUT to the destination’s MIDI IN using the keyboard’s appropriate TRS-DIN adapter. Audio uses a separate jack. TRS works on battery without a computer; USB requires a MIDI host.

Pitch Bend is sent in 14 bits (centre 8192); the mod wheel uses CC1 (0-127). Both follow only the selected part, including Split/Layer, matching the local engine. Changing focus neutralizes the previous channel. Wheel state is resent after Panic.

Internal preset selection does not send Program Change. Use USB Host beta for outgoing clock. Received notes are not simple MIDI Thru; generated arpeggios can transmit. Incoming bend remains global on the base channel, inherited from the engine; this differs from per-part output.

## Sustain and MIDI PANIC

### Sustain pedal

1. Connect the pedal before power-on and keep it released during startup.
2. Switch-pedal polarity is detected at startup. No half-pedal support; restart after changing pedals.
3. Press the pedal, play and release a chord: it continues until the pedal is released. Sustain applies to the four melodic parts, including Split/Layer and ARP. DRUM-X keeps its internal one-shot behaviour.
4. CC64 is sent to the four part channels and notes still held on previous channels. Pedal-up releases those channels. Physical and received MIDI sustain are independently combined.

### Panic: GLOBE + PLAY

Press GLOBE and PLAY together in either order. This stops PLAY/REC, clears HOLD/sustain and pending notes, and cuts internal voices. USB and TRS send CC64=0, CC123=0 and CC120=0 on all 16 channels. Release the pedal before using sustain again. Effect tails may finish normally.

1.3.0 also fixes stuck voices when changing POLY/DUAL to MONO/UNISON with keys held. Note Off already arrived, but old-mode voices could remain gated. Glide is unchanged; editing only Glide did not reproduce the failure in tests.

## Links

- [Companion](https://4t59m4f784-creator.github.io/SMKSYNTH/companion/?lang=en)
- [Site](https://4t59m4f784-creator.github.io/SMKSYNTH/?lang=en)
- [Installer](https://4t59m4f784-creator.github.io/SMKSYNTH/install/?lang=en)
- [Simulator](https://4t59m4f784-creator.github.io/SMKSYNTH/simulator/?lang=en)
- [Backup](https://4t59m4f784-creator.github.io/SMKSYNTH/backup/?lang=en)

[GitHub](https://github.com/4t59m4f784-creator/SMKSYNTH)
