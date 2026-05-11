export class SnakeGame {
    constructor(options) {
        var config = options || {};

        this.gridSize = 20;
        this.cellSize = 30;
        this.snake = [];
        this.apple = { x: 0, y: 0 };
        this.direction = 'right';
        this.nextDirection = 'right';
        this.score = 0;
        this.running = false;
        this.gameOver = false;
        this.speed = config.speed || 120;

        this.reset();
    }

    reset() {
        this.snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        this.direction = 'right';
        this.nextDirection = 'right';
        this.score = 0;
        this.running = false;
        this.gameOver = false;
        this.placeApple();
    }

    start() {
        this.running = true;
        this.gameOver = false;
    }

    stop() {
        this.running = false;
    }

    setDirection(dir) {
        var opposite = {
            left: 'right',
            right: 'left',
            up: 'down',
            down: 'up'
        };

        if (opposite[dir] === this.direction) {
            return;
        }

        this.nextDirection = dir;
    }

    update() {
        var result = {
            ateApple: false,
            gameOver: false
        };

        if (!this.running || this.gameOver) {
            return result;
        }

        var head = { x: this.snake[0].x, y: this.snake[0].y };
        this.direction = this.nextDirection;

        switch (this.direction) {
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
            head.x = this.gridSize - 1;
        } else if (head.x >= this.gridSize) {
            head.x = 0;
        }
        if (head.y < 0) {
            head.y = this.gridSize - 1;
        } else if (head.y >= this.gridSize) {
            head.y = 0;
        }

        if (this.isCollision(head)) {
            this.running = false;
            this.gameOver = true;
            result.gameOver = true;
            return result;
        }

        this.snake.unshift(head);

        if (head.x === this.apple.x && head.y === this.apple.y) {
            this.score += 1;
            result.ateApple = true;
            this.placeApple();
        } else {
            this.snake.pop();
        }

        return result;
    }

    isCollision(position) {
        return this.snake.some(function(segment) {
            return segment.x === position.x && segment.y === position.y;
        });
    }

    placeApple() {
        var valid = false;
        while (!valid) {
            var x = Math.floor(Math.random() * this.gridSize);
            var y = Math.floor(Math.random() * this.gridSize);
            valid = !this.snake.some(function(segment) {
                return segment.x === x && segment.y === y;
            });
            if (valid) {
                this.apple.x = x;
                this.apple.y = y;
            }
        }
    }

    draw(ctx, canvas) {
        if (!ctx) {
            return;
        }

        ctx.fillStyle = '#121411';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        var cell = this.cellSize;
        for (var x = 0; x < this.gridSize; x += 1) {
            for (var y = 0; y < this.gridSize; y += 1) {
                ctx.strokeStyle = '#252a22';
                ctx.lineWidth = 1;
                ctx.strokeRect(x * cell, y * cell, cell, cell);
            }
        }

        ctx.fillStyle = '#d85b4a';
        ctx.fillRect(this.apple.x * cell + 2, this.apple.y * cell + 2, cell - 4, cell - 4);

        this.snake.forEach(function(segment, index) {
            ctx.fillStyle = index === 0 ? '#bdfc5a' : '#5abf61';
            ctx.fillRect(segment.x * cell + 2, segment.y * cell + 2, cell - 4, cell - 4);
        });
    }

    getScore() {
        return this.score;
    }

    getSpeed() {
        return this.speed;
    }

    isRunning() {
        return this.running;
    }

    isGameOver() {
        return this.gameOver;
    }
}
