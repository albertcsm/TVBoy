export const InputControl = Object.freeze({
    UP: 'up',
    RIGHT: 'right',
    DOWN: 'down',
    LEFT: 'left',
    PRIMARY: 'primary',
    SECONDARY: 'secondary',
    START: 'start',
    BACK: 'back'
});

export const KeyboardKey = Object.freeze({
    BACKSPACE: 'backspace',
    ENTER: 'enter',
    ESCAPE: 'escape',
    SPACE: 'space',
    ARROW_LEFT: 'arrow_left',
    ARROW_UP: 'arrow_up',
    ARROW_RIGHT: 'arrow_right',
    ARROW_DOWN: 'arrow_down',
    DIGIT_0: 'digit_0',
    NUMPAD_0: 'numpad_0',
    KEY_L: 'key_l',
    KEY_P: 'key_p',
    KEY_S: 'key_s',
    KEY_X: 'key_x',
    KEY_Z: 'key_z'
});

export const RemoteButton = Object.freeze({
    BACK: 'back',
    GREEN: 'green',
    YELLOW: 'yellow',
    BLUE: 'blue',
    PLAY_PAUSE: 'play_pause'
});

export const GamepadButton = Object.freeze({
    A: 'a',
    B: 'b',
    X: 'x',
    Y: 'y',
    LEFT_SHOULDER: 'left_shoulder',
    RIGHT_SHOULDER: 'right_shoulder',
    LEFT_TRIGGER: 'left_trigger',
    RIGHT_TRIGGER: 'right_trigger',
    VIEW: 'view',
    START: 'start',
    LEFT_STICK: 'left_stick',
    RIGHT_STICK: 'right_stick',
    DPAD_UP: 'dpad_up',
    DPAD_DOWN: 'dpad_down',
    DPAD_LEFT: 'dpad_left',
    DPAD_RIGHT: 'dpad_right',
    GUIDE_MENU: 'guide_menu'
});

export class InputController {
    constructor(options) {
        options = options || {};

        this.listeners = {};
        this.animationFrameId = null;
        this.keyboardState = this.createEmptyControlState();
        this.gamepadState = this.createEmptyControlState();
        this.controlState = this.createEmptyControlState();
        this.previousButtons = {};
        this.deadzone = options.deadzone || 0.45;
        this.swapButtonsForXbox = options.swapButtonsForXbox === true;
        this.keyboardKeyMap = {
            8: KeyboardKey.BACKSPACE,
            13: KeyboardKey.ENTER,
            27: KeyboardKey.ESCAPE,
            32: KeyboardKey.SPACE,
            37: KeyboardKey.ARROW_LEFT,
            38: KeyboardKey.ARROW_UP,
            39: KeyboardKey.ARROW_RIGHT,
            40: KeyboardKey.ARROW_DOWN,
            48: KeyboardKey.DIGIT_0,
            76: KeyboardKey.KEY_L,
            80: KeyboardKey.KEY_P,
            83: KeyboardKey.KEY_S,
            88: KeyboardKey.KEY_X,
            90: KeyboardKey.KEY_Z,
            96: KeyboardKey.NUMPAD_0
        };
        this.remoteButtonMap = {
            404: RemoteButton.GREEN,
            405: RemoteButton.YELLOW,
            406: RemoteButton.BLUE,
            10009: RemoteButton.BACK,
            10252: RemoteButton.PLAY_PAUSE
        };
        this.keyboardControlMap = {
            [KeyboardKey.ENTER]: InputControl.PRIMARY,
            [KeyboardKey.ESCAPE]: InputControl.BACK,
            [KeyboardKey.SPACE]: InputControl.START,
            [KeyboardKey.ARROW_LEFT]: InputControl.LEFT,
            [KeyboardKey.ARROW_UP]: InputControl.UP,
            [KeyboardKey.ARROW_RIGHT]: InputControl.RIGHT,
            [KeyboardKey.ARROW_DOWN]: InputControl.DOWN,
            [KeyboardKey.KEY_X]: InputControl.SECONDARY,
            [KeyboardKey.KEY_Z]: InputControl.PRIMARY
        };
        this.remoteControlMap = {
            [RemoteButton.BACK]: InputControl.BACK
        };
        this.gamepadButtonIndexes = {
            [GamepadButton.A]: 0,
            [GamepadButton.B]: 1,
            [GamepadButton.X]: 2,
            [GamepadButton.Y]: 3,
            [GamepadButton.LEFT_SHOULDER]: 4,
            [GamepadButton.RIGHT_SHOULDER]: 5,
            [GamepadButton.LEFT_TRIGGER]: 6,
            [GamepadButton.RIGHT_TRIGGER]: 7,
            [GamepadButton.VIEW]: 8,
            [GamepadButton.START]: 9,
            [GamepadButton.LEFT_STICK]: 10,
            [GamepadButton.RIGHT_STICK]: 11,
            [GamepadButton.DPAD_UP]: 12,
            [GamepadButton.DPAD_DOWN]: 13,
            [GamepadButton.DPAD_LEFT]: 14,
            [GamepadButton.DPAD_RIGHT]: 15,
            [GamepadButton.GUIDE_MENU]: 16
        };
        this.gamepadButtonMap = this.createGamepadButtonMap();
    }

