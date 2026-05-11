export class BackgroundScene {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas ? canvas.getContext('2d') : null;
        this.pixelRatio = 1;
        this.width = 0;
        this.height = 0;
        this.blocks = [];
        this.resizeHandler = this.resize.bind(this);
    }

    start() {
        if (!this.canvas || !this.ctx) {
            return;
        }

        window.addEventListener('resize', this.resizeHandler);
        this.resize();
    }

    resize() {
        this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth || document.documentElement.clientWidth || 1280;
        this.height = window.innerHeight || document.documentElement.clientHeight || 720;
        this.canvas.width = Math.floor(this.width * this.pixelRatio);
        this.canvas.height = Math.floor(this.height * this.pixelRatio);
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';
        this.ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
        this.blocks = this.createBlocks();
        this.draw();
    }

    createBlocks() {
        var blocks = [];
        var baseUnit = Math.max(34, Math.min(58, this.width / 25));
        var rows = Math.ceil(this.height / (baseUnit * 0.6));
        var columns = Math.ceil(this.width / (baseUnit * 1.2)) + 2;
        var center = this.width / 2;
        var row;
        var col;

        for (row = 0; row < rows; row += 1) {
            var y = this.height - row * baseUnit * 0.46 + baseUnit * 0.3;
            var rowOffset = row % 2 === 0 ? 0 : baseUnit * 0.58;
            var fade = 1 - row / rows;

            for (col = -1; col < columns; col += 1) {
                var x = col * baseUnit * 1.16 + rowOffset;
                var distance = Math.abs(x - center) / center;
                var heightFactor = 0.45 + this.random(row, col, 1) * 1.15;
                var blockHeight = baseUnit * heightFactor * (0.9 + fade * 0.9);
                var depth = baseUnit * (0.46 + this.random(row, col, 2) * 0.25);
                var width = baseUnit * (0.86 + this.random(row, col, 3) * 0.34);

                if (distance < 1.12 && this.random(row, col, 4) > row / rows * 0.35) {
                    blocks.push({
                        x: x,
                        y: y,
                        width: width,
                        depth: depth,
                        height: blockHeight,
                        tone: 0.42 + fade * 0.25 + this.random(row, col, 5) * 0.18,
                        alpha: Math.max(0.14, fade * 0.64)
                    });
                }
            }
        }

        blocks.sort(function(a, b) {
            return a.y - b.y;
        });

        return blocks;
    }

    draw() {
        var ctx = this.ctx;
        var gradient = ctx.createLinearGradient(0, 0, 0, this.height);

        gradient.addColorStop(0, '#161816');
        gradient.addColorStop(0.46, '#1f1d18');
        gradient.addColorStop(1, '#0d0f0d');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        this.drawAtmosphere();

        this.blocks.forEach(function(block) {
            this.drawBlock(block);
        }, this);

        this.drawVignette();
        this.drawEdgeBorder();
    }

    drawAtmosphere() {
        var ctx = this.ctx;
        var glow = ctx.createRadialGradient(
            this.width * 0.5,
            this.height * 0.72,
            0,
            this.width * 0.5,
            this.height * 0.72,
            this.width * 0.74
        );

        glow.addColorStop(0, 'rgba(108, 178, 155, 0.2)');
        glow.addColorStop(0.42, 'rgba(180, 165, 112, 0.09)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    drawBlock(block) {
        var ctx = this.ctx;
        var topY = block.y - block.height;
        var halfW = block.width / 2;
        var halfD = block.depth / 2;
        var shadow = ctx.createRadialGradient(block.x, block.y, 0, block.x, block.y, block.width * 1.15);

        shadow.addColorStop(0, 'rgba(0, 0, 0, ' + 0.24 * block.alpha + ')');
        shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shadow;
        ctx.fillRect(block.x - block.width, block.y - block.depth, block.width * 2, block.depth * 2.2);

        this.drawFace([
            [block.x - halfW, topY],
            [block.x, topY + halfD],
            [block.x, block.y + halfD],
            [block.x - halfW, block.y]
        ], this.color(68, 76, 69, block.tone * 0.78, block.alpha));

        this.drawFace([
            [block.x, topY + halfD],
            [block.x + halfW, topY],
            [block.x + halfW, block.y],
            [block.x, block.y + halfD]
        ], this.color(38, 43, 40, block.tone * 0.78, block.alpha));

        this.drawFace([
            [block.x - halfW, topY],
            [block.x, topY - halfD],
            [block.x + halfW, topY],
            [block.x, topY + halfD]
        ], this.color(142, 135, 107, block.tone, block.alpha));

        ctx.strokeStyle = 'rgba(225, 238, 205, ' + 0.12 * block.alpha + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(block.x - halfW, topY);
        ctx.lineTo(block.x, topY - halfD);
        ctx.lineTo(block.x + halfW, topY);
        ctx.lineTo(block.x, topY + halfD);
        ctx.closePath();
        ctx.stroke();
    }

    drawFace(points, fillStyle) {
        var ctx = this.ctx;
        var i;

        ctx.fillStyle = fillStyle;
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (i = 1; i < points.length; i += 1) {
            ctx.lineTo(points[i][0], points[i][1]);
        }
        ctx.closePath();
        ctx.fill();
    }

    drawVignette() {
        var ctx = this.ctx;
        var gradient = ctx.createRadialGradient(
            this.width * 0.5,
            this.height * 0.48,
            this.width * 0.1,
            this.width * 0.5,
            this.height * 0.48,
            this.width * 0.78
        );

        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.72, 'rgba(0, 0, 0, 0.16)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    drawEdgeBorder() {
        var ctx = this.ctx;
        var borderSize = Math.max(18, Math.min(42, this.width * 0.018));
        var left = ctx.createLinearGradient(0, 0, borderSize, 0);
        var right = ctx.createLinearGradient(this.width, 0, this.width - borderSize, 0);
        var top = ctx.createLinearGradient(0, 0, 0, borderSize);
        var bottom = ctx.createLinearGradient(0, this.height, 0, this.height - borderSize);

        left.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
        left.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = left;
        ctx.fillRect(0, 0, borderSize, this.height);

        right.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
        right.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = right;
        ctx.fillRect(this.width - borderSize, 0, borderSize, this.height);

        top.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
        top.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, this.width, borderSize);

        bottom.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
        bottom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bottom;
        ctx.fillRect(0, this.height - borderSize, this.width, borderSize);
    }

    color(r, g, b, tone, alpha) {
        var scale = Math.max(0.1, tone);

        return 'rgba(' +
            Math.round(r * scale) + ', ' +
            Math.round(g * scale) + ', ' +
            Math.round(b * scale) + ', ' +
            alpha + ')';
    }

    random(row, col, salt) {
        var x = Math.sin(row * 127.1 + col * 311.7 + salt * 74.7) * 43758.5453;

        return x - Math.floor(x);
    }
}
