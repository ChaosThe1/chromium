// VFX Manager for particles, effects, and audio

class VFXManager {
    constructor() {
        this.particles = [];
        this.flashes = [];
        this.shockwaves = [];
        this.damageNumbers = [];
        this.ribbonFlashes = [];

        this.timeScale = 1.0;
        this.targetTimeScale = 1.0;
        this.slowMotionTimer = 0;

        this.particleBudget = 900;
        this.lodTier = 'TIER_0_FULL';

        this.cameraZoomRequest = null;

        // Audio (mock - would integrate Web Audio API)
        this.audioEnabled = false;
    }

    update(dt) {
        const effectiveDt = dt * this.timeScale;

        // Update time scale
        if (this.slowMotionTimer > 0) {
            this.slowMotionTimer -= dt;
            if (this.slowMotionTimer <= 0) {
                this.targetTimeScale = 1.0;
            }
        }

        this.timeScale = lerp(this.timeScale, this.targetTimeScale, 0.1);

        // Update particles
        this.particles = this.particles.filter(p => {
            p.life -= effectiveDt;
            p.pos = p.pos.add(p.vel.mul(effectiveDt));
            p.vel = p.vel.mul(0.98);
            p.alpha = p.life / p.maxLife;
            return p.life > 0;
        });

        // Update flashes
        this.flashes = this.flashes.filter(f => {
            f.life -= effectiveDt;
            f.alpha = f.life / f.maxLife;
            f.scale = 1 + (1 - f.alpha) * 2;
            return f.life > 0;
        });

        // Update shockwaves
        this.shockwaves = this.shockwaves.filter(s => {
            s.life -= effectiveDt;
            s.alpha = s.life / s.maxLife;
            s.radius += s.expansionSpeed * effectiveDt;
            return s.life > 0;
        });

        // Update damage numbers
        this.damageNumbers = this.damageNumbers.filter(d => {
            d.life -= effectiveDt;
            d.pos.y -= 60 * effectiveDt;
            d.alpha = d.life / d.maxLife;

            // Pop animation
            if (d.life > d.maxLife * 0.85) {
                const t = 1 - (d.life - d.maxLife * 0.85) / (d.maxLife * 0.15);
                d.scale = 0.5 + easeOutQuad(t) * 0.8;
            } else if (d.life > d.maxLife * 0.7) {
                const t = 1 - (d.life - d.maxLife * 0.7) / (d.maxLife * 0.15);
                d.scale = 1.3 - easeInQuad(t) * 0.3;
            }

            return d.life > 0;
        });

        // Update ribbon flashes
        this.ribbonFlashes = this.ribbonFlashes.filter(r => {
            r.life -= effectiveDt;
            r.alpha = r.life / r.maxLife;
            return r.life > 0;
        });

        // LOD management
        this.updateLOD();
    }

    updateLOD() {
        const totalParticles = this.particles.length + this.shockwaves.length * 20 + this.flashes.length;

        if (totalParticles <= 600) {
            this.lodTier = 'TIER_0_FULL';
        } else if (totalParticles <= 900) {
            this.lodTier = 'TIER_1_REDUCED';
            // Reduce particles
            if (this.particles.length > 400) {
                this.particles = this.particles.slice(0, 400);
            }
        } else {
            this.lodTier = 'TIER_2_MINIMAL';
            // Aggressive culling
            this.particles = this.particles.slice(0, 200);
            this.shockwaves = this.shockwaves.slice(0, 3);
        }
    }

