import { SnakeGame } from './game.js';
import { InputController } from './input.js';
import { BackgroundScene } from './background.js';

var backgroundCanvas, backgroundScene, canvas, ctx, scoreEl, messageEl;
var audioContext;
var soundEnabled = false;
var game;
var inputController;
var timerId = null;
var debugConfig = {
    enabled: false,
    maxRecentKeys: 8,
    idleClearMs: 2000,
    storageKey: 'tizenSnake.debug'
};
var debugOverlayEl;
var debugClearTimerId = null;

function init() {
    console.log('init() called');
    debugConfig.enabled = resolveDebugMode();
    backgroundCanvas = document.getElementById('backgroundCanvas');
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    scoreEl = document.getElementById('score');
    messageEl = document.getElementById('message');
    debugOverlayEl = document.getElementById('debugOverlay');
    backgroundScene = new BackgroundScene(backgroundCanvas);
    game = new SnakeGame();

    backgroundScene.start();
    initAudio();

    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            stopGame();
        }
    });

    inputController = new InputController({
        onDirection: setDirection,
        onStart: startOrRestartGame,
        onExit: exitApp,
        onDebugToggle: toggleDebugMode,
        onDebugKey: recordDebugKeyPress,
        onGamepadInput: recordDebugGamepadInput
    });
    inputController.start();

    resetGame();
    draw();
}

function initAudio() {
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        soundEnabled = true;
    } catch (e) {
        soundEnabled = false;
        console.warn('AudioContext not available:', e);
    }
}

function setDirection(dir) {
    game.setDirection(dir);
}

function startOrRestartGame() {
    if (!game.isRunning() || game.isGameOver()) {
        resetGame();
        startGame();
    }
}

function exitApp() {
    if (window.tizen && window.tizen.application) {
        window.tizen.application.getCurrentApplication().exit();
    }
}

function resetGame() {
    game.reset();
    messageEl && (messageEl.textContent = 'Press CENTER/OK to start');
    updateScore();
}

function startGame() {
    if (timerId) {
        clearInterval(timerId);
    }

    game.start();
    messageEl.textContent = 'Game started. Use remote arrows to move.';
    playStartSound();
    timerId = setInterval(gameLoop, game.getSpeed());
}

function stopGame() {
    game.stop();
    if (timerId) {
        clearInterval(timerId);
        timerId = null;
    }
}

function gameLoop() {
    var result;

    if (!game.isRunning()) {
        return;
    }

    result = game.update();

    if (result.ateApple) {
        updateScore();
        playEatSound();
    }

    if (result.gameOver) {
        stopGame();
        messageEl.textContent = 'Game over! Press CENTER/OK to restart.';
        playGameOverSound();
    }

    draw();
}

function updateScore() {
    scoreEl && (scoreEl.textContent = 'Score: ' + game.getScore());
}

function draw() {
    game.draw(ctx, canvas);
}

function resolveDebugMode() {
    var queryValue = getQueryParam('debug');

    if (queryValue === '1' || queryValue === 'true') {
        setStoredDebugMode('1');
        return true;
    }

    if (queryValue === '0' || queryValue === 'false') {
        setStoredDebugMode('0');
        return false;
    }

    return getStoredDebugMode() === '1';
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

function getStoredDebugMode() {
    try {
        return window.localStorage.getItem(debugConfig.storageKey);
    } catch (e) {
        return null;
    }
}

function setStoredDebugMode(value) {
    try {
        window.localStorage.setItem(debugConfig.storageKey, value);
    } catch (e) {
        console.warn('Unable to persist debug mode:', e);
    }
}

function toggleDebugMode() {
    debugConfig.enabled = !debugConfig.enabled;
    setStoredDebugMode(debugConfig.enabled ? '1' : '0');

    if (debugConfig.enabled) {
        addDebugChip('DEBUG ON');
        scheduleDebugClear();
    } else {
        clearDebugKeyPresses();
    }
}

function recordDebugKeyPress(e) {
    if (!debugConfig.enabled || !debugOverlayEl) {
        return;
    }

    addDebugChip(getDebugKeyLabel(e));
    scheduleDebugClear();
}

function recordDebugGamepadInput(label) {
    if (!debugConfig.enabled || !debugOverlayEl) {
        return;
    }

    addDebugChip('PAD ' + label);
    scheduleDebugClear();
}

function addDebugChip(label) {
    if (!debugOverlayEl) {
        return;
    }

    var chip = document.createElement('div');
    chip.className = 'debug-key-chip';
    chip.textContent = label;
    debugOverlayEl.appendChild(chip);
    debugOverlayEl.className = 'debug-overlay is-active';

    while (debugOverlayEl.childNodes.length > debugConfig.maxRecentKeys) {
        debugOverlayEl.removeChild(debugOverlayEl.firstChild);
    }
}

function scheduleDebugClear() {
    if (debugClearTimerId) {
        clearTimeout(debugClearTimerId);
    }

    debugClearTimerId = setTimeout(clearDebugKeyPresses, debugConfig.idleClearMs);
}

function clearDebugKeyPresses() {
    if (!debugOverlayEl) {
        return;
    }

    while (debugOverlayEl.firstChild) {
        debugOverlayEl.removeChild(debugOverlayEl.firstChild);
    }

    debugOverlayEl.className = 'debug-overlay';
    debugClearTimerId = null;
}

function getDebugKeyLabel(e) {
    var names = {
        13: 'CENTER/OK',
        37: 'LEFT',
        38: 'UP',
        39: 'RIGHT',
        40: 'DOWN',
        48: '0',
        96: 'NUMPAD 0',
        406: 'BLUE',
        10009: 'RETURN'
    };
    var name = names[e.keyCode] || e.key || 'KEY';

    return name + ' ' + e.keyCode;
}

function playSound(frequency, duration, type) {
    if (!soundEnabled || !audioContext) {
        return;
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    var oscillator = audioContext.createOscillator();
    var gainNode = audioContext.createGain();
    oscillator.type = type || 'square';
    oscillator.frequency.value = frequency;
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    gainNode.gain.setValueAtTime(0.0025, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.02, audioContext.currentTime + 0.01);
    oscillator.start();
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration / 1000);
    oscillator.stop(audioContext.currentTime + duration / 1000 + 0.02);
}

function playStartSound() {
    playSound(440, 120, 'triangle');
    setTimeout(function() {
        playSound(660, 80, 'triangle');
    }, 120);
}

function playEatSound() {
    playSound(880, 80, 'sine');
    setTimeout(function() {
        playSound(1320, 60, 'sine');
    }, 80);
}

function playGameOverSound() {
    playSound(220, 200, 'sawtooth');
    setTimeout(function() {
        playSound(140, 240, 'sawtooth');
    }, 200);
}

window.onload = init;
