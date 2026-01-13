// Utility functions for Vertex Tether simulator

class Vec2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    clone() {
        return new Vec2(this.x, this.y);
    }

    add(v) {
        return new Vec2(this.x + v.x, this.y + v.y);
    }

    sub(v) {
        return new Vec2(this.x - v.x, this.y - v.y);
    }

    mul(scalar) {
        return new Vec2(this.x * scalar, this.y * scalar);
    }

    dot(v) {
        return this.x * v.x + this.y * v.y;
    }

    length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const len = this.length();
        if (len > 0) {
            return new Vec2(this.x / len, this.y / len);
        }
        return new Vec2(0, -1);
    }

    distanceTo(v) {
        return Math.sqrt((this.x - v.x) ** 2 + (this.y - v.y) ** 2);
    }

    toArray() {
        return [this.x, this.y];
    }
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function smoothClamp(value, min, max) {
    if (value <= min) return min;
    if (value >= max) return max;

    // S-curve smoothstep
    let t = (value - min) / (max - min);
    t = t * t * (3 - 2 * t);
    return min + t * (max - min);
}

function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
}

function easeInQuad(t) {
    return t * t;
}

function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function randomRange(min, max) {
    return min + Math.random() * (max - min);
}

function randomChoice(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function hash(...values) {
    let h = 0;
    const str = values.join(',');
    for (let i = 0; i < str.length; i++) {
        h = ((h << 5) - h) + str.charCodeAt(i);
        h = h & h;
    }
    return Math.abs(h) / 2147483647;
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : { r: 255, g: 255, b: 255 };
}

function rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function blendColors(color1, color2, t = 0.5) {
    const c1 = hexToRgb(color1);
    const c2 = hexToRgb(color2);

    return rgbToHex(
        Math.round(lerp(c1.r, c2.r, t)),
        Math.round(lerp(c1.g, c2.g, t)),
        Math.round(lerp(c1.b, c2.b, t))
    );
}

class SeededRandom {
    constructor(seed) {
        this.seed = seed || Math.floor(Math.random() * 1000000);
        this.current = this.seed;
    }

    next() {
        this.current = (this.current * 9301 + 49297) % 233280;
        return this.current / 233280;
    }

    range(min, max) {
        return min + this.next() * (max - min);
    }

    choice(array) {
        return array[Math.floor(this.next() * array.length)];
    }

    reset() {
        this.current = this.seed;
    }
}

class CircularBuffer {
    constructor(maxSize) {
        this.maxSize = maxSize;
        this.buffer = [];
    }

    push(item) {
        this.buffer.push(item);
        if (this.buffer.length > this.maxSize) {
            this.buffer.shift();
        }
    }

    get(index) {
        return this.buffer[index];
    }

    get length() {
        return this.buffer.length;
    }

    filter(fn) {
        this.buffer = this.buffer.filter(fn);
    }

    forEach(fn) {
        this.buffer.forEach(fn);
    }

    clear() {
        this.buffer = [];
    }
}
