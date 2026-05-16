import { InputAction, areActionStatesEqual, createEmptyActionState } from './actions.js';

var GamepadButton = Object.freeze({
    A: 'a',
    B: 'b',
    X: 'x',
    Y: 'y',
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
        this.pollGamepads = this.pollGamepads.bind(this);
    }

    start() {
        if (!navigator.getGamepads || this.animationFrameId !== null) {
            return;
        }

        this.animationFrameId = window.requestAnimationFrame(this.pollGamepads);
    }

    stop() {
        if (this.animationFrameId !== null) {
            window.cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }

        this.clearState();
    }

    pollGamepads() {
        var gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        var gamepad = this.getFirstConnectedGamepad(gamepads);

        this.animationFrameId = null;

        if (gamepad) {
            this.updateState(this.createActionState(gamepad));
        } else {
            this.clearState();
        }

        this.animationFrameId = window.requestAnimationFrame(this.pollGamepads);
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

    createActionState(gamepad) {
        var state = createEmptyActionState();
        var xAxis = gamepad.axes.length > 0 ? gamepad.axes[0] : 0;
        var yAxis = gamepad.axes.length > 1 ? gamepad.axes[1] : 0;
        var primaryButton = this.swapButtonsForXbox ? GamepadButton.B : GamepadButton.A;
        var secondaryButton = this.swapButtonsForXbox ? GamepadButton.A : GamepadButton.B;

        state[InputAction.LEFT] = this.isButtonPressed(gamepad, GamepadButton.DPAD_LEFT) || xAxis < -this.deadzone;
        state[InputAction.RIGHT] = this.isButtonPressed(gamepad, GamepadButton.DPAD_RIGHT) || xAxis > this.deadzone;
        state[InputAction.UP] = this.isButtonPressed(gamepad, GamepadButton.DPAD_UP) || yAxis < -this.deadzone;
        state[InputAction.DOWN] = this.isButtonPressed(gamepad, GamepadButton.DPAD_DOWN) || yAxis > this.deadzone;
        state[InputAction.PRIMARY] = this.isButtonPressed(gamepad, primaryButton);
        state[InputAction.SECONDARY] = this.isButtonPressed(gamepad, secondaryButton);
        state[InputAction.START] = this.isButtonPressed(gamepad, GamepadButton.START);
        state[InputAction.BACK] = this.isButtonPressed(gamepad, GamepadButton.VIEW) ||
            this.isButtonPressed(gamepad, GamepadButton.GUIDE_MENU);
        state[InputAction.SAVE_STATE] = this.isButtonPressed(gamepad, GamepadButton.X);
        state[InputAction.LOAD_STATE] = this.isButtonPressed(gamepad, GamepadButton.Y);
        state[InputAction.PAUSE] = this.isButtonPressed(gamepad, GamepadButton.LEFT_TRIGGER);
        state[InputAction.DEBUG] = this.isButtonPressed(gamepad, GamepadButton.RIGHT_TRIGGER);

        return state;
    }

    updateState(nextState) {
        if (areActionStatesEqual(nextState, this.state)) {
            return;
        }

        this.state = nextState;
        this.emitStateChange();
    }

    clearState() {
        this.updateState(createEmptyActionState());
    }

    emitStateChange() {
        this.onStateChange(this.source, Object.assign({}, this.state));
    }

    isButtonPressed(gamepad, button) {
        var buttonIndex = GAMEPAD_BUTTON_INDEXES[button];

        return buttonIndex !== undefined && !!(gamepad.buttons[buttonIndex] && gamepad.buttons[buttonIndex].pressed);
    }
}
