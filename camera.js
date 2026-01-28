// Dynamic camera system for smooth tracking and framing

class Camera {
    constructor(config) {
        this.pos = new Vec2(270, 480);
        this.targetPos = new Vec2(270, 480);
        this.zoom = 1.0;
        this.targetZoom = 1.0;

        this.lerpPosSpeed = config.lerp_pos || 0.12;
        this.lerpZoomSpeed = config.lerp_zoom || 0.08;
        this.padding = config.padding || 120;

        this.shakemagnitude = 0;
        this.shakeDecay = 0.92;

        // Cinematic effects
        this.zoomOffset = 0;
        this.posOffset = new Vec2(0, 0);
        this.effectTimer = 0;
        this.effectDuration = 0;

        // Bounds
        this.arenaWidth = config.arena_width || 900;
        this.arenaHeight = config.arena_height || 1600;
    }

    update(entities, anchors, dt, perlin, currentTime) {
        // Compute weighted center of activity
        let totalWeight = 0;
        let weightedPos = new Vec2(0, 0);

        for (let entity of entities) {
            const speed = entity.vel.length();
            const weight = entity.mass * clamp(speed / 220, 0.6, 2.0);
            weightedPos = weightedPos.add(entity.pos.mul(weight));
            totalWeight += weight;
        }

        this.targetPos = weightedPos.mul(1 / totalWeight);

        // Smooth lerp
        this.pos.x = lerp(this.pos.x, this.targetPos.x, this.lerpPosSpeed);
        this.pos.y = lerp(this.pos.y, this.targetPos.y, this.lerpPosSpeed);

        // Compute bounding box
        const bbox = this.computeBoundingBox(entities, anchors);
        this.targetZoom = this.computeZoomToFit(bbox);

        // Smooth zoom
        this.zoom = lerp(this.zoom, this.targetZoom, this.lerpZoomSpeed);

        // Apply cinematic effects
        if (this.effectTimer > 0) {
            const t = 1 - (this.effectTimer / this.effectDuration);
            const eased = easeOutQuad(t);

            this.zoom += this.zoomOffset * (1 - eased);
            this.pos = this.pos.add(this.posOffset.mul(1 - eased));

            this.effectTimer -= dt;
        }

        // Perlin micro-jitter
        const jitter = new Vec2(
            perlin.fast(currentTime, 'camera', 0),
            perlin.fast(currentTime, 'camera', 1)
        ).mul(2.0);

        this.pos = this.pos.add(jitter);

        // Camera shake
        if (this.shakemagnitude > 0) {
            const shakeX = (Math.random() - 0.5) * this.shakemagnitude * 10;
            const shakeY = (Math.random() - 0.5) * this.shakemagnitude * 10;
            this.pos = this.pos.add(new Vec2(shakeX, shakeY));

            this.shakeDecay *= this.shakeDecay;
        }

        // Enforce arena bounds
        this.enforceArenaBounds();
    }

    computeBoundingBox(entities, anchors) {
        let minX = Infinity, minY = Infinity;
        let maxX = -Infinity, maxY = -Infinity;

        for (let entity of entities) {
            minX = Math.min(minX, entity.pos.x - entity.radius);
            minY = Math.min(minY, entity.pos.y - entity.radius);
            maxX = Math.max(maxX, entity.pos.x + entity.radius);
            maxY = Math.max(maxY, entity.pos.y + entity.radius);
        }

        for (let anchor of anchors) {
            minX = Math.min(minX, anchor.pos.x);
            minY = Math.min(minY, anchor.pos.y);
            maxX = Math.max(maxX, anchor.pos.x);
            maxY = Math.max(maxY, anchor.pos.y);
        }

        return { minX, minY, maxX, maxY };
    }

    computeZoomToFit(bbox) {
        const width = bbox.maxX - bbox.minX + this.padding * 2;
        const height = bbox.maxY - bbox.minY + this.padding * 2;

        const zoomX = this.arenaWidth / width;
        const zoomY = this.arenaHeight / height;

        return clamp(Math.min(zoomX, zoomY), 0.5, 1.5);
    }

    enforceArenaBounds() {
        const halfWidth = (this.arenaWidth / this.zoom) / 2;
        const halfHeight = (this.arenaHeight / this.zoom) / 2;

        this.pos.x = clamp(this.pos.x, halfWidth, this.arenaWidth - halfWidth);
        this.pos.y = clamp(this.pos.y, halfHeight, this.arenaHeight - halfHeight);
    }

    triggerCritZoom(eventPos, intensity) {
        this.zoomOffset = -0.08; // Zoom in 8%
        this.posOffset = eventPos.sub(this.pos).mul(0.15);
        this.effectTimer = 0.12;
        this.effectDuration = 0.12;

        this.shakemagnitude = clamp(intensity * 0.02, 0, 1.2);
    }

    addShake(magnitude) {
        this.shakemagnitude = Math.min(this.shakemagnitude + magnitude, 1.5);
    }

    getTransform() {
        return {
            x: this.pos.x,
            y: this.pos.y,
            zoom: this.zoom
        };
    }

    worldToScreen(worldPos, canvasWidth, canvasHeight) {
        const relX = (worldPos.x - this.pos.x) * this.zoom + canvasWidth / 2;
        const relY = (worldPos.y - this.pos.y) * this.zoom + canvasHeight / 2;
        return new Vec2(relX, relY);
    }

    screenToWorld(screenPos, canvasWidth, canvasHeight) {
        const worldX = (screenPos.x - canvasWidth / 2) / this.zoom + this.pos.x;
        const worldY = (screenPos.y - canvasHeight / 2) / this.zoom + this.pos.y;
        return new Vec2(worldX, worldY);
    }
}
