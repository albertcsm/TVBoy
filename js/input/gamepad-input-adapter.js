import { InputAction, areActionStatesEqual, createEmptyActionState } from './actions.js';

var GamepadButton = Object.freeze({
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
    DPAD_UP: 'dpad_up',
    DPAD_DOWN: 'dpad_down',
    DPAD_LEFT: 'dpad_left',
    DPAD_RIGHT: 'dpad_right',
    GUIDE_MENU: 'guide_menu'
});

var GAMEPAD_BUTTON_INDEXES = Object.freeze({
    a: 0,
    b: 1,
    x: 2,
    y: 3,
    left_shoulder: 4,
    right_shoulder: 5,
    left_trigger: 6,
    right_trigger: 7,
    view: 8,
    start: 9,
    dpad_up: 12,
    dpad_down: 13,
    dpad_left: 14,
    dpad_right: 15,
    guide_menu: 16
});

export class GamepadInputAdapter {
    constructor(options) {
        options = options || {};

        this.source = 'gamepad';
        this.onStateChange = options.onStateChange;
        this.state = createEmptyActionState();
        this.animationFrameId = null;
        this.deadzone = options.deadzone || 0.45;
        this.swapButtonsForXbox = options.swapButtonsForXbox === true;
        this._pollGamepads = this._pollGamepads.bind(this);
    }

    start() {
        if (!navigator.getGamepads || this.animationFrameId !== null) {
            return;
        }

        this.animationFrameId = window.requestAnimationFrame(this._pollGamepads);
    }

    stop() {
        if (this.animationFrameId !== null) {
            window.cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }

        this._clearState();
    }

    _pollGamepads() {
        var gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        var gamepad = this._getFirstConnectedGamepad(gamepads);

        this.animationFrameId = null;

        if (gamepad) {
            this._updateState(this._createActionState(gamepad));
        } else {
            this._clearState();
        }

        this.animationFrameId = window.requestAnimationFrame(this._pollGamepads);
    }

    _getFirstConnectedGamepad(gamepads) {
        var i;

        for (i = 0; i < gamepads.length; i += 1) {
            if (gamepads[i] && gamepads[i].connected) {
                return gamepads[i];
            }
        }

        return null;
    }

    _createActionState(gamepad) {
        var state = createEmptyActionState();
        var xAxis = gamepad.axes.length > 0 ? gamepad.axes[0] : 0;
        var yAxis = gamepad.axes.length > 1 ? gamepad.axes[1] : 0;
        var primaryButton = this.swapButtonsForXbox ? GamepadButton.B : GamepadButton.A;
        var secondaryButton = this.swapButtonsForXbox ? GamepadButton.A : GamepadButton.B;

        state[InputAction.LEFT] = this._isButtonPressed(gamepad, GamepadButton.DPAD_LEFT) || xAxis < -this.deadzone;
        state[InputAction.RIGHT] = this._isButtonPressed(gamepad, GamepadButton.DPAD_RIGHT) || xAxis > this.deadzone;
        state[InputAction.UP] = this._isButtonPressed(gamepad, GamepadButton.DPAD_UP) || yAxis < -this.deadzone;
        state[InputAction.DOWN] = this._isButtonPressed(gamepad, GamepadButton.DPAD_DOWN) || yAxis > this.deadzone;
        state[InputAction.PRIMARY] = this._isButtonPressed(gamepad, primaryButton);
        state[InputAction.SECONDARY] = this._isButtonPressed(gamepad, secondaryButton);
        state[InputAction.START] = this._isButtonPressed(gamepad, GamepadButton.START);
        state[InputAction.BACK] = this._isButtonPressed(gamepad, GamepadButton.VIEW) ||
            this._isButtonPressed(gamepad, GamepadButton.GUIDE_MENU);
        state[InputAction.SAVE_STATE] = this._isButtonPressed(gamepad, GamepadButton.X);
        state[InputAction.LOAD_STATE] = this._isButtonPressed(gamepad, GamepadButton.Y);
        state[InputAction.PAUSE] = this._isButtonPressed(gamepad, GamepadButton.LEFT_TRIGGER);
        state[InputAction.SLOW_MOTION] = this._isButtonPressed(gamepad, GamepadButton.LEFT_SHOULDER);
        state[InputAction.FAST_FORWARD] = this._isButtonPressed(gamepad, GamepadButton.RIGHT_SHOULDER);
        state[InputAction.DEBUG] = this._isButtonPressed(gamepad, GamepadButton.RIGHT_TRIGGER);

        return state;
    }

    _updateState(nextState) {
        if (areActionStatesEqual(nextState, this.state)) {
            return;
        }

        this.state = nextState;
        this._emitStateChange();
    }

    _clearState() {
        this._updateState(createEmptyActionState());
    }

    _emitStateChange() {
        this.onStateChange(this.source, Object.assign({}, this.state));
    }

    _isButtonPressed(gamepad, button) {
        var buttonIndex = GAMEPAD_BUTTON_INDEXES[button];

        return buttonIndex !== undefined && !!(gamepad.buttons[buttonIndex] && gamepad.buttons[buttonIndex].pressed);
    }
}
