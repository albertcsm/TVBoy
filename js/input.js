export class InputController {
    constructor(options) {
        this.handlers = options || {};
        this.animationFrameId = null;
        this.lastDirection = null;
        this.previousButtons = {};
        this.deadzone = 0.45;
    }

    start() {
        var self = this;

        document.addEventListener('keydown', function(e) {
            self.handleKeydown(e);
        });

        this.registerDebugToggleKeys();
        this.startGamepadPolling();
    }

    handleKeydown(e) {
        if (this.isDebugToggleKey(e)) {
            this.handlers.onDebugToggle();
            return;
        }

        this.handlers.onDebugKey(e);

        switch (e.keyCode) {
            case 37:
                this.handlers.onDirection('left');
                break;
            case 38:
                this.handlers.onDirection('up');
                break;
            case 39:
                this.handlers.onDirection('right');
                break;
            case 40:
                this.handlers.onDirection('down');
                break;
            case 13:
                this.handlers.onStart();
                break;
            case 10009:
                this.handlers.onExit();
                break;
            default:
                console.log('Key code : ' + e.keyCode);
                break;
        }
    }

    registerDebugToggleKeys() {
        if (!window.tizen || !window.tizen.tvinputdevice) {
            return;
        }

        try {
            window.tizen.tvinputdevice.registerKey('ColorF3Blue');
        } catch (e) {
            console.warn('Unable to register blue remote key:', e);
        }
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
        var direction = this.getGamepadDirection(gamepad);

        if (direction && direction !== this.lastDirection) {
            this.handlers.onDirection(direction);
            this.handlers.onGamepadInput(direction.toUpperCase());
        }

        this.lastDirection = direction;

        if (this.wasGamepadButtonPressed(gamepad, 0)) {
            this.handlers.onGamepadInput('A');
            this.handlers.onStart();
        }

        if (this.wasGamepadButtonPressed(gamepad, 1)) {
            this.handlers.onGamepadInput('B');
        }

        if (this.wasGamepadButtonPressed(gamepad, 2)) {
            this.handlers.onGamepadInput('X');
        }

        if (this.wasGamepadButtonPressed(gamepad, 3)) {
            this.handlers.onGamepadInput('Y');
            this.handlers.onDebugToggle();
        }

        if (this.wasGamepadButtonPressed(gamepad, 4)) {
            this.handlers.onGamepadInput('L1');
        }

        if (this.wasGamepadButtonPressed(gamepad, 5)) {
            this.handlers.onGamepadInput('R1');
        }

        if (this.wasGamepadButtonPressed(gamepad, 6)) {
            this.handlers.onGamepadInput('L2');
        }

        if (this.wasGamepadButtonPressed(gamepad, 7)) {
            this.handlers.onGamepadInput('R2');
        }
    }

    getGamepadDirection(gamepad) {
        var xAxis = gamepad.axes.length > 0 ? gamepad.axes[0] : 0;
        var yAxis = gamepad.axes.length > 1 ? gamepad.axes[1] : 0;
        var dpadUp = this.isGamepadButtonPressed(gamepad, 12);
        var dpadDown = this.isGamepadButtonPressed(gamepad, 13);
        var dpadLeft = this.isGamepadButtonPressed(gamepad, 14);
        var dpadRight = this.isGamepadButtonPressed(gamepad, 15);

        if (dpadLeft || xAxis < -this.deadzone) {
            return 'left';
        }
        if (dpadRight || xAxis > this.deadzone) {
            return 'right';
        }
        if (dpadUp || yAxis < -this.deadzone) {
            return 'up';
        }
        if (dpadDown || yAxis > this.deadzone) {
            return 'down';
        }

        return null;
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
}
