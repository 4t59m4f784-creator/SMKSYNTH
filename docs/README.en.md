# SMKSYNTH Companion 1.5.1

[Português](../README.md) · **English** · [Español](README.es.md)

[English website](https://4t59m4f784-creator.github.io/SMKSYNTH/?lang=en) · [Musician’s Manual · 49 pages](pdf/companion/SMKSYNTH-Manual-EN.pdf) · [Illustrated quick guide · 2 A3 pages](pdf/companion/SMKSYNTH-A3-EN.pdf)

[Open Companion](https://4t59m4f784-creator.github.io/SMKSYNTH/companion/?lang=en) · [Release notes](RELEASE-1.5.1.en.md) · [Install](https://4t59m4f784-creator.github.io/SMKSYNTH/install/?lang=en)

**A performance instrument for the M‑VAVE SMK‑37 Pro and SMK‑37 Elite.**

Its sound comes from OberVave and JIANT's DRUM-X engine. SMKSYNTH focuses on the instrument around them: persistent pad banks, instant favourite sounds, four parts, split/layer configurations, sequencing and scene recall on a compact 37-key keyboard.

Print the quick guide in landscape orientation. The first sheet covers the front panel and shortcuts. The second shows six pad maps, MIDI, wireless connections, USB Host beta and Companion.

[Simulator](https://4t59m4f784-creator.github.io/SMKSYNTH/simulator/?lang=en) · [Bank backup and restore](https://4t59m4f784-creator.github.io/SMKSYNTH/backup/?lang=en) · [All languages](README.md)

## MIDI keyboard input

The simulator uses the 1.4.3 engine. It accepts MIDI input with velocity, sustain, pitch bend and modulation. Start audio, click **Connect MIDI keyboard**, and choose an input. Use a Web MIDI browser such as desktop Chrome or Edge. [Connection and playing guide](SIMULATOR-MIDI.md#english).

## Performance features demonstration

[Watch a brief SMKSYNTH demonstration on YouTube](https://www.youtube.com/watch?v=Ax-RqjtUFjc).

## AI-assisted development

SMKSYNTH was developed using AI. Marcus Padrini defined the goals and performance workflow, directed the work, selected the sounds, created the five patterns, and performed hardware testing and approval. ChatGPT, by OpenAI, contributed technical proposals and solutions and generated and revised code for the adaptations, web tools, documentation and graphics under his direction. The underlying engines and components are the work of the authors credited below. This independent project is not affiliated with or endorsed by OpenAI.

Factory setup: five patterns by Marcus Padrini, eight favourites, empty slots 6–16 and a 90 BPM starting tempo. The base preset bank is unchanged. Edited sounds live in scene/favourite snapshots; no extra user presets are installed.

**First installation from stock requires V016 for your specific model.** It initializes the bank. If you already use SMKSYNTH, export a backup and choose Update directly. Wait for `SMK-37 Pro_19697` or `SMK-37 Elite_19697`. Keep USB in DEVICE mode for the Companion and installer.

[Website](https://4t59m4f784-creator.github.io/SMKSYNTH/?lang=en) · [Simulator](https://4t59m4f784-creator.github.io/SMKSYNTH/simulator/?lang=en) · [Installer](https://4t59m4f784-creator.github.io/SMKSYNTH/install/?lang=en) · [Backup](https://4t59m4f784-creator.github.io/SMKSYNTH/backup/?lang=en)

The Companion library includes 57 Amber 37 inspired presets, five Endless patterns, Padrini SMK 1 and the expanded Padrini project. Preview A and B with the same phrase, then choose what to save. Hold OCT− and OCT+ for one second to switch between Synth and MIDI. Global transpose covers ±12 semitones. USB MIDI Host is in beta.

OberVave/Dinghy: zvenson. JIANT/DRUM-X: Juan Ignacio Antonucci and contributors. Felucca: Leo Kuroshita/Hügelton Instruments. SLOOP: isod89. SMK port/tools: M. Geisler/genkigenki and contributors. SMKSYNTH direction, examples and hardware validation: Marcus Padrini. Technical proposals, adaptation code, tools and documentation: developed with ChatGPT / OpenAI under his direction. GPL-3.0-only; [LICENSE](../LICENSE), [CREDITS](../CREDITS.md), [LICENSING](../LICENSING.md).

[Installation and recovery](INSTALLATION.en.md) · [User guide](USER_GUIDE.en.md) · [Build](BUILD.en.md) · [Validation](VALIDATION.en.md) · [Downloads](https://github.com/4t59m4f784-creator/SMKSYNTH/releases/tag/v1.5.1)

## SUPER / Supersaw

SUPER adds seven saws on OSC 1 with DETUNE and MIX. Up to five simultaneous voices are available with SUPER.

The supersaw originates in **[Clipper by 3dSam](https://github.com/isod89/clipper-fm1)**, built on Felucca and citing Adam Szabo’s analysis. SMKSYNTH adapts its detune curve and offsets with independent MIX and its own optimizations. Original GPL-3.0-only notices and attribution are preserved.

Stereo USB audio is retained (16-bit, 44.1/48 kHz), tested on Mac and iPhone with AudioShare. Known issue: iPhone video recordings using USB audio may contain clicks/dropouts.