    on(type, handler) {
        if (!this.listeners[type]) {
            this.listeners[type] = [];
        }

        this.listeners[type].push(handler);
    }

    off(type, handler) {
        var handlers = this.listeners[type];
        var index;

        if (!handlers) {
            return;
        }

        index = handlers.indexOf(handler);
        if (index !== -1) {
            handlers.splice(index, 1);
        }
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
        var input = this.createKeyInput(e, pressed);

        input.control = this.getKeyControl(input);
        this.emit('rawinput', input);

        if (this.isKnownKeyInput(input)) {
            this.emitInputEvent(pressed, input);
        }

        if (!input.control) {
            if (this.isKnownKeyInput(input)) {
                e.preventDefault();
            }
            return;
        }

        this.emitControlEvent(input.control, pressed, input);

        if (this.isStateControl(input.control)) {
            this.setKeyboardControl(input.control, pressed);
        }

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
        var nextState = this.createGamepadControlState(gamepad);
        var i;
        var pressed;
        var wasPressed;
        var input;
        var button;

        for (i = 0; i < gamepad.buttons.length; i += 1) {
            button = this.getGamepadButton(i);
            pressed = this.isGamepadButtonPressedByIndex(gamepad, i);
            wasPressed = !!this.previousButtons[button || i];

            if (pressed !== wasPressed) {
                input = this.createGamepadButtonInput(button, pressed);
                this.emit('rawinput', input);
                this.emitInputEvent(pressed, input);
                this.previousButtons[button || i] = pressed;
            }
        }

        this.emitGamepadControlEdges(nextState);
        this.gamepadState = nextState;
        this.emitMergedControlState();
    }

    createGamepadControlState(gamepad) {
        var state = this.createEmptyControlState();
        var xAxis = gamepad.axes.length > 0 ? gamepad.axes[0] : 0;
        var yAxis = gamepad.axes.length > 1 ? gamepad.axes[1] : 0;
        var primaryButton = this.swapButtonsForXbox ? GamepadButton.B : GamepadButton.A;
        var secondaryButton = this.swapButtonsForXbox ? GamepadButton.A : GamepadButton.B;

        state.left = this.isGamepadButtonPressed(gamepad, GamepadButton.DPAD_LEFT) || xAxis < -this.deadzone;
        state.right = this.isGamepadButtonPressed(gamepad, GamepadButton.DPAD_RIGHT) || xAxis > this.deadzone;
        state.up = this.isGamepadButtonPressed(gamepad, GamepadButton.DPAD_UP) || yAxis < -this.deadzone;
        state.down = this.isGamepadButtonPressed(gamepad, GamepadButton.DPAD_DOWN) || yAxis > this.deadzone;
        state.primary = this.isGamepadButtonPressed(gamepad, primaryButton);
        state.secondary = this.isGamepadButtonPressed(gamepad, secondaryButton);
        state.start = this.isGamepadButtonPressed(gamepad, GamepadButton.START);
        state.back = this.isGamepadButtonPressed(gamepad, GamepadButton.VIEW) ||
            this.isGamepadButtonPressed(gamepad, GamepadButton.GUIDE_MENU);

        return state;
    }

