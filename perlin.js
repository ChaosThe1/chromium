// Perlin Noise implementation for smooth organic randomness

class PerlinNoise {
    constructor(seed = null) {
        this.seed = seed || Math.floor(Math.random() * 1000000);
        this.p = this.buildPermutationTable();
    }

    buildPermutationTable() {
        const p = [];
        const rng = new SeededRandom(this.seed);

        for (let i = 0; i < 256; i++) {
            p[i] = i;
        }

        // Shuffle
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(rng.next() * (i + 1));
            [p[i], p[j]] = [p[j], p[i]];
        }

        // Duplicate for wrapping
        for (let i = 0; i < 256; i++) {
            p[256 + i] = p[i];
        }

        return p;
    }

    fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    grad(hash, x) {
        return (hash & 1) === 0 ? x : -x;
    }

    noise1D(x) {
        const X = Math.floor(x) & 255;
        x -= Math.floor(x);

        const u = this.fade(x);

        const a = this.p[X];
        const b = this.p[X + 1];

        return lerp(
            this.grad(this.p[a], x),
            this.grad(this.p[b], x - 1),
            u
        );
    }

    noise2D(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;

        x -= Math.floor(x);
        y -= Math.floor(y);

        const u = this.fade(x);
        const v = this.fade(y);

        const a = this.p[X] + Y;
        const aa = this.p[a];
        const ab = this.p[a + 1];
        const b = this.p[X + 1] + Y;
        const ba = this.p[b];
        const bb = this.p[b + 1];

        return lerp(
            lerp(
                this.grad2D(this.p[aa], x, y),
                this.grad2D(this.p[ba], x - 1, y),
                u
            ),
            lerp(
                this.grad2D(this.p[ab], x, y - 1),
                this.grad2D(this.p[bb], x - 1, y - 1),
                u
            ),
            v
        );
    }

    grad2D(hash, x, y) {
        const h = hash & 3;
        const u = h < 2 ? x : y;
        const v = h < 2 ? y : x;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }
}

class PerlinBands {
    constructor(seed = null) {
        this.perlin = new PerlinNoise(seed);

        // Frequency bands (Hz)
        this.slowBand = { min: 0.03, max: 0.12 };
        this.midBand = { min: 0.4, max: 1.2 };
        this.fastBand = { min: 2.0, max: 5.0 };
    }

    slow(t, ...seeds) {
        const offset = hash(...seeds) * 1000;
        const freq = lerp(this.slowBand.min, this.slowBand.max, hash(seeds[0] || 0));
        return this.perlin.noise1D(t * freq + offset);
    }

    mid(t, ...seeds) {
        const offset = hash(...seeds) * 1000;
        const freq = lerp(this.midBand.min, this.midBand.max, hash(seeds[0] || 0));
        return this.perlin.noise1D(t * freq + offset);
    }

    fast(t, ...seeds) {
        const offset = hash(...seeds) * 1000;
        const freq = lerp(this.fastBand.min, this.fastBand.max, hash(seeds[0] || 0));
        return this.perlin.noise1D(t * freq + offset) * 0.1; // Scaled tiny
    }

    slow2D(t, index, axis) {
        const freq = lerp(this.slowBand.min, this.slowBand.max, hash(index, axis));
        return this.perlin.noise2D(t * freq, index * 10 + axis * 100);
    }

    mid2D(t, index, axis) {
        const freq = lerp(this.midBand.min, this.midBand.max, hash(index, axis));
        return this.perlin.noise2D(t * freq, index * 10 + axis * 100);
    }

    // Normalized to [0, 1]
    slowNorm(t, ...seeds) {
        return (this.slow(t, ...seeds) + 1) * 0.5;
    }

    midNorm(t, ...seeds) {
        return (this.mid(t, ...seeds) + 1) * 0.5;
    }

    fastNorm(t, ...seeds) {
        return (this.fast(t, ...seeds) + 0.1) * 5;
    }
}
