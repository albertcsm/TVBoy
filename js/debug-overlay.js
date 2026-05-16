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
        this.enabled = this.resolveDebugMode();
        this.clearTimerId = null;

        this.handleActionPress = this.handleActionPress.bind(this);
    }

    bindInput(inputManager) {
        inputManager.on('actionpress', this.handleActionPress);
    }

    handleActionPress(e) {
        if (e.action === InputAction.DEBUG && this.isTizenRuntime()) {
            this.toggle();
            return;
        }

        this.recordAction(e);
    }

    toggle() {
        this.enabled = !this.enabled;

        if (this.enabled) {
            this.addChip('DEBUG ON');
            this.scheduleClear();
        } else {
            this.clearKeyPresses();
        }
    }

    recordAction(e) {
        if (!this.enabled || !this.element) {
            return;
        }

        this.addChip(getDebugActionLabel(e));
        this.scheduleClear();
    }

    addChip(label) {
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

    scheduleClear() {
        if (this.clearTimerId) {
            clearTimeout(this.clearTimerId);
        }

        this.clearTimerId = setTimeout(this.clearKeyPresses.bind(this), this.config.idleClearMs);
    }

    clearKeyPresses() {
        if (!this.element) {
            return;
        }

        while (this.element.firstChild) {
            this.element.removeChild(this.element.firstChild);
        }

        this.element.className = 'debug-overlay';
        this.clearTimerId = null;
    }

    resolveDebugMode() {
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
