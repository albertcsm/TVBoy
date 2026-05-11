var game = {
    gridSize: 20,
    cellSize: 30,
    snake: [],
    apple: { x: 0, y: 0 },
    direction: 'right',
    nextDirection: 'right',
    score: 0,
    running: false,
    gameOver: false,
    timerId: null,
    speed: 120
};

var canvas, ctx, scoreEl, messageEl;
var audioContext;
var soundEnabled = false;

function init() {
    console.log('init() called');
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    scoreEl = document.getElementById('score');
    messageEl = document.getElementById('message');

    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        soundEnabled = true;
    } catch (e) {
        soundEnabled = false;
        console.warn('AudioContext not available:', e);
    }

    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            stopGame();
        }
    });

    document.addEventListener('keydown', handleKeydown);

    resetGame();
    draw();
}

function handleKeydown(e) {
    switch (e.keyCode) {
        case 37:
            setDirection('left');
            break;
        case 38:
            setDirection('up');
            break;
        case 39:
            setDirection('right');
            break;
        case 40:
            setDirection('down');
            break;
        case 13:
            if (!game.running || game.gameOver) {
                resetGame();
                startGame();
            }
            break;
        case 10009:
            tizen.application.getCurrentApplication().exit();
            break;
        default:
            console.log('Key code : ' + e.keyCode);
            break;
    }
}

function resetGame() {
    game.snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 }
    ];
    game.direction = 'right';
    game.nextDirection = 'right';
    game.score = 0;
    game.running = false;
    game.gameOver = false;
    messageEl && (messageEl.textContent = 'Press CENTER/OK to start');
    scoreEl && (scoreEl.textContent = 'Score: ' + game.score);
    placeApple();
}

function startGame() {
    if (game.timerId) {
        clearInterval(game.timerId);
    }
    game.running = true;
    game.gameOver = false;
    messageEl.textContent = 'Game started. Use remote arrows to move.';
    playStartSound();
    game.timerId = setInterval(gameLoop, game.speed);
}

function stopGame() {
    game.running = false;
    if (game.timerId) {
        clearInterval(game.timerId);
        game.timerId = null;
    }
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

function gameLoop() {
    if (!game.running) {
        return;
    }
    updateSnake();
    draw();
}

function setDirection(dir) {
    var opposite = {
        left: 'right',
        right: 'left',
        up: 'down',
        down: 'up'
    };
    if (opposite[dir] === game.direction) {
        return;
    }
    game.nextDirection = dir;
}

function updateSnake() {
    if (game.gameOver) {
        return;
    }

    var head = { x: game.snake[0].x, y: game.snake[0].y };
    game.direction = game.nextDirection;

    switch (game.direction) {
        case 'left':
            head.x -= 1;
            break;
        case 'right':
            head.x += 1;
            break;
        case 'up':
            head.y -= 1;
            break;
        case 'down':
            head.y += 1;
            break;
    }

    if (head.x < 0) {
        head.x = game.gridSize - 1;
    } else if (head.x >= game.gridSize) {
        head.x = 0;
    }
    if (head.y < 0) {
        head.y = game.gridSize - 1;
    } else if (head.y >= game.gridSize) {
        head.y = 0;
    }

    if (isCollision(head)) {
        gameOver();
        return;
    }

    game.snake.unshift(head);

    if (head.x === game.apple.x && head.y === game.apple.y) {
        game.score += 1;
        scoreEl.textContent = 'Score: ' + game.score;
        playEatSound();
        placeApple();
    } else {
        game.snake.pop();
    }
}

function isCollision(position) {
    return game.snake.some(function(segment) {
        return segment.x === position.x && segment.y === position.y;
    });
}

function gameOver() {
    stopGame();
    game.gameOver = true;
    messageEl.textContent = 'Game over! Press CENTER/OK to restart.';
    playGameOverSound();
}

function placeApple() {
    var valid = false;
    while (!valid) {
        var x = Math.floor(Math.random() * game.gridSize);
        var y = Math.floor(Math.random() * game.gridSize);
        valid = !game.snake.some(function(segment) {
            return segment.x === x && segment.y === y;
        });
        if (valid) {
            game.apple.x = x;
            game.apple.y = y;
        }
    }
}

function draw() {
    if (!ctx) {
        return;
    }

    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var cell = game.cellSize;
    for (var x = 0; x < game.gridSize; x += 1) {
        for (var y = 0; y < game.gridSize; y += 1) {
            ctx.strokeStyle = '#222';
            ctx.lineWidth = 1;
            ctx.strokeRect(x * cell, y * cell, cell, cell);
        }
    }

    ctx.fillStyle = '#c33';
    ctx.fillRect(game.apple.x * cell + 2, game.apple.y * cell + 2, cell - 4, cell - 4);

    game.snake.forEach(function(segment, index) {
        ctx.fillStyle = index === 0 ? '#9bff00' : '#52b700';
        ctx.fillRect(segment.x * cell + 2, segment.y * cell + 2, cell - 4, cell - 4);
    });
}

window.onload = init;
