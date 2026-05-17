import { InputAction, createEmptyActionState } from './actions.js';

export class KeyboardInputAdapter {
    constructor(options) {
        this.source = 'keyboard';
        this.target = options.target;
        this.onStateChange = options.onStateChange;
        this.state = createEmptyActionState();
        this.handleKeyDown = this._handleKeyEvent.bind(this, true);
        this.handleKeyUp = this._handleKeyEvent.bind(this, false);
        this.keyActionMap = {
            13: InputAction.START,
            27: InputAction.BACK,
            37: InputAction.LEFT,
            38: InputAction.UP,
            39: InputAction.RIGHT,
            40: InputAction.DOWN,
            188: InputAction.SLOW_MOTION,
            190: InputAction.FAST_FORWARD,
            88: InputAction.SECONDARY,
            90: InputAction.PRIMARY
        };
    }

    start() {
        this.target.addEventListener('keydown', this.handleKeyDown);
        this.target.addEventListener('keyup', this.handleKeyUp);
    }

    stop() {
        this.target.removeEventListener('keydown', this.handleKeyDown);
        this.target.removeEventListener('keyup', this.handleKeyUp);
        this._clearState();
    }

    _handleKeyEvent(pressed, e) {
        var action = this.keyActionMap[e.keyCode];

        if (!action) {
            return;
        }

        e.preventDefault();
        if (this.state[action] === pressed) {
            return;
        }

        this.state[action] = pressed;
        this._emitStateChange();
    }

    _clearState() {
        this.state = createEmptyActionState();
        this._emitStateChange();
    }

    _emitStateChange() {
        this.onStateChange(this.source, Object.assign({}, this.state));
    }
}
