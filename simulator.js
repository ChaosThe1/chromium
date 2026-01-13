// Main simulator class - orchestrates all components

class VertexTetherSimulator {
    constructor(config = {}) {
        this.config = {
            seed: config.seed || null,
            physics_dt: 1/60,
            solver_substeps: 3,
            damping_global: 0.05,
            arena_width: 540,
            arena_height: 960,
            ...config
        };

        // Initialize random
        this.seed = this.config.seed;
        this.perlin = new PerlinBands(this.seed);

        // Time
        this.time = 0;
        this.isPaused = false;

        // Initialize components
        this.initAnchors();
        this.initEntities();

        this.physics = new PhysicsEngine({
            physics_dt: this.config.physics_dt,
            solver_substeps: this.config.solver_substeps,
            damping_global: this.config.damping_global,
            damageThreshold: 360,
            releaseFactor: config.releaseFactor || 1.3
        });

        this.camera = new Camera({
            lerp_pos: 0.12,
            lerp_zoom: 0.08,
            padding: 120,
            arena_width: this.config.arena_width,
            arena_height: this.config.arena_height
        });

        this.vfxManager = new VFXManager();
        this.microEventScheduler = new MicroEventScheduler();

        // Stats
        this.frameCount = 0;
        this.lastFpsTime = performance.now();
        this.fps = 60;
    }

    initAnchors() {
        this.anchors = [
            { id: "A1", basePos: new Vec2(270, 108), driftAmplitude: 15, pos: new Vec2(270, 108) },
            { id: "A2", basePos: new Vec2(108, 252), driftAmplitude: 18, pos: new Vec2(108, 252) },
            { id: "A3", basePos: new Vec2(432, 252), driftAmplitude: 18, pos: new Vec2(432, 252) },
            { id: "A4", basePos: new Vec2(162, 600), driftAmplitude: 21, pos: new Vec2(162, 600) },
            { id: "A5", basePos: new Vec2(378, 600), driftAmplitude: 21, pos: new Vec2(378, 600) },
            { id: "A6", basePos: new Vec2(270, 852), driftAmplitude: 12, pos: new Vec2(270, 852) }
        ];
    }

    initEntities() {
        this.entities = [];

        // Spawn positions (arranged in a pattern)
        const spawnPositions = [
            [270, 360],
            [192, 480],
            [348, 480],
            [270, 600]
        ];

        // Initial anchor assignments for each entity
        const initialAnchors = [0, 1, 2, 4]; // A1, A2, A3, A5

        for (let i = 0; i < 4; i++) {
            const archetype = { ...ENTITY_ARCHETYPES[i] };
            archetype.startPos = spawnPositions[i];

            const entity = new Entity(archetype);

            // Attach to initial anchor
            const anchor = this.anchors[initialAnchors[i]];
            entity.addTether(
                anchor,
                entity.restTetherLength,
                entity.tetherStrength,
                entity.tetherDamping
            );

            this.entities.push(entity);
        }
    }

    update(dt) {
        if (this.isPaused) return;

        // Apply time scale from VFX (slow motion)
        const effectiveDt = dt * this.vfxManager.getTimeScale();

        // Update anchor drift
        for (let anchor of this.anchors) {
            const driftX = this.perlin.slow2D(this.time, anchor.id, 0) * anchor.driftAmplitude;
            const driftY = this.perlin.slow2D(this.time, anchor.id, 1) * anchor.driftAmplitude;
            anchor.pos = anchor.basePos.add(new Vec2(driftX, driftY));
        }

        // Update physics
        this.physics.update(
            this.entities,
            this.anchors,
            effectiveDt,
            this.perlin,
            this.time,
            this.vfxManager
        );

        // Update entities
        for (let entity of this.entities) {
            entity.update(effectiveDt, this.perlin, this.time);
        }

        // Update camera
        this.camera.update(this.entities, this.anchors, effectiveDt, this.perlin, this.time);

        // Handle camera zoom requests from VFX
        const zoomRequest = this.vfxManager.getCameraZoomRequest();
        if (zoomRequest) {
            this.camera.triggerCritZoom(zoomRequest.pos, zoomRequest.intensity);
        }

        // Update VFX
        this.vfxManager.update(effectiveDt);

        // Update micro-event scheduler
        this.microEventScheduler.update(effectiveDt, this.entities, this.time);

        // Advance time
        this.time += effectiveDt;

        // Update FPS counter
        this.frameCount++;
        const now = performance.now();
        if (now - this.lastFpsTime >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsTime = now;
        }
    }

    render(renderer) {
        renderer.render(this.entities, this.anchors, this.vfxManager);
    }

    pause() {
        this.isPaused = true;
    }

    resume() {
        this.isPaused = false;
    }

    togglePause() {
        this.isPaused = !this.isPaused;
    }

    restart(newSeed = null) {
        this.time = 0;
        this.seed = newSeed;
        this.perlin = new PerlinBands(newSeed);
        this.initAnchors();
        this.initEntities();
        this.vfxManager.clear();
        this.camera.pos = new Vec2(270, 480);
        this.camera.zoom = 1.0;
    }

    updatePhysicsParams(params) {
        if (params.springK !== undefined) {
            for (let entity of this.entities) {
                entity.tetherStrength = params.springK;
                for (let tether of entity.tethers) {
                    tether.k = params.springK;
                }
            }
        }

        if (params.mass !== undefined) {
            for (let entity of this.entities) {
                entity.mass = params.mass;
            }
        }

        if (params.releaseFactor !== undefined) {
            this.physics.releaseFactor = params.releaseFactor;
        }
    }

    getStats() {
        return {
            fps: this.fps,
            time: this.time.toFixed(1),
            particles: this.vfxManager.getParticleCount(),
            lod: this.vfxManager.getLODTier(),
            timeScale: this.vfxManager.getTimeScale().toFixed(2)
        };
    }
}
