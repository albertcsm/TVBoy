export class InputController {
    constructor(options) {
        this.handlers = options || {};
        this.animationFrameId = null;
        this.keyboardState = this.createEmptyJoypadState();
        this.gamepadState = this.createEmptyJoypadState();
        this.joypadState = this.createEmptyJoypadState();
        this.previousButtons = {};
        this.deadzone = 0.45;
        this.keyMap = {
            37: 'LEFT',
            38: 'UP',
            39: 'RIGHT',
            40: 'DOWN',
            13: 'A',
            90: 'A',
            88: 'B',
            16: 'SELECT',
            8: 'SELECT',
            32: 'START'
        };
    }

    start() {
        var self = this;

        document.addEventListener('keydown', function(e) {
            self.handleKeyEvent(e, true);
        });

        document.addEventListener('keyup', function(e) {
            self.handleKeyEvent(e, false);
        });

        this.registerRemoteKeys();
        this.startGamepadPolling();
    }

    handleKeyEvent(e, pressed) {
        var button;

        if (pressed && this.isDebugToggleKey(e)) {
            this.callHandler('onDebugToggle');
            e.preventDefault();
            return;
        }

        if (pressed) {
            this.callHandler('onDebugKey', e);
        }

        if (pressed && e.keyCode === 10009) {
            if (this.callHandler('onBack')) {
                e.preventDefault();
            }
            return;
        }

        if (pressed && (e.keyCode === 404 || e.keyCode === 83)) {
            this.callHandler('onSave');
            e.preventDefault();
            return;
        }

        if (pressed && (e.keyCode === 405 || e.keyCode === 76)) {
            this.callHandler('onLoad');
            e.preventDefault();
            return;
        }

        if (pressed && (e.keyCode === 10252 || e.keyCode === 80)) {
            this.callHandler('onPauseToggle');
            e.preventDefault();
            return;
        }

        if (pressed && this.isNavigationKey(e) && this.callHandler('onNavigateRom', this.getNavigationDirection(e))) {
            e.preventDefault();
            return;
        }

        if (pressed && this.isConfirmKey(e) && this.callHandler('onConfirmRom')) {
            e.preventDefault();
            return;
        }

        button = this.keyMap[e.keyCode];

        if (!button) {
            if (pressed) {
                console.log('Key code : ' + e.keyCode);
            }
            return;
        }

        this.setButton(button, pressed);
        e.preventDefault();
    }

    registerRemoteKeys() {
        if (!window.tizen || !window.tizen.tvinputdevice) {
            return;
        }

        [
            'ColorF1Green',
            'ColorF2Yellow',
            'ColorF3Blue',
            'MediaPlayPause'
        ].forEach(function(keyName) {
            try {
                window.tizen.tvinputdevice.registerKey(keyName);
            } catch (e) {
                console.warn('Unable to register remote key ' + keyName + ':', e);
            }
        });
    }

    startGamepadPolling() {
        var self = this;

        if (!navigator.getGamepads) {
            return;
        }

        this.animationFrameId = window.requestAnimationFrame(function() {
            self.pollGamepads();
        });
    }

    pollGamepads() {
        var self = this;
        var gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        var gamepad = this.getFirstConnectedGamepad(gamepads);

        if (gamepad) {
            this.handleGamepadInput(gamepad);
        } else {
            this.clearGamepadState();
        }

        this.animationFrameId = window.requestAnimationFrame(function() {
            self.pollGamepads();
        });
    }

    getFirstConnectedGamepad(gamepads) {
        var i;

        for (i = 0; i < gamepads.length; i += 1) {
            if (gamepads[i] && gamepads[i].connected) {
                return gamepads[i];
            }
        }

        return null;
    }

    handleGamepadInput(gamepad) {
        var state = this.createEmptyJoypadState();
        var xAxis = gamepad.axes.length > 0 ? gamepad.axes[0] : 0;
        var yAxis = gamepad.axes.length > 1 ? gamepad.axes[1] : 0;

        state.LEFT = this.isGamepadButtonPressed(gamepad, 14) || xAxis < -this.deadzone;
        state.RIGHT = this.isGamepadButtonPressed(gamepad, 15) || xAxis > this.deadzone;
        state.UP = this.isGamepadButtonPressed(gamepad, 12) || yAxis < -this.deadzone;
        state.DOWN = this.isGamepadButtonPressed(gamepad, 13) || yAxis > this.deadzone;
        state.A = this.isGamepadButtonPressed(gamepad, 0);
        state.B = this.isGamepadButtonPressed(gamepad, 1);
        state.SELECT = this.isGamepadButtonPressed(gamepad, 8);
        state.START = this.isGamepadButtonPressed(gamepad, 9);

        if (this.wasGamepadButtonPressed(gamepad, 2)) {
            this.callHandler('onSave');
            this.callHandler('onGamepadInput', 'SAVE');
        }

        if (this.wasGamepadButtonPressed(gamepad, 3)) {
            this.callHandler('onLoad');
            this.callHandler('onGamepadInput', 'LOAD');
        }

        if (this.wasGamepadButtonPressed(gamepad, 6)) {
            this.callHandler('onPauseToggle');
            this.callHandler('onGamepadInput', 'PAUSE');
        }

        if (this.wasGamepadButtonPressed(gamepad, 7)) {
            this.callHandler('onDebugToggle');
            this.callHandler('onGamepadInput', 'DEBUG');
        }

        if (this.wasGamepadButtonPressed(gamepad, 16)) {
            this.callHandler('onBack');
            this.callHandler('onGamepadInput', 'MENU');
        }

        if (this.wasGamepadButtonPressed(gamepad, 12)) {
            this.callHandler('onNavigateRom', 'up');
        }

        if (this.wasGamepadButtonPressed(gamepad, 13)) {
            this.callHandler('onNavigateRom', 'down');
        }

        if (this.wasGamepadButtonPressed(gamepad, 14)) {
            this.callHandler('onNavigateRom', 'left');
        }

        if (this.wasGamepadButtonPressed(gamepad, 15)) {
            this.callHandler('onNavigateRom', 'right');
        }

        if (this.wasGamepadButtonPressed(gamepad, 0)) {
            this.callHandler('onConfirmRom');
        }

        this.gamepadState = state;
        this.emitMergedJoypadState();
    }

    clearGamepadState() {
        var emptyState = this.createEmptyJoypadState();
        var changed = false;
        var key;

        for (key in emptyState) {
            if (Object.prototype.hasOwnProperty.call(emptyState, key)) {
                changed = changed || this.gamepadState[key];
            }
        }

        if (changed) {
            this.gamepadState = emptyState;
            this.emitMergedJoypadState();
        }
    }

    emitMergedJoypadState() {
        var nextState = this.createEmptyJoypadState();
        var key;

        for (key in nextState) {
            if (Object.prototype.hasOwnProperty.call(nextState, key)) {
                nextState[key] = this.keyboardState[key] || this.gamepadState[key];
            }
        }

        this.joypadState = nextState;
        this.emitJoypadState();
    }

    setButton(button, pressed) {
        if (this.keyboardState[button] === pressed) {
            return;
        }

        this.keyboardState[button] = pressed;
        this.emitMergedJoypadState();
    }

    emitJoypadState() {
        this.callHandler('onJoypadState', Object.assign({}, this.joypadState));
    }

    wasGamepadButtonPressed(gamepad, buttonIndex) {
        var pressed = this.isGamepadButtonPressed(gamepad, buttonIndex);
        var wasPressed = !!this.previousButtons[buttonIndex];

        this.previousButtons[buttonIndex] = pressed;

        return pressed && !wasPressed;
    }

    isGamepadButtonPressed(gamepad, buttonIndex) {
        return !!(gamepad.buttons[buttonIndex] && gamepad.buttons[buttonIndex].pressed);
    }

    isDebugToggleKey(e) {
        return e.keyCode === 48 || e.keyCode === 96 || e.keyCode === 406;
    }

    isNavigationKey(e) {
        return e.keyCode >= 37 && e.keyCode <= 40;
    }

    getNavigationDirection(e) {
        var directions = {
            37: 'left',
            38: 'up',
            39: 'right',
            40: 'down'
        };

        return directions[e.keyCode];
    }

    isConfirmKey(e) {
        return e.keyCode === 13 || e.keyCode === 90;
    }

    createEmptyJoypadState() {
        return {
            UP: false,
            RIGHT: false,
            DOWN: false,
            LEFT: false,
            A: false,
            B: false,
            SELECT: false,
            START: false
        };
    }

    callHandler(name, arg) {
        if (this.handlers[name]) {
            return this.handlers[name](arg);
        }

        return false;
    }
}
