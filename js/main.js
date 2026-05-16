import { DebugOverlay } from './debug-overlay.js';
import { InputManager } from './input/input-manager.js';
import { PlayerScene } from './player-scene.js';
import { SelectorScene } from './selector-scene.js';
import { WasmBoy } from './vendor/wasmboy.wasm.esm.js';

var ROM_MANIFEST_URL = 'roms/manifest.json';

var appRootEl, inputManager, selectorScene, playerScene, debugOverlay;

function init() {
    appRootEl = document.getElementById('appRoot');
    debugOverlay = new DebugOverlay({
        element: document.getElementById('debugOverlay'),
        isTizenRuntime: isTizenRuntime
    });

    playerScene = new PlayerScene({
        emulator: WasmBoy,
        onShowPlayer: showPlayerView,
        onExitToSelector: returnToSelector,
        onLoadFailed: showSelectorView,
        onRomLoaded: markActiveRom
    });
    playerScene.init();

    selectorScene = new SelectorScene({
        romManifestUrl: ROM_MANIFEST_URL,
        onSelectRom: loadRom,
        onBack: handleSelectorBack
    });
    selectorScene.init();
    showSelectorView();

    if (!WasmBoy) {
        playerScene.setStatus('WasmBoy failed to load.', true);
        return;
    }

    inputManager = new InputManager({
        swapButtonsForXbox: true
    });
    selectorScene.bindInput(inputManager);
    playerScene.bindInput(inputManager);
    debugOverlay.bindInput(inputManager);
    inputManager.start();

    setupEmulator();
}

async function setupEmulator() {
    var configured = await playerScene.configure();

    if (configured) {
        await loadRoms();
    }
}

async function loadRoms() {
    var roms = await selectorScene.loadRoms();

    if (roms.length === 0) {
        playerScene.setStatus('No ROMs found in roms/manifest.json.', true);
        return;
    }

    if (roms.length === 1) {
        selectorScene.hideRail();
        await playerScene.loadRom(roms[0]);
        return;
    }

    showSelectorView();
    selectorScene.showRail();
    selectorScene.markSelectedRom();
    playerScene.clearStatus();
}

function loadRom(rom) {
    return playerScene.loadRom(rom);
}

function markActiveRom(rom) {
    selectorScene.markActiveRom(rom);
}

function handleSelectorBack() {
    if (isTizenRuntime()) {
        exitApp();
    }
}

function returnToSelector() {
    showSelectorView();
    selectorScene.showRail();
    selectorScene.markSelectedRom();
}

function showSelectorView() {
    appRootEl.setAttribute('data-view', 'selector');

    if (selectorScene) {
        selectorScene.setActive(true);
    }

    if (playerScene) {
        playerScene.setActive(false);
    }
}

function showPlayerView() {
    appRootEl.setAttribute('data-view', 'player');

    if (selectorScene) {
        selectorScene.setActive(false);
    }

    if (playerScene) {
        playerScene.setActive(true);
    }
}

function exitApp() {
    if (isTizenRuntime()) {
        window.tizen.application.getCurrentApplication().exit();
    }
}

function isTizenRuntime() {
    return !!(window.tizen && window.tizen.application);
}

window.onload = init;
