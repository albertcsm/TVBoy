import { InputAction } from './input/input-manager.js';

var EXIT_PROMPT_ACTION = Object.freeze({
    EXIT: 'exit',
    CANCEL: 'cancel',
    RESTART: 'restart'
});

var EXIT_PROMPT_OPTIONS = [
    { label: 'Exit to ROM selection', action: EXIT_PROMPT_ACTION.EXIT },
    { label: 'Cancel', action: EXIT_PROMPT_ACTION.CANCEL },
    { label: 'Restart', action: EXIT_PROMPT_ACTION.RESTART }
];
var SCREENSHOT_WIDTH = 160;
var SCREENSHOT_HEIGHT = 144;
var NORMAL_SPEED = 1;
var SLOW_MOTION_SPEED = 0.5;
var FAST_FORWARD_SPEED = 2;

export class PlayerScene {
    constructor(options) {
        this.emulator = options.emulator;
        this.saveStateStore = options.saveStateStore;
        this.onShowPlayer = options.onShowPlayer;
        this.onExitToSelector = options.onExitToSelector;
        this.onLoadFailed = options.onLoadFailed;
        this.onRomLoaded = options.onRomLoaded;
        this.canvas = null;
        this.statusOverlayEl = null;
        this.exitPromptEl = null;
        this.exitPromptListEl = null;
        this.exitPromptOptionButtons = [];
        this.configured = false;
        this.currentRom = null;
        this.currentSaveStates = [];
        this.active = false;
        this.saveStatePromise = null;
        this.exitPromptVisible = false;
        this.exitPromptSelectionIndex = 0;
        this.wasPlayingBeforePrompt = false;
        this.handlingPromptAction = false;
        this.slowMotionActive = false;
        this.fastForwardActive = false;

        this._bindInput(options.inputManager);
    }

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.statusOverlayEl = document.getElementById('statusOverlay');
        this.exitPromptEl = document.getElementById('exitPrompt');
        this.exitPromptListEl = document.getElementById('exitPromptOptions');