    emitGamepadControlEdges(nextState) {
        var key;
        var input;

        for (key in nextState) {
            if (Object.prototype.hasOwnProperty.call(nextState, key) && nextState[key] !== this.gamepadState[key]) {
                input = {
                    source: 'gamepad',
                    phase: nextState[key] ? 'press' : 'release',
                    control: key
                };
                this.emitControlEvent(key, nextState[key], input);
            }
        }
    }

    clearGamepadState() {
        var emptyState = this.createEmptyControlState();
        var hadState = this.hasPressedControl(this.gamepadState);
        var button;
        var input;

        for (button in this.previousButtons) {
            if (Object.prototype.hasOwnProperty.call(this.previousButtons, button) && this.previousButtons[button]) {
                input = this.createGamepadButtonInput(this.isGamepadButton(button) ? button : null, false);
                this.emit('rawinput', input);
                this.emitInputEvent(false, input);
            }
        }

        this.previousButtons = {};

        if (hadState) {
            this.emitGamepadControlEdges(emptyState);
            this.gamepadState = emptyState;
            this.emitMergedControlState();
        }
    }

    emitInputEvent(pressed, input) {
        this.emit(pressed ? 'inputpress' : 'inputrelease', input);
    }

    emitControlEvent(control, pressed, input) {
        this.emit(pressed ? 'controlpress' : 'controlrelease', Object.assign({}, input, {
            control: control,
            source: input.source,
            input: input
        }));
    }

    setKeyboardControl(control, pressed) {
        if (this.keyboardState[control] === pressed) {
            return;
        }

        this.keyboardState[control] = pressed;
        this.emitMergedControlState();
    }

    emitMergedControlState() {
        var nextState = this.createEmptyControlState();
        var key;

        for (key in nextState) {
            if (Object.prototype.hasOwnProperty.call(nextState, key)) {
                nextState[key] = this.keyboardState[key] || this.gamepadState[key];
            }
        }

        if (this.areControlStatesEqual(nextState, this.controlState)) {
            return;
        }

        this.controlState = nextState;
        this.emit('statechange', {
            state: Object.assign({}, this.controlState)
        });
    }

    createKeyInput(e, pressed) {
        var keyboardKey = this.getKeyboardKey(e);
        var remoteButton = this.getRemoteButton(e);

        return {
            source: remoteButton ? 'remote' : 'keyboard',
            phase: pressed ? 'press' : 'release',
            control: null,
            keyboardKey: keyboardKey,
            remoteButton: remoteButton,
            key: e.key,
            code: e.code,
            keyCode: e.keyCode
        };
    }

    createGamepadButtonInput(button, pressed) {
        return {
            source: 'gamepad',
            phase: pressed ? 'press' : 'release',
            control: button ? this.getGamepadButtonControl(button) : null,
            gamepadButton: button,
            gamepadButtonLabel: button ? this.getGamepadButtonLabel(button) : 'BUTTON'
        };
    }

    getKeyControl(input) {
        if (input.remoteButton && this.remoteControlMap[input.remoteButton]) {
            return this.remoteControlMap[input.remoteButton];
        }

        if (input.keyboardKey && this.keyboardControlMap[input.keyboardKey]) {
            return this.keyboardControlMap[input.keyboardKey];
        }

        return null;
    }

    getKeyboardKey(e) {
        return this.keyboardKeyMap[e.keyCode] || null;
    }

    getRemoteButton(e) {
        return this.remoteButtonMap[e.keyCode] || null;
    }

    isKnownKeyInput(input) {
        return !!(input.keyboardKey || input.remoteButton);
    }

