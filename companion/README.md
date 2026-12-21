# SMKSYNTH Companion 1.0

English and Brazilian Portuguese. Use the language picker, or open `/companion/?lang=en` and `/companion/?lang=pt-BR` relative to the static server. The explicit URL wins over the browser's saved preference. Switching languages keeps the open project and Library.

## Local use

From this directory run `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`. Open [Companion](http://127.0.0.1:8000/companion/) using a desktop browser with Web MIDI and SysEx support. Production hosting requires HTTPS. Serve the whole dist directory, including its sibling resources. The app has no publishing step in this branch.

## Instrument safety

- Temporary Send to Synth uses the edit buffer. Saving a single preset requires a compatible SMK-37 Pro C3 or C4. Recovery retains replaced custom sounds.
- Saving a pattern bank verifies a full local backup first. All 16 pattern positions are synchronized, including empty ones. No project preset slots, global settings, favorites, tags or notes are sent by that operation.
- Restore is a separate, full-device recovery operation. Export important backups before clearing browser storage or changing origins.
- The simulator uses the 1.4.3 engine. Firmware controls and internal data identifiers retain their original names.

## Checks

Run `node language-test.mjs` and `node p20-test.mjs` from this folder. The historical integration tests also use instrument-specific native test binaries. No C4 firmware package or installer is distributed in this branch.

## Português

Escolha Português (BR) no cabeçalho ou use [a versão em português](http://127.0.0.1:8000/companion/?lang=pt-BR) após iniciar o servidor local. Enviar ao Synth é temporário. Salvar banco de patterns no SMK sincroniza as 16 posições, inclusive as vazias. A restauração completa é uma operação separada. Exporte backups importantes antes de limpar os dados do navegador ou mudar de endereço.

SMKSYNTH · Marcus Padrini. See LICENSE and the project credits.
