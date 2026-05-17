import { InputAction, areActionStatesEqual, createEmptyActionState } from './actions.js';
import { GamepadInputAdapter } from './gamepad-input-adapter.js';
import { KeyboardInputAdapter } from './keyboard-input-adapter.js';
import { TizenRemoteInputAdapter } from './tizen-remote-input-adapter.js';

export { InputAction };

export class InputManager {
    constructor(options) {
        options = options || {};

        var target = options.target || document;

        this.listeners = {};
        this.sourceStates = {};
        this.state = createEmptyActionState();
        this.adapters = [
            new KeyboardInputAdapter({
                target: target,
                onStateChange: this._handleSourceStateChange.bind(this)
            }),
            new TizenRemoteInputAdapter({
                target: target,
                onStateChange: this._handleSourceStateChange.bind(this)
            }),
            new GamepadInputAdapter({
                deadzone: options.deadzone,
                swapButtonsForXbox: options.swapButtonsForXbox,
                onStateChange: this._handleSourceStateChange.bind(this)
            })
        ];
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
        this.adapters.forEach(function(adapter) {
            adapter.start();
        });
    }

    stop() {
        this.adapters.forEach(function(adapter) {
            adapter.stop();
        });

        this.sourceStates = {};
        this._updateMergedState(null);
    }

    getState() {
        return Object.assign({}, this.state);
    }

    _handleSourceStateChange(source, state) {
        this.sourceStates[source] = Object.assign(createEmptyActionState(), state);
        this._updateMergedState(source);
    }

    _updateMergedState(source) {
        var previousState = this.state;
        var nextState = this._createMergedState();
        var action;

        if (areActionStatesEqual(nextState, previousState)) {
            return;
        }

        this.state = nextState;
        this._emit('statechange', {
            source: source,
            state: Object.assign({}, this.state),
            previousState: Object.assign({}, previousState)
        });

        for (action in nextState) {
            if (Object.prototype.hasOwnProperty.call(nextState, action) && nextState[action] && !previousState[action]) {
                this._emit('actionpress', {
                    action: action,
                    source: source,
                    state: Object.assign({}, this.state)
                });
            }
        }
    }

    _createMergedState() {
        var mergedState = createEmptyActionState();
        var source;
        var state;
        var action;

        for (source in this.sourceStates) {
            if (!Object.prototype.hasOwnProperty.call(this.sourceStates, source)) {
                continue;
            }

            state = this.sourceStates[source];
            for (action in mergedState) {
                if (Object.prototype.hasOwnProperty.call(mergedState, action)) {
                    mergedState[action] = mergedState[action] || !!state[action];
                }
            }
        }

        return mergedState;
    }

    _emit(type, event) {
        var handlers = this.listeners[type];
        var i;

        if (!handlers) {
            return;
        }

        handlers = handlers.slice();
        for (i = 0; i < handlers.length; i += 1) {
            handlers[i](event);
        }
    }
}
