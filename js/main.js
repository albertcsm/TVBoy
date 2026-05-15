import { InputController } from './input.js';
import { PlayerScene } from './player-scene.js';
import { SelectorScene } from './selector-scene.js';
import { WasmBoy } from './vendor/wasmboy.wasm.esm.js';

var ROM_MANIFEST_URL = 'roms/manifest.json';

var appRootEl, inputController, selectorScene, playerScene;
var viewMode = 'selector';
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
        onSelectRom: loadRom
    });
    selectorScene.init();

    if (!WasmBoy) {
        playerScene.setStatus('WasmBoy failed to load.', true);
        return;
    }

    inputController = new InputController({
        onJoypadState: setJoypadState,
        onSave: saveState,
        onLoad: loadLatestState,
        onPauseToggle: togglePause,
        onNavigateRom: navigateRomList,
        onConfirmRom: confirmSelectedRom,
        onBack: handleBack,
        onDebugToggle: toggleDebugMode,
        onDebugKey: recordDebugKeyPress,
        onGamepadInput: recordDebugGamepadInput
    });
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

function navigateRomList(direction) {
    if (viewMode !== 'selector') {
        return false;
    }

    return selectorScene.navigate(direction);
}

function confirmSelectedRom() {
    if (viewMode !== 'selector') {
        return false;
    }

    return selectorScene.confirmSelectedRom();
}

function setJoypadState(state) {
    if (viewMode !== 'player') {
        return;
    }

    playerScene.setJoypadState(state);
}

function saveState() {
    playerScene.saveState();
}

function loadLatestState() {
    playerScene.loadLatestState();
}

function togglePause() {
    playerScene.togglePause();
}

function handleBack() {
    if (viewMode === 'player') {
        playerScene.exitGame();
        return true;
    }

    if (window.tizen && window.tizen.application) {
        exitApp();
        return true;
    }

    return false;
}

function returnToSelector() {
    showSelectorView();
    selectorScene.showRail();
    selectorScene.markSelectedRom();
}

function showSelectorView() {
    viewMode = 'selector';
    appRootEl.setAttribute('data-view', 'selector');
}

function showPlayerView() {
    viewMode = 'player';
    appRootEl.setAttribute('data-view', 'player');
}

function exitApp() {
    if (window.tizen && window.tizen.application) {
        window.tizen.application.getCurrentApplication().exit();
    }
}

function resolveDebugMode() {
    var queryValue = getQueryParam('debug');

    if (queryValue === '1' || queryValue === 'true') {
        setStoredDebugMode('1');
        return true;
    }

    if (queryValue === '0' || queryValue === 'false') {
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
    setStoredDebugMode(debugConfig.enabled ? '1' : '0');

    if (debugConfig.enabled) {
        addDebugChip('DEBUG ON');
        scheduleDebugClear();
    } else {
        clearDebugKeyPresses();
    }
}

function recordDebugKeyPress(e) {
    if (!debugConfig.enabled || !debugOverlayEl) {
        return;
    }

    addDebugChip(getDebugKeyLabel(e));
    scheduleDebugClear();
}

function recordDebugGamepadInput(label) {
    if (!debugConfig.enabled || !debugOverlayEl) {
        return;
    }

    addDebugChip('PAD ' + label);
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

function getDebugKeyLabel(e) {
    var names = {
        8: 'BACKSPACE',
        13: 'CENTER/OK',
        16: 'SHIFT',
        32: 'SPACE',
        37: 'LEFT',
        38: 'UP',
        39: 'RIGHT',
        40: 'DOWN',
        48: '0',
        76: 'L',
        80: 'P',
        83: 'S',
        88: 'X',
        90: 'Z',
        96: 'NUMPAD 0',
        404: 'GREEN',
        405: 'YELLOW',
        406: 'BLUE',
        10009: 'RETURN',
        10252: 'PLAY/PAUSE'
    };
    var name = names[e.keyCode] || e.key || 'KEY';

    return name + ' ' + e.keyCode;
}

window.onload = init;
