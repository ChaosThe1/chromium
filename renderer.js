// Renderer - handles all canvas drawing

class Renderer {
    constructor(canvas, camera) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.camera = camera;

        this.width = canvas.width;
        this.height = canvas.height;
    }

    clear() {
        // Background gradient
        const gradient = this.ctx.createRadialGradient(
            this.width / 2, this.height / 2, 0,
            this.width / 2, this.height / 2, this.height / 1.5
        );
        gradient.addColorStop(0, '#0F1520');
        gradient.addColorStop(1, '#0A0E1A');

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);
    }

    render(entities, anchors, vfxManager) {
        this.clear();

        const transform = this.camera.getTransform();

        this.ctx.save();
        this.ctx.translate(this.width / 2, this.height / 2);
        this.ctx.scale(transform.zoom, transform.zoom);
        this.ctx.translate(-transform.x, -transform.y);

        // Render anchors
        this.renderAnchors(anchors);

        // Render tethers
        this.renderTethers(entities);

        // Render trails
        this.renderTrails(entities);

        // Render entities
        this.renderEntities(entities);

        // Render VFX particles
        this.renderVFX(vfxManager);

        this.ctx.restore();

        // Render damage numbers (screen space)
        this.renderDamageNumbers(vfxManager.damageNumbers, transform);
    }

    renderAnchors(anchors) {
        for (let anchor of anchors) {
            // Outer glow
            this.ctx.save();
            this.ctx.globalAlpha = 0.4;
            this.ctx.fillStyle = '#7BEAFF';
            this.ctx.shadowBlur = 20;
            this.ctx.shadowColor = '#7BEAFF';
            this.ctx.beginPath();
            this.ctx.arc(anchor.pos.x, anchor.pos.y, 12, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();

            // Core
            this.ctx.fillStyle = '#FFFFFF';
            this.ctx.beginPath();
            this.ctx.arc(anchor.pos.x, anchor.pos.y, 6, 0, Math.PI * 2);
            this.ctx.fill();

            // Rim
            this.ctx.strokeStyle = '#7BEAFF';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(anchor.pos.x, anchor.pos.y, 8, 0, Math.PI * 2);
            this.ctx.stroke();
        }
    }

    renderTethers(entities) {
        for (let entity of entities) {
            for (let tether of entity.tethers) {
                const target = tether.target.pos;

                // Calculate tension color
                const L = entity.pos.distanceTo(target);
                const strain = clamp((L - tether.L0) / tether.L0, 0, 1);

                const rgb = hexToRgb(entity.color);
                const alpha = 0.3 + strain * 0.5;

                this.ctx.save();
                this.ctx.globalAlpha = alpha;
                this.ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`;
                this.ctx.lineWidth = 2 + strain * 4;
                this.ctx.shadowBlur = 10 + strain * 10;
                this.ctx.shadowColor = entity.color;

                this.ctx.beginPath();
                this.ctx.moveTo(entity.pos.x, entity.pos.y);
                this.ctx.lineTo(target.x, target.y);
                this.ctx.stroke();
                this.ctx.restore();
            }
        }
    }

    renderTrails(entities) {
        for (let entity of entities) {
            if (entity.trailBuffer.length < 2) continue;

            this.ctx.save();
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';

            const rgb = hexToRgb(entity.color);

            // Draw trail as connected segments
            for (let i = 1; i < entity.trailBuffer.length; i++) {
                const prev = entity.trailBuffer.get(i - 1);
                const curr = entity.trailBuffer.get(i);

                const alpha = curr.alpha * 0.6;
                const width = curr.width;

                this.ctx.globalAlpha = alpha;
                this.ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`;
                this.ctx.lineWidth = width;
                this.ctx.shadowBlur = width * 2;
                this.ctx.shadowColor = entity.color;

                this.ctx.beginPath();
                this.ctx.moveTo(prev.pos.x, prev.pos.y);
                this.ctx.lineTo(curr.pos.x, curr.pos.y);
                this.ctx.stroke();
            }

            this.ctx.restore();
        }
    }

    renderEntities(entities) {
        for (let entity of entities) {
            const pulseScale = entity.getPulseScale();
            const radius = entity.radius * pulseScale;

            this.ctx.save();
            this.ctx.translate(entity.pos.x, entity.pos.y);
            this.ctx.rotate(entity.angle);

            // Outer glow
            this.ctx.globalAlpha = 0.6 * entity.glowIntensity;
            this.ctx.fillStyle = entity.color;
            this.ctx.shadowBlur = radius * 1.5;
            this.ctx.shadowColor = entity.color;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2);
            this.ctx.fill();

            // Main body
            this.ctx.globalAlpha = 1.0;
            this.ctx.fillStyle = entity.color;
            this.ctx.shadowBlur = radius * 0.8;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
            this.ctx.fill();

            // Inner core (brighter)
            const gradient = this.ctx.createRadialGradient(
                -radius * 0.3, -radius * 0.3, 0,
                0, 0, radius
            );
            gradient.addColorStop(0, '#FFFFFF');
            gradient.addColorStop(0.5, entity.color);
            gradient.addColorStop(1, entity.color);

            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
            this.ctx.fill();

            // Rim light
            this.ctx.globalAlpha = 0.8;
            this.ctx.strokeStyle = '#FFFFFF';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
            this.ctx.stroke();

            // Hit flash
            const flashAlpha = entity.getHitFlashAlpha();
            if (flashAlpha > 0) {
                this.ctx.globalAlpha = flashAlpha;
                this.ctx.fillStyle = '#FFFFFF';
                this.ctx.beginPath();
                this.ctx.arc(0, 0, radius * 1.2, 0, Math.PI * 2);
                this.ctx.fill();
            }

            this.ctx.restore();
        }
    }

    renderVFX(vfxManager) {
        // Render shockwaves
        for (let shockwave of vfxManager.shockwaves) {
            this.ctx.save();
            this.ctx.globalAlpha = shockwave.alpha * 0.6;
            this.ctx.strokeStyle = shockwave.color;
            this.ctx.lineWidth = 3;
            this.ctx.shadowBlur = 15;
            this.ctx.shadowColor = shockwave.color;

            this.ctx.beginPath();
            this.ctx.arc(shockwave.pos.x, shockwave.pos.y, shockwave.radius, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.restore();
        }

        // Render flashes
        for (let flash of vfxManager.flashes) {
            this.ctx.save();
            this.ctx.globalAlpha = flash.alpha;
            this.ctx.fillStyle = flash.color;
            this.ctx.shadowBlur = 30;
            this.ctx.shadowColor = flash.color;

            this.ctx.beginPath();
            this.ctx.arc(flash.pos.x, flash.pos.y, 15 * flash.scale, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        }

        // Render particles
        for (let particle of vfxManager.particles) {
            this.ctx.save();
            this.ctx.globalAlpha = particle.alpha * 0.8;
            this.ctx.fillStyle = particle.color;
            this.ctx.shadowBlur = particle.size * 2;
            this.ctx.shadowColor = particle.color;

            this.ctx.beginPath();
            this.ctx.arc(particle.pos.x, particle.pos.y, particle.size, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        }
    }

    renderDamageNumbers(damageNumbers, transform) {
        this.ctx.save();
        this.ctx.font = 'bold 32px "Courier New"';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';

        for (let dmg of damageNumbers) {
            // Convert world to screen space
            const screenPos = this.camera.worldToScreen(dmg.pos, this.width, this.height);

            this.ctx.save();
            this.ctx.globalAlpha = dmg.alpha;

            const scale = dmg.scale;
            const fontSize = 32 * scale;
            this.ctx.font = `bold ${fontSize}px "Courier New"`;

            // Shadow for readability
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = '#000000';
            this.ctx.fillStyle = dmg.color;

            if (dmg.isCrit) {
                this.ctx.strokeStyle = '#FF0000';
                this.ctx.lineWidth = 2;
                this.ctx.strokeText(dmg.damage.toString(), screenPos.x, screenPos.y);
            }

            this.ctx.fillText(dmg.damage.toString(), screenPos.x, screenPos.y);
            this.ctx.restore();
        }

        this.ctx.restore();
    }
}