    createGamepadButtonMap() {
        var map = {};
        var button;

        for (button in this.gamepadButtonIndexes) {
            if (Object.prototype.hasOwnProperty.call(this.gamepadButtonIndexes, button)) {
                map[this.gamepadButtonIndexes[button]] = button;
            }
        }

        return map;
    }

    getGamepadButton(buttonIndex) {
        return this.gamepadButtonMap[buttonIndex] || null;
    }

    getGamepadButtonControl(button) {
        var primaryButton = this.swapButtonsForXbox ? GamepadButton.B : GamepadButton.A;
        var secondaryButton = this.swapButtonsForXbox ? GamepadButton.A : GamepadButton.B;
        var controls = {
            [primaryButton]: InputControl.PRIMARY,
            [secondaryButton]: InputControl.SECONDARY,
            [GamepadButton.DPAD_UP]: InputControl.UP,
            [GamepadButton.DPAD_RIGHT]: InputControl.RIGHT,
            [GamepadButton.DPAD_DOWN]: InputControl.DOWN,
            [GamepadButton.DPAD_LEFT]: InputControl.LEFT,
            [GamepadButton.START]: InputControl.START,
            [GamepadButton.VIEW]: InputControl.BACK,
            [GamepadButton.GUIDE_MENU]: InputControl.BACK
        };

        return controls[button] || null;
    }

    getGamepadButtonLabel(button) {
        var labels = {
            [GamepadButton.A]: 'A',
            [GamepadButton.B]: 'B',
            [GamepadButton.X]: 'X',
            [GamepadButton.Y]: 'Y',
            [GamepadButton.LEFT_SHOULDER]: 'LB',
            [GamepadButton.RIGHT_SHOULDER]: 'RB',
            [GamepadButton.LEFT_TRIGGER]: 'L2',
            [GamepadButton.RIGHT_TRIGGER]: 'R2',
            [GamepadButton.VIEW]: 'VIEW',
            [GamepadButton.START]: 'START',
            [GamepadButton.LEFT_STICK]: 'LS',
            [GamepadButton.RIGHT_STICK]: 'RS',
            [GamepadButton.DPAD_UP]: 'DPAD UP',
            [GamepadButton.DPAD_DOWN]: 'DPAD DOWN',
            [GamepadButton.DPAD_LEFT]: 'DPAD LEFT',
            [GamepadButton.DPAD_RIGHT]: 'DPAD RIGHT',
            [GamepadButton.GUIDE_MENU]: 'GUIDE/MENU'
        };

        return labels[button] || 'BUTTON';
    }

    isGamepadButtonPressed(gamepad, button) {
        var buttonIndex = this.gamepadButtonIndexes[button];

        return this.isGamepadButtonPressedByIndex(gamepad, buttonIndex);
    }

    isGamepadButtonPressedByIndex(gamepad, buttonIndex) {
        return buttonIndex !== undefined && !!(gamepad.buttons[buttonIndex] && gamepad.buttons[buttonIndex].pressed);
    }

    isGamepadButton(button) {
        return Object.prototype.hasOwnProperty.call(this.gamepadButtonIndexes, button);
    }

    isStateControl(control) {
        return Object.prototype.hasOwnProperty.call(this.controlState, control);
    }

    hasPressedControl(state) {
        var key;

        for (key in state) {
            if (Object.prototype.hasOwnProperty.call(state, key) && state[key]) {
                return true;
            }
        }

        return false;
    }

    areControlStatesEqual(a, b) {
        var key;

        for (key in a) {
            if (Object.prototype.hasOwnProperty.call(a, key) && a[key] !== b[key]) {
                return false;
            }
        }

        return true;
    }

    createEmptyControlState() {
        return {
            up: false,
            right: false,
            down: false,
            left: false,
            primary: false,
            secondary: false,
            start: false,
            back: false
        };
    }

    emit(type, detail) {
        var handlers = this.listeners[type] || [];
        var event = Object.assign({ type: type }, detail || {});
        var i;

        for (i = 0; i < handlers.length; i += 1) {
            handlers[i](event);
        }
    }
}
