import { DebugOverlay } from './debug-overlay.js';
import { InputManager } from './input/input-manager.js';
import { PlayerScene } from './player-scene.js';
import { RomManager } from './rom-manager.js';
import { SaveStateStore } from './save-state-store.js';
import { SelectorScene } from './selector-scene.js';
import { WasmBoy } from './vendor/wasmboy.wasm.esm.js';

var ROM_MANIFEST_URL = 'roms/manifest.json';

var appRootEl, inputManager, romManager, saveStateStore, selectorScene, playerScene, debugOverlay;

function init() {
    appRootEl = document.getElementById('appRoot');
    inputManager = new InputManager({
        swapButtonsForXbox: true
    });

    debugOverlay = new DebugOverlay({
        element: document.getElementById('debugOverlay'),
        inputManager: inputManager,
        isTizenRuntime: isTizenRuntime
    });
    romManager = new RomManager({
        manifestUrl: ROM_MANIFEST_URL
    });
    saveStateStore = new SaveStateStore();

    playerScene = new PlayerScene({
        emulator: WasmBoy,
        saveStateStore: saveStateStore,
        inputManager: inputManager,
        onShowPlayer: showPlayerView,
        onExitToSelector: returnToSelector,
        onLoadFailed: showSelectorView,
        onRomLoaded: markActiveRom
    });
    playerScene.init();

    selectorScene = new SelectorScene({
        romManager: romManager,
        saveStateStore: saveStateStore,
        inputManager: inputManager,
        onSelectRom: loadRom,
        onBack: handleSelectorBack
    });
    selectorScene.init();
    showSelectorView();

    if (!WasmBoy) {
        playerScene.setStatus('WasmBoy failed to load.', true);
        return;
    }

    inputManager.start();

    setupEmulator();
}

async function setupEmulator() {
    var configured = await playerScene.configure();

    if (configured) {
        await showSelectorView();
        playerScene.clearStatus();
    }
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
    return showSelectorView();
}

async function showSelectorView() {
    appRootEl.setAttribute('data-view', 'selector');

    if (playerScene) {
        await playerScene.setActive(false);
    }

    if (selectorScene) {
        await selectorScene.show();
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
