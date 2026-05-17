import { InputAction } from './input/input-manager.js';

var DEFAULT_CONFIG = {
    maxRecentKeys: 8,
    idleClearMs: 2000
};

export class DebugOverlay {
    constructor(options) {
        options = options || {};

        this.element = options.element || null;
        this.isTizenRuntime = options.isTizenRuntime || function() {
            return false;
        };
        this.config = Object.assign({}, DEFAULT_CONFIG, options.config || {});
        this.enabled = this._resolveDebugMode();
        this.clearTimerId = null;

        this._handleActionPress = this._handleActionPress.bind(this);
        this._bindInput(options.inputManager);
    }

    _bindInput(inputManager) {
        inputManager.on('actionpress', this._handleActionPress);
    }

    _handleActionPress(e) {
        if (e.action === InputAction.DEBUG && this.isTizenRuntime()) {
            this._toggle();
            return;
        }

        this._recordAction(e);
    }

    _toggle() {
        this.enabled = !this.enabled;

        if (this.enabled) {
            this._addChip('DEBUG ON');
            this._scheduleClear();
        } else {
            this._clearKeyPresses();
        }
    }

    _recordAction(e) {
        if (!this.enabled || !this.element) {
            return;
        }

        this._addChip(getDebugActionLabel(e));
        this._scheduleClear();
    }

    _addChip(label) {
        var chip;

        if (!this.element) {
            return;
        }

        chip = document.createElement('div');
        chip.className = 'debug-key-chip';
        chip.textContent = label;
        this.element.appendChild(chip);
        this.element.className = 'debug-overlay is-active';

        while (this.element.childNodes.length > this.config.maxRecentKeys) {
            this.element.removeChild(this.element.firstChild);
        }
    }

    _scheduleClear() {
        if (this.clearTimerId) {
            clearTimeout(this.clearTimerId);
        }

        this.clearTimerId = setTimeout(this._clearKeyPresses.bind(this), this.config.idleClearMs);
    }

    _clearKeyPresses() {
        if (!this.element) {
            return;
        }

        while (this.element.firstChild) {
            this.element.removeChild(this.element.firstChild);
        }

        this.element.className = 'debug-overlay';
        this.clearTimerId = null;
    }

    _resolveDebugMode() {
        var queryValue = getQueryParam('debug');

        return queryValue === '1' || queryValue === 'true';
    }
}

function getQueryParam(name) {
    var query = window.location.search ? window.location.search.substring(1) : '';
    var pairs = query ? query.split('&') : [];
    var i;

    for (i = 0; i < pairs.length; i += 1) {
        var parts = pairs[i].split('=');
        var key = decodeURIComponent(parts[0] || '');
        if (key === name) {
            return decodeURIComponent((parts[1] || '').replace(/\+/g, ' ')).toLowerCase();
        }
    }

    return null;
}

function getDebugActionLabel(e) {
    return formatEnumLabel(e.action);
}

function formatEnumLabel(value) {
    return value.replace(/_/g, ' ').toUpperCase();
}
