import { GamepadButton, InputControl, KeyboardKey, RemoteButton } from './input.js';

export class PlayerScene {
    constructor(options) {
        this.emulator = options.emulator;
        this.onShowPlayer = options.onShowPlayer;
        this.onExitToSelector = options.onExitToSelector;
        this.onLoadFailed = options.onLoadFailed;
        this.onRomLoaded = options.onRomLoaded;
        this.canvas = null;
        this.statusOverlayEl = null;
        this.pauseButton = null;
        this.saveButton = null;
        this.loadButton = null;
        this.exitGameButton = null;
        this.configured = false;
        this.currentRom = null;
        this.currentSaveStates = [];
        this.active = false;
        this.joypadState = {
            UP: false, RIGHT: false, DOWN: false, LEFT: false,
            A: false, B: false, SELECT: false, START: false
        };
    }

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.statusOverlayEl = document.getElementById('statusOverlay');
        this.pauseButton = document.getElementById('pauseButton');
        this.saveButton = document.getElementById('saveButton');
        this.loadButton = document.getElementById('loadButton');
        this.exitGameButton = document.getElementById('exitGameButton');

        this.pauseButton.addEventListener('click', this.togglePause.bind(this));
        this.saveButton.addEventListener('click', this.saveState.bind(this));
        this.loadButton.addEventListener('click', this.loadLatestState.bind(this));
        this.exitGameButton.addEventListener('click', this.exitGame.bind(this));
    }

    bindInput(inputController) {
        inputController.on('controlpress', this.handleControlPress.bind(this));
        inputController.on('controlrelease', this.handleControlRelease.bind(this));
        inputController.on('inputpress', this.handleInputPress.bind(this));
    }

    setActive(active) {
        this.active = active;
    }

    handleControlPress(e) {
        if (!this.active) {
            return;
        }

        this.applyControlToJoypad(e, true);
    }

    handleControlRelease(e) {
        if (!this.active) {
            return;
        }

        this.applyControlToJoypad(e, false);
    }

    applyControlToJoypad(e, pressed) {
        if (e.keyboardKey === KeyboardKey.ENTER) {
            this.joypadState.START = pressed;
            this.setJoypadState(this.joypadState);
            return;
        }

        var controlToJoypad = {
            [InputControl.UP]: 'UP',
            [InputControl.RIGHT]: 'RIGHT',
            [InputControl.DOWN]: 'DOWN',
            [InputControl.LEFT]: 'LEFT',
            [InputControl.PRIMARY]: 'A',
            [InputControl.SECONDARY]: 'B',
            [InputControl.START]: 'START'
        };
        var key = controlToJoypad[e.control];

        if (!key) {
            return;
        }

        this.joypadState[key] = pressed;
        this.setJoypadState(this.joypadState);
    }

    handleInputPress(e) {
        if (!this.active) {
            return;
        }

        if (e.control === InputControl.BACK) {
            this.exitGame();
            return;
        }

        if (this.isSaveInput(e)) {
            this.saveState();
            return;
        }

        if (this.isLoadInput(e)) {
            this.loadLatestState();
            return;
        }

        if (this.isPauseInput(e)) {
            this.togglePause();
        }
    }

    isSaveInput(e) {
        return e.keyboardKey === KeyboardKey.KEY_S ||
            e.remoteButton === RemoteButton.GREEN ||
            e.gamepadButton === GamepadButton.X;
    }

    isLoadInput(e) {
        return e.keyboardKey === KeyboardKey.KEY_L ||
            e.remoteButton === RemoteButton.YELLOW ||
            e.gamepadButton === GamepadButton.Y;
    }

    isPauseInput(e) {
        return e.keyboardKey === KeyboardKey.KEY_P ||
            e.remoteButton === RemoteButton.PLAY_PAUSE ||
            e.gamepadButton === GamepadButton.LEFT_TRIGGER;
    }

    async configure() {
        try {
            this.setStatus('Configuring emulator...');
            await this.emulator.config({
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
                onPlay: this.updatePauseButton.bind(this),
                onPause: this.updatePauseButton.bind(this)
            }, this.canvas);
            await this.emulator.disableDefaultJoypad();
            this.configured = true;
            return true;
        } catch (e) {
            console.error('Unable to configure WasmBoy:', e);
            this.setStatus('Unable to configure emulator.', true);
            return false;
        }
    }

    async loadRom(rom) {
        if (!this.configured) {
            return;
        }

        try {
            this.setStatus('Loading ' + rom.name + '...');
            this.onShowPlayer();
            this.statusOverlayEl.className = 'is-visible';
            await this.emulator.pause();
            await this.emulator.loadROM(rom.path, { fileName: getFileName(rom.path) });
            await this.emulator.disableDefaultJoypad();
            this.currentRom = rom;
            await this.refreshSaveStateCount();
            await this.emulator.play();
            this.setStatus('Playing ' + rom.name + '.');
            this.statusOverlayEl.className = '';
            this.updatePauseButton();
            this.focusGameScreen();

            if (this.onRomLoaded) {
                this.onRomLoaded(rom);
            }
        } catch (e) {
            console.error('Unable to load ROM:', e);
            this.setStatus('Unable to load ' + rom.name + '.', true);
            this.statusOverlayEl.className = 'is-visible';

            if (this.onLoadFailed) {
                this.onLoadFailed();
            }
        }
    }

    setJoypadState(state) {
        if (!this.configured || !this.emulator || !this.currentRom) {
            return;
        }

        this.emulator.setJoypadState(state);
    }


    async saveState() {
        if (!this.canUseRunningRom()) {
            return;
        }

        try {
            this.setStatus('Saving state...');
            await this.emulator.saveState();
            await this.emulator.play();
            await this.refreshSaveStateCount();
            this.setStatus('Saved state for ' + this.currentRom.name + '.');
            this.updatePauseButton();
        } catch (e) {
            console.error('Unable to save state:', e);
            this.setStatus('Save failed.', true);
        }
    }

    async loadLatestState() {
        var saveState;

        if (!this.canUseRunningRom()) {
            return;
        }

        try {
            await this.refreshSaveStateCount();
            saveState = this.currentSaveStates[0];

            if (!saveState) {
                this.setStatus('No save state for ' + this.currentRom.name + '.');
                return;
            }

            this.setStatus('Loading latest state...');
            await this.emulator.loadState(saveState);
            await this.emulator.play();
            this.setStatus('Loaded state from ' + formatDate(saveState.date) + '.');
            this.updatePauseButton();
        } catch (e) {
            console.error('Unable to load state:', e);
            this.setStatus('Load failed.', true);
        }
    }

    async refreshSaveStateCount() {
        this.currentSaveStates = await this.emulator.getSaveStates();
        this.currentSaveStates.sort(function(a, b) {
            return (b.date || 0) - (a.date || 0);
        });
        this.loadButton.disabled = this.currentSaveStates.length === 0;
    }

    async togglePause() {
        if (!this.canUseRunningRom()) {
            return;
        }

        try {
            if (this.emulator.isPlaying()) {
                await this.emulator.pause();
                this.setStatus('Paused ' + this.currentRom.name + '.');
                this.statusOverlayEl.textContent = 'Paused';
                this.statusOverlayEl.className = 'is-visible';
            } else {
                await this.emulator.play();
                this.setStatus('Playing ' + this.currentRom.name + '.');
                this.statusOverlayEl.className = '';
                this.focusGameScreen();
            }
            this.updatePauseButton();
        } catch (e) {
            console.error('Unable to toggle pause:', e);
            this.setStatus('Pause toggle failed.', true);
        }
    }

    async exitGame() {
        if (!this.currentRom) {
            return false;
        }

        try {
            await this.emulator.pause();
            this.clearJoypadState();
        } catch (e) {
            console.warn('Unable to pause before returning to selector:', e);
        }

        this.currentRom = null;
        this.currentSaveStates = [];
        this.statusOverlayEl.className = 'is-visible';
        this.clearStatus();

        if (this.onExitToSelector) {
            this.onExitToSelector();
        }

        return true;
    }

    setStatus(message, isError) {
        this.statusOverlayEl.textContent = message;
    }

    clearStatus() {
        this.setStatus('');
    }

    hasRunningRom() {
        return !!this.currentRom;
    }

    focusGameScreen() {
        var canvas = this.canvas;

        window.requestAnimationFrame(function() {
            canvas.focus();
        });

        window.setTimeout(function() {
            canvas.focus();
        }, 80);
    }

    clearJoypadState() {
        if (!this.emulator) {
            return;
        }

        var key;
        for (key in this.joypadState) {
            if (Object.prototype.hasOwnProperty.call(this.joypadState, key)) {
                this.joypadState[key] = false;
            }
        }

        this.emulator.setJoypadState(this.joypadState);
    }

    updatePauseButton() {
        if (!this.pauseButton || !this.emulator) {
            return;
        }

        this.pauseButton.textContent = this.emulator.isPlaying() ? 'Pause' : 'Resume';
    }

    canUseRunningRom() {
        if (!this.configured || !this.currentRom || !this.emulator.isReady()) {
            this.setStatus('Load a ROM first.');
            return false;
        }

        return true;
    }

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
