import { InputController } from './input.js';
import { BackgroundScene } from './background.js';

var ROM_MANIFEST_URL = 'roms/manifest.json';
var DEFAULT_ROMS = [
    {
        name: 'Waveform GB',
        path: 'roms/waveform.gb'
    }
];

var appRootEl, backgroundCanvas, backgroundScene, canvas, statusOverlayEl, statusTextEl, romListEl;
var pauseButton, saveButton, loadButton, exitGameButton, inputController;
var emulator;
var configured = false;
var currentRom = null;
var currentSaveStates = [];
var availableRoms = [];
var selectedRomIndex = 0;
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
    backgroundCanvas = document.getElementById('backgroundCanvas');
    canvas = document.getElementById('gameCanvas');
    statusOverlayEl = document.getElementById('statusOverlay');
    statusTextEl = document.getElementById('statusText');
    romListEl = document.getElementById('romList');
    pauseButton = document.getElementById('pauseButton');
    saveButton = document.getElementById('saveButton');
    loadButton = document.getElementById('loadButton');
    exitGameButton = document.getElementById('exitGameButton');
    debugOverlayEl = document.getElementById('debugOverlay');
    debugConfig.enabled = resolveDebugMode();

    backgroundScene = new BackgroundScene(backgroundCanvas);
    backgroundScene.start();

    emulator = window.WasmBoy && window.WasmBoy.WasmBoy;

    if (!emulator) {
        setStatus('WasmBoy failed to load.', true);
        return;
    }

    bindButtons();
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

function bindButtons() {
    pauseButton.addEventListener('click', togglePause);
    saveButton.addEventListener('click', saveState);
    loadButton.addEventListener('click', loadLatestState);
    exitGameButton.addEventListener('click', exitGame);
}

async function setupEmulator() {
    try {
        setStatus('Configuring emulator...');
        await emulator.config({
            headless: false,
            isAudioEnabled: true,
            frameSkip: 0,
            audioBatchProcessing: true,
            timersBatchProcessing: false,
            graphicsBatchProcessing: false,
            tileRendering: true,
            tileCaching: true,
            gameboyFrameRate: 60,
            disablePauseOnHidden: false,
            onPlay: updatePauseButton,
            onPause: updatePauseButton
        }, canvas);
        await emulator.disableDefaultJoypad();
        configured = true;
        await loadRoms();
    } catch (e) {
        console.error('Unable to configure WasmBoy:', e);
        setStatus('Unable to configure emulator.', true);
    }
}

async function loadRoms() {
    var roms = await fetchRomManifest();

    availableRoms = roms;
    selectedRomIndex = 0;
    renderRomList(roms);

    if (roms.length === 0) {
        setStatus('No ROMs found in roms/manifest.json.', true);
        return;
    }

    if (roms.length === 1) {
        romListEl.className = 'is-hidden';
        await loadRom(roms[0]);
        return;
    }

    showSelectorView();
    romListEl.className = '';
    markSelectedRom();
    setStatus('Choose a ROM.');
}

async function fetchRomManifest() {
    var response;
    var manifest;

    try {
        response = await fetch(ROM_MANIFEST_URL, { cache: 'no-store' });
        if (!response.ok) {
            return DEFAULT_ROMS;
        }
        manifest = await response.json();
        if (Array.isArray(manifest)) {
            return normalizeRoms(manifest);
        }
        if (manifest && Array.isArray(manifest.roms)) {
            return normalizeRoms(manifest.roms);
        }
    } catch (e) {
        console.warn('Using default ROM list:', e);
    }

    return DEFAULT_ROMS;
}

function normalizeRoms(roms) {
    return roms.filter(function(rom) {
        return rom && rom.path;
    }).map(function(rom) {
        return {
            name: rom.name || getFileName(rom.path),
            path: rom.path
        };
    });
}

function renderRomList(roms) {
    clearChildren(romListEl);

    roms.forEach(function(rom, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'rom-option';
        button.textContent = rom.name;
        button.addEventListener('click', function() {
            selectedRomIndex = index;
            loadRom(rom);
        });
        romListEl.appendChild(button);
    });
}

async function loadRom(rom) {
    if (!configured) {
        return;
    }

    try {
        setStatus('Loading ' + rom.name + '...');
        showPlayerView();
        statusOverlayEl.className = 'is-visible';
        await emulator.pause();
        await emulator.loadROM(rom.path, { fileName: getFileName(rom.path) });
        currentRom = rom;
        await refreshSaveStateCount();
        await emulator.play();
        setStatus('Playing ' + rom.name + '.');
        statusOverlayEl.className = '';
        markActiveRom(rom);
        updatePauseButton();
        focusGameScreen();
    } catch (e) {
        console.error('Unable to load ROM:', e);
        setStatus('Unable to load ' + rom.name + '.', true);
        statusOverlayEl.className = 'is-visible';
        showSelectorView();
    }
}

function markActiveRom(rom) {
    var buttons = romListEl.querySelectorAll('.rom-option');
    var i;

    for (i = 0; i < buttons.length; i += 1) {
        buttons[i].className = buttons[i].textContent === rom.name ? 'rom-option is-active' : 'rom-option';
    }
}

