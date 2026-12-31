# Build SMKSYNTH 1.5.0 · Companion

Targets: M‑VAVE SMK‑37 Pro and Elite. Use `--model elite` for Elite; USB identities are `SMK-37 Pro_19696` and `SMK-37 Elite_19696`. Use JieLi Linux toolchain 20260730.1 and AC79NN SDK V1.2.1 (2023-12-13).

```sh
git clone https://github.com/charlesvestal/fm1-base.git
git -C fm1-base checkout 1842e0b8ba8210474712ef7a00f8c50e0c84411a
git -C fm1-base submodule update --init bsp
OBV_DEFS=-DOBV_DUAL_CORE=1 ./build.sh --board smk37 --model pro \
  --voice-hardware --release 1.5.0 --identity 19696 --wireless-base ./fm1-base
```

The preserving update is written to `build/obervave-1.5.0-smk37.fwsc`. For the first-install package from stock V016, add `--first-install --factory-bank factory/bank-SMK16P1.bin`. Copy the update output before building first install, which uses the same output filename. The release source archive includes fm1-base and felucca-bsp at the tested pins, with notices. Its source snapshot uses the directory `vendor/fm1-base`; the build also supports the above Git checkout and validates the exact revisions.

The controller uses the native BLE stack and Wi-Fi AP source. Refer to `vendor/fm1-base/LICENSE`, `LICENSES`, `NOTICE`, `LICENSING.md` and the equivalent BSP notices. The SMKSYNTH app remains GPL-3.0-only.

The 19696 profile enables the three Companion protocols for patch audition, pattern staging and single-slot saves. Use the default -Os build. The USB Host driver and its notices are in firmware/src, firmware/hal and NOTICE. Verify the product, operation and SHA-256 against RELEASE.json. The application is the same for both package types of a given model. Their loaders and initial bank content differ.

The static Companion is served at /companion/ next to /simulator/, /backup/ and /install/. Package them together with tools/package_release.py and check the assembled site using tools/check_public_web.py.