        this._renderExitPrompt();
    }

    async setActive(active) {
        if (this.active === active) {
            return;
        }

        if (!active) {
            this.active = false;
            this._setPlaybackSpeedState(false, false);
            this._hideExitPrompt(false);
            await this._autoSaveState();
            if (this.currentRom && this.emulator && this.emulator.isReady()) {
                await this.emulator.pause();
            }
            return;
        }

        this.active = active;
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
                disablePauseOnHidden: false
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
            this._hideExitPrompt(false);
            await this.emulator.pause();
            await this.emulator.loadROM(rom.path, { fileName: getFileName(rom.path) });
            await this.emulator.disableDefaultJoypad();
            this.currentRom = rom;
            await this._refreshSaveStateCount();
            await this._loadLatestState({
                auto: true,
                resumeAfterLoad: false
            });
            await this.emulator.play();
            this.setStatus('Playing ' + rom.name + '.');
            this.statusOverlayEl.className = '';
            this._focusGameScreen();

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

    setStatus(message, isError) {
        this.statusOverlayEl.textContent = message;
    }

    clearStatus() {
        this.setStatus('');
    }

    _bindInput(inputManager) {
        inputManager.on('statechange', this._handleInputStateChange.bind(this));
        inputManager.on('actionpress', this._handleActionPress.bind(this));
    }

    _handleInputStateChange(e) {
        if (!this.active || this.exitPromptVisible) {
            return;
        }

        this._setPlaybackSpeedState(!!e.state[InputAction.FAST_FORWARD], !!e.state[InputAction.SLOW_MOTION]);
        this._setJoypadState(this._createJoypadState(e.state));
    }

    _createJoypadState(state) {
        state = state || {};

        return {
            UP: !!state[InputAction.UP],
            RIGHT: !!state[InputAction.RIGHT],
            DOWN: !!state[InputAction.DOWN],
            LEFT: !!state[InputAction.LEFT],
            A: !!state[InputAction.PRIMARY],
            B: !!state[InputAction.SECONDARY],
            SELECT: false,
            START: !!state[InputAction.START]
        };
    }

    _handleActionPress(e) {
        if (!this.active) {
            return;
        }

        if (this.exitPromptVisible) {
            this._handleExitPromptAction(e.action);
            return;
        }

        if (e.action === InputAction.BACK) {
            this._showExitPrompt();
            return;
        }

        if (e.action === InputAction.SAVE_STATE) {
            this._saveState();
            return;
        }

        if (e.action === InputAction.LOAD_STATE) {
            this._loadLatestState();
            return;
        }

        if (e.action === InputAction.PAUSE) {
            this._togglePause();
        }
    }

    _setJoypadState(state) {
        if (!this.configured || !this.emulator || !this.currentRom) {
            return;
        }

        this.emulator.setJoypadState(state);
    }


    async _saveState() {
        return this._saveCurrentState({
            resumeAfterSave: true,
            showStatus: true
        });
    }

    async _autoSaveState() {
        return this._saveCurrentState({
            resumeAfterSave: false,
            showStatus: false
        });
    }

    async _saveCurrentState(options) {
        var saveState;

        options = options || {};

        if (!this._canUseRunningRom(options.showStatus !== false)) {
            return;
        }

        if (this.saveStatePromise) {
            return this.saveStatePromise;
        }

        this.saveStatePromise = this._persistCurrentState(options);

        try {
            saveState = await this.saveStatePromise;
        } finally {
            this.saveStatePromise = null;
        }

        return saveState;
    }

    async _persistCurrentState(options) {
        var saveState;
        var screenshotImage;

        try {
            if (options.showStatus !== false) {
                this.setStatus('Saving state...');
            }

            screenshotImage = this._captureGameScreenshotImage();
            saveState = await this.emulator.saveState();
            await this.saveStateStore.save(this.currentRom, saveState, {
                screenshotImage: screenshotImage
            });

            if (options.resumeAfterSave) {
                await this.emulator.play();
            }

            await this._refreshSaveStateCount();
            if (options.showStatus !== false) {
                this.setStatus('Saved state for ' + this.currentRom.name + '.');
            }
            return saveState;
        } catch (e) {
            console.error('Unable to save state:', e);
            if (options.showStatus !== false) {
                this.setStatus('Save failed.', true);
            }
        }
    }

    _captureGameScreenshotImage() {
        var captureCanvas;
        var context;

        if (!this.canvas || !this.canvas.width || !this.canvas.height) {
            return null;
        }

        try {
            captureCanvas = document.createElement('canvas');
            captureCanvas.width = SCREENSHOT_WIDTH;
            captureCanvas.height = SCREENSHOT_HEIGHT;
            context = captureCanvas.getContext('2d');
            if (!context) {
                return null;
            }
            context.imageSmoothingEnabled = false;
            context.drawImage(this.canvas, 0, 0, SCREENSHOT_WIDTH, SCREENSHOT_HEIGHT);

            return captureCanvas;
        } catch (e) {
            console.warn('Unable to capture save state screenshot:', e);
            return null;
        }
    }

    async _loadLatestState(options) {
        var saveState;

        options = options || {};

        try {
            if (!this._canUseRunningRom(!options.auto)) {
                return false;
            }

            await this._refreshSaveStateCount();
            saveState = this.currentSaveStates[0];

            if (!saveState) {
                if (!options.auto) {
                    this.setStatus('No save state for ' + this.currentRom.name + '.');
                }
                return false;
            }

            if (!options.auto) {
                this.setStatus('Loading latest state...');
            }
            await this.emulator.loadState(saveState);
            if (options.resumeAfterLoad !== false) {
                await this.emulator.play();
            }
            if (!options.auto) {
                this.setStatus('Loaded state from ' + formatDate(saveState.date) + '.');
            }
            return true;
        } catch (e) {
            console.error('Unable to load state:', e);
            if (!options.auto) {
                this.setStatus('Load failed.', true);
            }
            return false;
        }
    }

    async _refreshSaveStateCount() {
        var saveState;

        if (!this.currentRom) {
            this.currentSaveStates = [];
            return;
        }

        saveState = await this.saveStateStore.getLatest(this.currentRom);
        this.currentSaveStates = saveState ? [saveState] : [];
    }

    async _togglePause() {
        if (!this._canUseRunningRom()) {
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
                this._focusGameScreen();
            }
        } catch (e) {
            console.error('Unable to toggle pause:', e);
            this.setStatus('Pause toggle failed.', true);
        }
    }

    async _exitGame() {
        if (!this.currentRom) {
            return false;
        }

        try {
            this._hideExitPrompt(false);
            await this.setActive(false);
            this._clearJoypadState();
        } catch (e) {
            console.warn('Unable to save before returning to selector:', e);
        }

        this.currentRom = null;
        this.currentSaveStates = [];
        this.statusOverlayEl.className = 'is-visible';
        this.clearStatus();

        if (this.onExitToSelector) {
            await this.onExitToSelector();
        }

        return true;
    }

    _renderExitPrompt() {
        var self = this;

        if (!this.exitPromptListEl) {
            return;
        }

        clearChildren(this.exitPromptListEl);
        this.exitPromptOptionButtons = EXIT_PROMPT_OPTIONS.map(function(option, index) {
            var button = document.createElement('button');

            button.type = 'button';
            button.className = 'exit-prompt-option';
            button.textContent = option.label;
            button.setAttribute('role', 'option');
            button.addEventListener('click', function() {
                self.exitPromptSelectionIndex = index;
                self._markExitPromptSelection();
                self._executeExitPromptSelection();
            });
            self.exitPromptListEl.appendChild(button);

            return button;
        });
    }

    async _showExitPrompt() {
        if (!this._canUseRunningRom(false) || this.exitPromptVisible) {
            return;
        }

        this.exitPromptVisible = true;
        this.exitPromptSelectionIndex = 0;
        this.wasPlayingBeforePrompt = this.emulator.isPlaying();
        this._setPlaybackSpeedState(false, false);
        this._clearJoypadState();

        if (this.wasPlayingBeforePrompt) {
            await this.emulator.pause();
        }

        this.exitPromptEl.className = 'exit-prompt is-visible';
        this.exitPromptEl.setAttribute('aria-hidden', 'false');
        this._markExitPromptSelection();
    }

    async _hideExitPrompt(resumeGame) {
        if (!this.exitPromptVisible) {
            return;
        }

        this.exitPromptVisible = false;
        this.exitPromptEl.className = 'exit-prompt';
        this.exitPromptEl.setAttribute('aria-hidden', 'true');

        if (resumeGame && this.wasPlayingBeforePrompt && this._canUseRunningRom(false)) {
            await this.emulator.play();
            this._focusGameScreen();
        }

        this.wasPlayingBeforePrompt = false;
    }

    _handleExitPromptAction(action) {
        if (action === InputAction.UP) {
            this._moveExitPromptSelection(-1);
            return;
        }

        if (action === InputAction.DOWN) {
            this._moveExitPromptSelection(1);
            return;
        }

        if (action === InputAction.BACK) {
            this._hideExitPrompt(true);
            return;
        }

        if (action === InputAction.START || action === InputAction.PRIMARY || action === InputAction.SECONDARY) {
            this._executeExitPromptSelection();
        }
    }

    _moveExitPromptSelection(delta) {
        var optionCount = EXIT_PROMPT_OPTIONS.length;

        this.exitPromptSelectionIndex = (this.exitPromptSelectionIndex + delta + optionCount) % optionCount;
        this._markExitPromptSelection();
    }

    _markExitPromptSelection() {
        var i;

        for (i = 0; i < this.exitPromptOptionButtons.length; i += 1) {
            this.exitPromptOptionButtons[i].className = 'exit-prompt-option' + (i === this.exitPromptSelectionIndex ? ' is-selected' : '');
            this.exitPromptOptionButtons[i].setAttribute('aria-selected', i === this.exitPromptSelectionIndex ? 'true' : 'false');
        }

        if (this.exitPromptOptionButtons[this.exitPromptSelectionIndex]) {
            this.exitPromptOptionButtons[this.exitPromptSelectionIndex].focus();
        }
    }

    async _executeExitPromptSelection() {
        var option;

        if (this.handlingPromptAction) {
            return;
        }

        option = EXIT_PROMPT_OPTIONS[this.exitPromptSelectionIndex];
        if (!option) {
            return;
        }

        this.handlingPromptAction = true;
        try {
            if (option.action === EXIT_PROMPT_ACTION.EXIT) {
                await this._exitGame();
                return;
            }

            if (option.action === EXIT_PROMPT_ACTION.CANCEL) {
                await this._hideExitPrompt(true);
                return;
            }

            if (option.action === EXIT_PROMPT_ACTION.RESTART) {
                await this._restartCurrentRom();
            }
        } finally {
            this.handlingPromptAction = false;
        }
    }

    async _restartCurrentRom() {
        var rom = this.currentRom;

        if (!rom) {
            return;
        }

        await this._hideExitPrompt(false);
        this._setPlaybackSpeedState(false, false);
        await this.emulator.pause();
        this.currentSaveStates = [];
        await this.emulator.loadROM(rom.path, { fileName: getFileName(rom.path) });
        await this.emulator.disableDefaultJoypad();
        await this._refreshSaveStateCount();
        await this.emulator.play();
        this.setStatus('Restarted ' + rom.name + '.');
        this.statusOverlayEl.className = '';
        this._focusGameScreen();
    }

    _focusGameScreen() {
        var canvas = this.canvas;

        window.requestAnimationFrame(function() {
            canvas.focus();
        });

        window.setTimeout(function() {
            canvas.focus();
        }, 80);
    }

    _clearJoypadState() {
        if (!this.emulator) {
            return;
        }

        this.emulator.setJoypadState(this._createJoypadState());
    }

    _setPlaybackSpeedState(fastForwardActive, slowMotionActive) {
        if (this.fastForwardActive === fastForwardActive && this.slowMotionActive === slowMotionActive) {
            return;
        }

        this.fastForwardActive = fastForwardActive;
        this.slowMotionActive = slowMotionActive;
        this._applyEmulatorSpeed();
    }

    _applyEmulatorSpeed() {
        if (!this.emulator || !this.configured) {
            return;
        }

        try {
            this.emulator.setSpeed(this._getEmulatorSpeed());
        } catch (e) {
            console.warn('Unable to update emulator speed:', e);
        }
    }

    _getEmulatorSpeed() {
        if (this.fastForwardActive) {
            return FAST_FORWARD_SPEED;
        }

        if (this.slowMotionActive) {
            return SLOW_MOTION_SPEED;
        }

        return NORMAL_SPEED;
    }

    _canUseRunningRom(showStatus) {
        if (!this.configured || !this.currentRom || !this.emulator.isReady()) {
            if (showStatus !== false) {
                this.setStatus('Load a ROM first.');
            }
            return false;
        }

        return true;
    }

}

function clearChildren(element) {
    while (element.firstChild) {
        element.removeChild(element.firstChild);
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