    spawnCollisionVFX(pos, intensity, color1, color2, currentTime) {
        // 1. Core flash
        this.flashes.push({
            pos: pos.clone(),
            life: randomRange(0.06, 0.12),
            maxLife: randomRange(0.06, 0.12),
            color: '#FFFFFF',
            scale: intensity / 1200,
            alpha: 1.0
        });

        // 2. Shockwave
        if (intensity > 400 && this.shockwaves.length < 5) {
            const lifetime = this.lodTier === 'TIER_0_FULL' ? 0.38 : 0.26;
            this.shockwaves.push({
                pos: pos.clone(),
                life: lifetime,
                maxLife: lifetime,
                color: blendColors(color1, color2),
                radius: 0,
                maxRadius: 120 + intensity * 0.1,
                expansionSpeed: (120 + intensity * 0.1) / lifetime,
                alpha: 1.0
            });
        }

        // 3. Debris particles
        const debrisCount = this.lodTier === 'TIER_0_FULL' ?
            Math.min(Math.floor(intensity / 150), 8) :
            Math.min(Math.floor(intensity / 150), 4);

        for (let i = 0; i < debrisCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = randomRange(200, 600);
            const vel = new Vec2(Math.cos(angle) * speed, Math.sin(angle) * speed);

            this.particles.push({
                pos: pos.clone(),
                vel: vel,
                life: 0.35,
                maxLife: 0.35,
                color: blendColors(color1, color2, Math.random()),
                size: randomRange(3, 8),
                alpha: 1.0
            });
        }
    }

    spawnRibbonFlash(pos, color) {
        this.ribbonFlashes.push({
            pos: pos.clone(),
            life: randomRange(0.4, 0.9),
            maxLife: randomRange(0.4, 0.9),
            color: color,
            alpha: 1.0,
            intensity: 1.5
        });
    }

    spawnDamageNumber(pos, damage, isCrit) {
        this.damageNumbers.push({
            pos: pos.clone(),
            damage: damage,
            life: 0.6,
            maxLife: 0.6,
            color: isCrit ? '#FFD700' : '#FFFFFF',
            scale: isCrit ? 1.5 : 1.0,
            alpha: 1.0,
            isCrit: isCrit
        });
    }

    triggerSlowMotion(timeScale, duration) {
        this.targetTimeScale = timeScale;
        this.slowMotionTimer = duration;
    }

    requestCameraZoom(pos, intensity) {
        this.cameraZoomRequest = { pos: pos, intensity: intensity };
    }

    getCameraZoomRequest() {
        const request = this.cameraZoomRequest;
        this.cameraZoomRequest = null;
        return request;
    }

    playSound(type, pos, vel = null) {
        // Mock audio - would use Web Audio API
        if (!this.audioEnabled) return;

        // console.log(`Sound: ${type} at ${pos.x}, ${pos.y}`);
    }

    getParticleCount() {
        return this.particles.length + this.shockwaves.length + this.flashes.length + this.damageNumbers.length;
    }

    getLODTier() {
        return this.lodTier;
    }

    getTimeScale() {
        return this.timeScale;
    }

    clear() {
        this.particles = [];
        this.flashes = [];
        this.shockwaves = [];
        this.damageNumbers = [];
        this.ribbonFlashes = [];
    }
}

// Micro-event scheduler for TikTok retention
class MicroEventScheduler {
    constructor() {
        this.timeSinceLastEvent = 0;
        this.currentPhase = 0;
        this.phases = [
            { timeRange: [0, 2.5], cadence: 0.4, name: 'HOOK' },
            { timeRange: [2.5, 9.0], cadence: 0.35, name: 'ESCALATION' },
            { timeRange: [9.0, 15.0], cadence: 0.3, name: 'CLIMAX' }
        ];
    }

    update(dt, entities, currentTime) {
        this.timeSinceLastEvent += dt;

        // Determine current phase
        for (let i = 0; i < this.phases.length; i++) {
            const phase = this.phases[i];
            if (currentTime >= phase.timeRange[0] && currentTime < phase.timeRange[1]) {
                this.currentPhase = i;
                break;
            }
        }

        const phase = this.phases[this.currentPhase];

        if (this.timeSinceLastEvent >= phase.cadence) {
            this.triggerMicroEvent(entities);
            this.timeSinceLastEvent = 0;
        }
    }

    triggerMicroEvent(entities) {
        const eventType = randomChoice([
            'pulse',
            'trail_flash',
            'micro_spin'
        ]);

        const entity = randomChoice(entities);

        switch (eventType) {
            case 'pulse':
                entity.triggerPulse();
                break;
            case 'trail_flash':
                // Handled by renderer
                break;
            case 'micro_spin':
                entity.angularVel += randomRange(-0.5, 0.5);
                break;
        }
    }
}
