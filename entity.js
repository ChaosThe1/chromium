// Entity class - represents each grappling orb

class Entity {
    constructor(config) {
        this.id = config.id;
        this.name = config.name;
        this.color = config.color;
        this.mass = config.mass;
        this.radius = config.radius_px;
        this.maxSpeed = config.maxSpeed_px_s;
        this.restTetherLength = config.restTetherLength_px;
        this.tetherStrength = config.tetherStrength_k;
        this.tetherDamping = config.tetherDamping;
        this.maxTethers = config.maxTethers;
        this.tetherSnapMultiplier = config.tetherSnapMultiplier;
        this.restitution = config.restitution;
        this.trailBaseWidth = config.trailBaseWidth_px;

        // State
        this.pos = new Vec2(config.startPos[0], config.startPos[1]);
        this.vel = new Vec2(0, 0);
        this.angle = 0;
        this.angularVel = 0;
        this.hp = config.hp;

        // Tethers
        this.tethers = [];

        // Trail
        this.trailBuffer = new CircularBuffer(100);
        this.lastTrailTime = 0;

        // Visual
        this.glowIntensity = 1.0;
        this.pulseTimer = 0;
        this.hitFlashTimer = 0;

        // Stats
        this.lastHitTime = 0;
        this.comboCount = 0;
    }

    update(dt, perlin, currentTime) {
        // Visual rotation
        this.angle += this.angularVel * dt;
        this.angularVel *= 0.98;

        // Update pulse
        if (this.pulseTimer > 0) {
            this.pulseTimer -= dt;
        }

        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer -= dt;
        }

        // Trail sampling
        if (currentTime - this.lastTrailTime >= 0.012) {
            const speed = this.vel.length();
            const width = this.trailBaseWidth * clamp(speed / this.maxSpeed, 0.3, 2.0);

            this.trailBuffer.push({
                pos: this.pos.clone(),
                timestamp: currentTime,
                width: width,
                alpha: 1.0
            });

            this.lastTrailTime = currentTime;
        }

        // Clean old trail samples
        this.trailBuffer.filter(sample => currentTime - sample.timestamp < 0.6);
    }

    addTether(target, L0, k, damping) {
        if (this.tethers.length >= this.maxTethers) {
            return false;
        }

        this.tethers.push({
            target: target,
            L0: L0,
            k: k,
            damping: damping,
            blendTimer: 0,
            blendDuration: randomRange(0.08, 0.14)
        });

        return true;
    }

    removeTether(index) {
        if (index >= 0 && index < this.tethers.length) {
            this.tethers.splice(index, 1);
        }
    }

    clearTethers() {
        this.tethers = [];
    }

    getTetherCount() {
        return this.tethers.length;
    }

    applyImpulse(impulse) {
        this.vel = this.vel.add(impulse);

        // Clamp to max speed
        const speed = this.vel.length();
        if (speed > this.maxSpeed) {
            this.vel = this.vel.normalize().mul(this.maxSpeed);
        }
    }

    triggerPulse() {
        this.pulseTimer = 0.3;
    }

    triggerHitFlash() {
        this.hitFlashTimer = 0.15;
    }

    getPulseScale() {
        if (this.pulseTimer > 0) {
            const t = 1 - (this.pulseTimer / 0.3);
            if (t < 0.5) {
                return 1 + easeOutQuad(t * 2) * 0.3;
            } else {
                return 1.3 - easeInQuad((t - 0.5) * 2) * 0.3;
            }
        }
        return 1.0;
    }

    getHitFlashAlpha() {
        if (this.hitFlashTimer > 0) {
            return this.hitFlashTimer / 0.15;
        }
        return 0;
    }
}

// Entity archetypes (scaled for 540x960 canvas)
const ENTITY_ARCHETYPES = [
    {
        id: "E1",
        name: "GlintCore",
        color: "#7BEAFF",
        mass: 1.0,
        radius_px: 22,
        maxSpeed_px_s: 1320,
        restTetherLength_px: 102,
        tetherStrength_k: 380,
        tetherDamping: 0.1,
        maxTethers: 2,
        tetherSnapMultiplier: 2.2,
        restitution: 1.03,
        trailBaseWidth_px: 7,
        hp: 1000
    },
    {
        id: "E2",
        name: "ArcSprite",
        color: "#B8FF7A",
        mass: 0.72,
        radius_px: 19,
        maxSpeed_px_s: 1560,
        restTetherLength_px: 84,
        tetherStrength_k: 520,
        tetherDamping: 0.08,
        maxTethers: 2,
        tetherSnapMultiplier: 2.4,
        restitution: 1.05,
        trailBaseWidth_px: 6,
        hp: 850
    },
    {
        id: "E3",
        name: "WhipNode",
        color: "#FFD58A",
        mass: 0.85,
        radius_px: 20,
        maxSpeed_px_s: 1440,
        restTetherLength_px: 90,
        tetherStrength_k: 560,
        tetherDamping: 0.06,
        maxTethers: 2,
        tetherSnapMultiplier: 2.5,
        restitution: 1.04,
        trailBaseWidth_px: 8,
        hp: 900
    },
    {
        id: "E4",
        name: "BloomWeft",
        color: "#C88CFF",
        mass: 1.1,
        radius_px: 25,
        maxSpeed_px_s: 1260,
        restTetherLength_px: 102,
        tetherStrength_k: 420,
        tetherDamping: 0.12,
        maxTethers: 2,
        tetherSnapMultiplier: 2.2,
        restitution: 1.02,
        trailBaseWidth_px: 9,
        hp: 1100
    }
];