function navigateRomList(direction) {
    if (!isRomMenuActive()) {
        return false;
    }

    if (direction === 'up' || direction === 'left') {
        selectedRomIndex = selectedRomIndex <= 0 ? availableRoms.length - 1 : selectedRomIndex - 1;
    } else {
        selectedRomIndex = selectedRomIndex >= availableRoms.length - 1 ? 0 : selectedRomIndex + 1;
    }

    markSelectedRom();
    return true;
}

function confirmSelectedRom() {
    if (!isRomMenuActive()) {
        return false;
    }

    loadRom(availableRoms[selectedRomIndex]);
    return true;
}

function isRomMenuActive() {
    return !currentRom && availableRoms.length > 0 && romListEl.className.indexOf('is-hidden') === -1;
}

function markSelectedRom() {
    var buttons = romListEl.querySelectorAll('.rom-option');
    var i;

    for (i = 0; i < buttons.length; i += 1) {
        buttons[i].className = i === selectedRomIndex ? 'rom-option is-selected' : 'rom-option';
    }

    if (buttons[selectedRomIndex]) {
        buttons[selectedRomIndex].focus();
        buttons[selectedRomIndex].scrollIntoView(false);
    }
}

function setJoypadState(state) {
    if (!configured || !emulator || viewMode !== 'player' || !currentRom) {
        return;
    }

    emulator.setJoypadState(state);
}

async function saveState() {
    if (!canUseRunningRom()) {
        return;
    }

    try {
        setStatus('Saving state...');
        await emulator.saveState();
        await emulator.play();
        await refreshSaveStateCount();
        setStatus('Saved state for ' + currentRom.name + '.');
        updatePauseButton();
    } catch (e) {
        console.error('Unable to save state:', e);
        setStatus('Save failed.', true);
    }
}

async function loadLatestState() {
    var saveState;

    if (!canUseRunningRom()) {
        return;
    }

    try {
        await refreshSaveStateCount();
        saveState = currentSaveStates[0];

        if (!saveState) {
            setStatus('No save state for ' + currentRom.name + '.');
            return;
        }

        setStatus('Loading latest state...');
        await emulator.loadState(saveState);
        await emulator.play();
        setStatus('Loaded state from ' + formatDate(saveState.date) + '.');
        updatePauseButton();
    } catch (e) {
        console.error('Unable to load state:', e);
        setStatus('Load failed.', true);
    }
}

async function refreshSaveStateCount() {
    currentSaveStates = await emulator.getSaveStates();
    currentSaveStates.sort(function(a, b) {
        return (b.date || 0) - (a.date || 0);
    });
    loadButton.disabled = currentSaveStates.length === 0;
}

async function togglePause() {
    if (!canUseRunningRom()) {
        return;
    }

    try {
        if (emulator.isPlaying()) {
            await emulator.pause();
            setStatus('Paused ' + currentRom.name + '.');
            statusOverlayEl.textContent = 'Paused';
            statusOverlayEl.className = 'is-visible';
        } else {
            await emulator.play();
            setStatus('Playing ' + currentRom.name + '.');
            statusOverlayEl.className = '';
            focusGameScreen();
        }
        updatePauseButton();
    } catch (e) {
        console.error('Unable to toggle pause:', e);
        setStatus('Pause toggle failed.', true);
    }
}

async function exitGame() {
    if (viewMode !== 'player') {
        return false;
    }

    try {
        await emulator.pause();
        clearJoypadState();
    } catch (e) {
        console.warn('Unable to pause before returning to selector:', e);
    }

    currentRom = null;
    currentSaveStates = [];
    showSelectorView();
    romListEl.className = '';
    statusOverlayEl.className = 'is-visible';
    setStatus('Choose a ROM.');
    markSelectedRom();
    return true;
}

function handleBack() {
    if (viewMode === 'player') {
        exitGame();
        return true;
    }

    if (window.tizen && window.tizen.application) {
        exitApp();
        return true;
    }

    return false;
}

function showSelectorView() {
    viewMode = 'selector';
    appRootEl.setAttribute('data-view', 'selector');
}

function showPlayerView() {
    viewMode = 'player';
    appRootEl.setAttribute('data-view', 'player');
}

function focusGameScreen() {
    window.requestAnimationFrame(function() {
        canvas.focus();
    });

    window.setTimeout(function() {
        canvas.focus();
    }, 80);
}

function clearJoypadState() {
    if (!emulator) {
        return;
    }

    emulator.setJoypadState({
        UP: false,
        RIGHT: false,
        DOWN: false,
        LEFT: false,
        A: false,
        B: false,
        SELECT: false,
        START: false
    });
}

function updatePauseButton() {
    if (!pauseButton || !emulator) {
        return;
    }

    pauseButton.textContent = emulator.isPlaying() ? 'Pause' : 'Resume';
}

function canUseRunningRom() {
    if (!configured || !currentRom || !emulator.isReady()) {
        setStatus('Load a ROM first.');
        return false;
    }

    return true;
}

function setStatus(message, isError) {
    statusTextEl.textContent = message;
    statusTextEl.className = isError ? 'is-error' : '';
    statusOverlayEl.textContent = message;
}

function getFileName(path) {
    var parts = path.split('/');

    return parts[parts.length - 1] || path;
}

function formatDate(timestamp) {
    if (!timestamp) {
        return 'unknown time';
    }

    return new Date(timestamp).toLocaleString();
}

function clearChildren(el) {
    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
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
