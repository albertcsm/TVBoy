export const InputAction = Object.freeze({
    UP: 'up',
    RIGHT: 'right',
    DOWN: 'down',
    LEFT: 'left',
    PRIMARY: 'primary',
    SECONDARY: 'secondary',
    START: 'start',
    BACK: 'back',
    SAVE_STATE: 'save_state',
    LOAD_STATE: 'load_state',
    PAUSE: 'pause',
    SLOW_MOTION: 'slow_motion',
    FAST_FORWARD: 'fast_forward',
    DEBUG: 'debug'
});

export function createEmptyActionState() {
    return {
        up: false,
        right: false,
        down: false,
        left: false,
        primary: false,
        secondary: false,
        start: false,
        back: false,
        save_state: false,
        load_state: false,
        pause: false,
        slow_motion: false,
        fast_forward: false,
        debug: false
    };
}

export function areActionStatesEqual(a, b) {
    var action;

    for (action in a) {
        if (Object.prototype.hasOwnProperty.call(a, action) && a[action] !== b[action]) {
            return false;
        }
    }

    return true;
}
