// SPDX-License-Identifier: GPL-3.0-only
import {Updater} from '../install/protocol.js';
import {ui} from './language.js?v=1.5.1';

// Keep the original per-operation allowlist. Only diagnose an unsuccessful search.
export async function findCompanion(access, accepts) {
  const probe = new Updater(access);
  const device = await probe.find(accepts);
  if (device) return device;
  const state = probe.discovery || {};
  if (state.rejected)
    throw Error(ui('Incompatible device or firmware for this operation') + ' · ' + state.rejected);
  if (state.opened)
    throw Error(ui('USB MIDI detected. No identity reply. Check Synth mode and USB DEVICE, then retry.'));
  if (state.candidate)
    throw Error(ui('Could not open both MIDI ports. Close other MIDI connections and reconnect the USB cable.'));
  throw Error(ui('SMK USB MIDI port missing. Set GLOBE → USB HOST → K1 to DEVICE and connect a USB data cable.'));
}
