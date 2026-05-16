import { GamepadButton, InputController, KeyboardKey, RemoteButton } from './input.js';
import { PlayerScene } from './player-scene.js';
import { SelectorScene } from './selector-scene.js';
import { WasmBoy } from './vendor/wasmboy.wasm.esm.js';

var ROM_MANIFEST_URL = 'roms/manifest.json';

var appRootEl, inputController, selectorScene, playerScene;
var debugConfig = {
    enabled: false,
    maxRecentKeys: 8,
    idleClearMs: 2000,
    storageKey: 'tizenGameBoy.debug'
};
var debugOverlayEl;
var debugClearTimerId = null;

function init() {
    appRootEl = document.getElementById('appRoot');
    debugOverlayEl = document.getElementById('debugOverlay');
    debugConfig.enabled = resolveDebugMode();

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

    inputController = new InputController({
        swapButtonsForXbox: true
    });
    selectorScene.bindInput(inputController);
    playerScene.bindInput(inputController);
    bindGlobalInput(inputController);
    inputController.start();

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

function resolveDebugMode() {
    var queryValue = getQueryParam('debug');

    if (queryValue === '1' || queryValue === 'true') {
        if (isTizenRuntime()) {
            setStoredDebugMode('1');
        }
        return true;
    }

    if (queryValue === '0' || queryValue === 'false') {
        if (isTizenRuntime()) {
            setStoredDebugMode('0');
        }
        return false;
    }

    if (!isTizenRuntime()) {
        setStoredDebugMode('0');
        return false;
    }

    return getStoredDebugMode() === '1';
}

function getQueryParam(name) {
    var query = window.location.search ? window.location.search.substring(1) : '';
    var pairs = query ? query.split('&') : [];
    var i;

    for (i = 0; i < pairs.length; i += 1) {
        var parts = pairs[i].split('=');
        var key = decodeURIComponent(parts[0] || '');
        if (key === name) {
            return decodeURIComponent((parts[1] || '').replace(/\+/g, ' ')).toLowerCase();
        }
    }

    return null;
}

function getStoredDebugMode() {
    try {
        return window.localStorage.getItem(debugConfig.storageKey);
    } catch (e) {
        return null;
    }
}

function setStoredDebugMode(value) {
    try {
        window.localStorage.setItem(debugConfig.storageKey, value);
    } catch (e) {
        console.warn('Unable to persist debug mode:', e);
    }
}

function toggleDebugMode() {
    debugConfig.enabled = !debugConfig.enabled;
    if (isTizenRuntime()) {
        setStoredDebugMode(debugConfig.enabled ? '1' : '0');
    }

    if (debugConfig.enabled) {
        addDebugChip('DEBUG ON');
        scheduleDebugClear();
    } else {
        clearDebugKeyPresses();
    }
}

function bindGlobalInput(inputController) {
    inputController.on('rawinput', handleGlobalInput);
    inputController.on('inputpress', handleGlobalInputPress);
}

function handleGlobalInput(e) {
    recordDebugInput(e);
}

function handleGlobalInputPress(e) {
    if (isDebugInput(e) && isTizenRuntime()) {
        toggleDebugMode();
    }
}

function isDebugInput(e) {
    return e.keyboardKey === KeyboardKey.DIGIT_0 ||
        e.keyboardKey === KeyboardKey.NUMPAD_0 ||
        e.remoteButton === RemoteButton.BLUE ||
        e.gamepadButton === GamepadButton.RIGHT_TRIGGER;
}

function recordDebugInput(e) {
    if (!debugConfig.enabled || !debugOverlayEl) {
        return;
    }

    addDebugChip(getDebugInputLabel(e));
    scheduleDebugClear();
}

function addDebugChip(label) {
    if (!debugOverlayEl) {
        return;
    }

    var chip = document.createElement('div');
    chip.className = 'debug-key-chip';
    chip.textContent = label;
    debugOverlayEl.appendChild(chip);
    debugOverlayEl.className = 'debug-overlay is-active';

    while (debugOverlayEl.childNodes.length > debugConfig.maxRecentKeys) {
        debugOverlayEl.removeChild(debugOverlayEl.firstChild);
    }
}

function scheduleDebugClear() {
    if (debugClearTimerId) {
        clearTimeout(debugClearTimerId);
    }

    debugClearTimerId = setTimeout(clearDebugKeyPresses, debugConfig.idleClearMs);
}

function clearDebugKeyPresses() {
    if (!debugOverlayEl) {
        return;
    }

    while (debugOverlayEl.firstChild) {
        debugOverlayEl.removeChild(debugOverlayEl.firstChild);
    }

    debugOverlayEl.className = 'debug-overlay';
    debugClearTimerId = null;
}

function getDebugInputLabel(e) {
    if (e.source === 'gamepad') {
        return 'PAD ' + e.gamepadButtonLabel;
    }

    if (e.remoteButton) {
        return 'REMOTE ' + formatEnumLabel(e.remoteButton);
    }

    if (e.keyboardKey) {
        return formatEnumLabel(e.keyboardKey);
    }

    return e.key || 'KEY';
}

function formatEnumLabel(value) {
    return value.replace(/_/g, ' ').toUpperCase();
}

window.onload = init;
