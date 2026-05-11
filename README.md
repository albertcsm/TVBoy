# TizenDemo

TizenDemo is a Samsung TV Tizen web app that implements a Snake game for remote-control input. The game runs in a canvas, tracks score, plays simple Web Audio effects, and exits through the TV remote RETURN key.

## Features

- 20x20 Snake board rendered on an HTML canvas
- Remote arrow controls for movement
- CENTER/OK to start or restart
- RETURN key support for exiting the Tizen application
- Score display and game-over messaging
- Simple start, eat, and game-over sounds through Web Audio

## Project Structure

```text
.
├── config.xml                # Tizen widget manifest
├── css/style.css             # App styling
├── index.html                # Main page
├── js/main.js                # Game logic and remote key handling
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

The RETURN key path calls the Tizen runtime API, so it only works on a Tizen device or emulator.

## Build and Package

Use Tizen Studio or the Tizen CLI from the project root. The project configuration is in `tizen_web_project.yaml`, and the widget manifest is `config.xml`.

The generated debug package is written under `Debug/`; this repository currently includes `Debug/TizenDemo.wgt`.

## App Metadata

- App name: `TizenDemo`
- Profile: `tv-samsung`
- Required Tizen version: `2.3`
- Main content: `index.html`
- Orientation: landscape
