# TizenDemo

TizenDemo is a Samsung TV Tizen web app that runs Game Boy ROMs through WasmBoy. It is designed for local ROM files packaged with the app, remote-control input, browser gamepads, and WasmBoy save states.

## Features

- WasmBoy Game Boy/Game Boy Color emulation in a canvas
- Local ROM loading from `roms/`
- Automatic startup when only one ROM is configured
- ROM picker when multiple ROMs are listed in `roms/manifest.json`
- Separate selector and fullscreen player views
- Tizen remote, keyboard, and browser Gamepad API input
- Save and load latest WasmBoy save state
- RETURN key support for exiting the Tizen application
- Debug overlay toggled by `0` or the blue remote key

## ROMs

ROM files live in `roms/`, which is intentionally ignored by Git. This project starts with:

```text
roms/waveform.gb
```

The starter ROM is downloaded from `dannye/waveform-gb` release `v0.1.0`:

```text
https://github.com/dannye/waveform-gb/releases/download/v0.1.0/waveform.gb
sha256: 3ab2e7b189dcb623ab9fc63a9c7920f7dd4890ed54ca9fb872af01dc03658f45
```

The browser cannot enumerate a local folder, so multiple ROMs must be listed in `roms/manifest.json`:

```json
{
  "roms": [
    { "name": "Waveform GB", "path": "roms/waveform.gb" },
    { "name": "Another ROM", "path": "roms/another.gb" }
  ]
}
```

When adding ROMs for the TV build, keep `tizen_web_project.yaml` aligned by adding each packaged ROM file to the `files:` list.

## Controls

- Arrows or D-pad: Game Boy D-pad
- OK or `Z`: A
- `X`: B
- Space or gamepad Start: Start
- Shift or gamepad Select: Select
- Green key or `S`: save state
- Yellow key or `L`: load latest state
- Play/Pause key or `P`: pause/resume
- Blue key or `0`: debug overlay
- RETURN: leave the player and return to games; from games it exits the Tizen app
- Xbox Guide/Menu button, when exposed as gamepad button `16`: leave the player and return to games

WasmBoy also persists cartridge RAM through IndexedDB/localStorage when the ROM supports in-game saves. The Save and Load buttons use WasmBoy save states.

## Project Structure

```text
.
├── config.xml                       # Tizen widget manifest
├── css/style.css                    # App styling
├── docs/game-pad.md                 # Samsung TV gamepad notes
├── index.html                       # Main page
├── js/background.js                 # Canvas background scene
├── js/input.js                      # Keyboard, Tizen remote, and gamepad input
├── js/main.js                       # App coordinator, input routing, debug overlay
├── js/player-scene.js               # Playing scene, emulator canvas, HUD, saves
├── js/selector-scene.js             # Game selection scene and ROM metadata UI
├── js/vendor/wasmboy.wasm.esm.js    # Generated WasmBoy ESM bundle used by TV package
├── roms/                            # Local ROMs, ignored by Git
└── tizen_web_project.yaml           # Tizen build project configuration
```

## Run Locally

Install dependencies. The `postinstall` hook runs `prepare:vendor-assets`, which copies the WasmBoy WASM ESM bundle and license from `node_modules/wasmboy` into `js/vendor/`. `js/main.js` imports that generated ESM file directly, so the same module path is used by local preview and by the non-Vite Tizen package.

```sh
npm install
```

You can rerun that preparation explicitly after changing the WasmBoy version:

```sh
npm run prepare:vendor-assets
```

To remove generated vendor assets and `node_modules`:

```sh
npm run clean
```

Start the Vite dev server:

```sh
npm run dev
```

Then open the local URL shown by Vite, usually `http://localhost:5173/`.

Vite is used only for local browser development and hot reload. The TV package is built by the Tizen SDK from the project files listed in `tizen_web_project.yaml`. Run `npm install` or `npm run prepare:vendor-assets` before packaging so `js/vendor/wasmboy.wasm.esm.js` and `js/vendor/wasmboy.LICENSE` exist.

## Build and Package

Use Tizen Studio, the Tizen Extension, or the Tizen CLI to package the project root. The Tizen package is built from the files listed in `tizen_web_project.yaml`; Vite is not used for the TV artifact.

## App Metadata

- App name: `TizenGameBoy`
- Profile: `tv-samsung`
- Required Tizen version: `2.3`
- Main content: `index.html`
- Orientation: landscape
