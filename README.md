# TizenDemo

TizenDemo is a Samsung TV Tizen web app that implements a Snake game for remote-control input. The game runs in a canvas, tracks score, plays simple Web Audio effects, and exits through the TV remote RETURN key.

## Features

- 20x20 Snake board rendered on an HTML canvas
- Remote arrow controls for movement
- Xbox-style gamepad support through the Web Gamepad API
- CENTER/OK to start or restart
- RETURN key support for exiting the Tizen application
- Score display and game-over messaging
- Simple start, eat, and game-over sounds through Web Audio

## Project Structure

```text
.
├── config.xml                # Tizen widget manifest
├── css/style.css             # App styling
├── docs/game-pad.md          # Samsung TV gamepad notes
├── index.html                # Main page
├── js/background.js          # Canvas background scene
├── js/game.js                # Snake state, update, and rendering logic
├── js/input.js               # Keyboard, Tizen remote, and gamepad input
├── js/main.js                # App wiring, audio, UI, and debug overlay
├── tizen_web_project.yaml    # Tizen build project configuration
└── Debug/                    # Generated debug build output
```

## Requirements

- Tizen Studio or the Tizen CLI
- Samsung TV Tizen profile support
- A configured Tizen signing profile for packaging and device install
- Node.js and npm for local development with hot reload

## Run Locally

Install local development dependencies:

```sh
npm install
```

Start the Vite dev server:

```sh
npm run dev
```

Then open the local URL shown by Vite, usually `http://localhost:5173/`. Keyboard controls map to the same key codes used by TV remotes:

- Arrow keys: move the snake
- Enter: start or restart

Xbox-style gamepad controls:

- D-pad or left stick: move the snake
- A: start or restart
- Y: toggle debug mode

See `docs/game-pad.md` for Samsung TV gamepad behavior and the current controller mapping.

The RETURN key path calls the Tizen runtime API, so it only works on a Tizen device or emulator.

Vite is used only for local browser development and hot reload. The TV package is built by the Tizen SDK from the project files listed in `tizen_web_project.yaml`.

## Debug Mode

Debug mode is controlled at runtime. In a browser, add `?debug=1` to the app URL to enable debug overlays. Add `?debug=0` to disable them again.

On an installed TV app, press `0` or the blue color key on the remote to toggle debug mode. The app registers the blue key through the Tizen TV input API.

If you are using an Xbox controller, press `Y` to toggle debug mode. The game reads gamepad input through the Web Gamepad API, so gameplay uses the D-pad or left stick instead of relying on TV key events.

When enabled, recent key presses appear near the bottom of the screen as semi-transparent rounded labels. New key presses are added on the right, and the overlay clears after 2 seconds without input. The setting is saved in `localStorage` under `tizenSnake.debug`.

## Build and Package

Use Tizen Studio, the Tizen Extension, or the Tizen CLI to package the project root. The Tizen package is built from the files listed in `tizen_web_project.yaml`; Vite is not used for the TV artifact.

The generated debug package is written under `Debug/`; this repository currently includes `Debug/TizenDemo.wgt`.

## App Metadata

- App name: `TizenDemo`
- Profile: `tv-samsung`
- Required Tizen version: `2.3`
- Main content: `index.html`
- Orientation: landscape
