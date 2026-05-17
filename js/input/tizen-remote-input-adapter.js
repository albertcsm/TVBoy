import { InputAction, createEmptyActionState } from './actions.js';

export class TizenRemoteInputAdapter {
    constructor(options) {
        this.source = 'remote';
        this.target = options.target;
        this.onStateChange = options.onStateChange;
        this.state = createEmptyActionState();
        this.handleKeyDown = this._handleKeyEvent.bind(this, true);
        this.handleKeyUp = this._handleKeyEvent.bind(this, false);
        this.remoteActionMap = {
            404: InputAction.SAVE_STATE,
            405: InputAction.LOAD_STATE,
            406: InputAction.DEBUG,
            10009: InputAction.BACK,
            10252: InputAction.PAUSE
        };
    }

    start() {
        this._registerRemoteKeys();
        this.target.addEventListener('keydown', this.handleKeyDown);
        this.target.addEventListener('keyup', this.handleKeyUp);
    }

    stop() {
        this.target.removeEventListener('keydown', this.handleKeyDown);
        this.target.removeEventListener('keyup', this.handleKeyUp);
        this._clearState();
    }

    _registerRemoteKeys() {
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

    _handleKeyEvent(pressed, e) {
        var action = this.remoteActionMap[e.keyCode];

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
