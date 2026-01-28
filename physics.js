// Physics engine for tether forces and collisions

class PhysicsEngine {
    constructor(config) {
        this.physicsDt = config.physics_dt || 1/60;
        this.solverSubsteps = config.solver_substeps || 3;
        this.dampingGlobal = config.damping_global || 0.1;
        this.damageThreshold = config.damageThreshold || 360;
        this.releaseFactor = config.releaseFactor || 1.3;
    }

    update(entities, anchors, dt, perlin, currentTime, vfxManager) {
        const dtSub = this.physicsDt / this.solverSubsteps;

        for (let step = 0; step < this.solverSubsteps; step++) {
            // Update each entity
            for (let entity of entities) {
                this.updateEntity(entity, anchors, dtSub, perlin, currentTime, vfxManager);
            }

            // Handle collisions
            for (let i = 0; i < entities.length; i++) {
                for (let j = i + 1; j < entities.length; j++) {
                    this.handleCollision(entities[i], entities[j], currentTime, vfxManager);
                }
            }
        }
    }

    updateEntity(entity, anchors, dt, perlin, currentTime, vfxManager) {
        // Compute net tether forces
        let F_net = new Vec2(0, 0);

        for (let i = entity.tethers.length - 1; i >= 0; i--) {
            const tether = entity.tethers[i];
            const result = this.computeTetherForce(entity, tether, perlin, currentTime);

            if (result.shouldDetach) {
                // Release impulse
                const impulse = result.normal.mul(result.releaseImpulse);
                entity.applyImpulse(impulse);
                entity.removeTether(i);

                // VFX
                vfxManager.spawnRibbonFlash(entity.pos, entity.color);
                vfxManager.playSound('release', entity.pos, entity.vel);

                continue;
            }

            F_net = F_net.add(result.force);
        }

        // Check for new tether attachments
        this.checkAttachment(entity, anchors, perlin, currentTime, vfxManager);

        // Add small perlin nudge for organic motion
        const nudge = new Vec2(
            perlin.fast(currentTime, entity.id, 0),
            perlin.fast(currentTime, entity.id, 1)
        ).mul(5.0);
        F_net = F_net.add(nudge);

        // Integrate velocity (semi-implicit Euler)
        const acceleration = F_net.mul(1 / entity.mass);
        entity.vel = entity.vel.add(acceleration.mul(dt));

        // Apply global damping
        entity.vel = entity.vel.mul(1 - this.dampingGlobal * dt);

        // Clamp to max speed
        const speed = entity.vel.length();
        if (speed > entity.maxSpeed) {
            entity.vel = entity.vel.normalize().mul(entity.maxSpeed);
        }

        // Integrate position
        entity.pos = entity.pos.add(entity.vel.mul(dt));
    }

    computeTetherForce(entity, tether, perlin, currentTime) {
        const targetPos = tether.target.pos;
        const d = targetPos.sub(entity.pos);
        const L = d.length();
        const n = L > 0 ? d.normalize() : new Vec2(0, -1);

        // Raw Hooke tension
        const T_raw = (L - tether.L0) * tether.k;

        // Smooth clamp
        const T_clamped = smoothClamp(T_raw, 0, tether.k * 1.9);

        // Damping force
        const v_along = entity.vel.dot(n);
        const damping_force = -tether.damping * v_along * tether.k;

        const T_final = T_clamped + damping_force;

        // Force vector
        const force = n.mul(T_final);

        // Check for detach
        const snapThreshold = tether.L0 * entity.tetherSnapMultiplier;
        const perlinRelease = perlin.midNorm(currentTime, entity.id, tether.target.id);
        const releaseWindow = perlinRelease > 0.88;

        let shouldDetach = L > snapThreshold || releaseWindow;
        let releaseImpulse = 0;

        if (shouldDetach) {
            const releaseFactorMod = lerp(1.05, this.releaseFactor, perlin.midNorm(currentTime, entity.id));
            releaseImpulse = (T_final * releaseFactorMod) / entity.mass;
        }

        return {
            force: force,
            tension: T_final,
            shouldDetach: shouldDetach,
            releaseImpulse: releaseImpulse,
            normal: n
        };
    }

    checkAttachment(entity, anchors, perlin, currentTime, vfxManager) {
        if (entity.getTetherCount() >= entity.maxTethers) {
            return;
        }

        for (let anchor of anchors) {
            // Skip if already attached to this anchor
            const alreadyAttached = entity.tethers.some(t => t.target.id === anchor.id);
            if (alreadyAttached) continue;

            const dist = entity.pos.distanceTo(anchor.pos);
            const attachThreshold = entity.restTetherLength * 1.08;

            if (dist < attachThreshold) {
                const perlinValue = perlin.midNorm(currentTime, entity.id, anchor.id);
                const attachProbability = 0.65 + 0.25 * perlinValue;

                if (Math.random() < attachProbability * 0.4) { // Attachment chance per frame
                    entity.addTether(
                        anchor,
                        entity.restTetherLength,
                        entity.tetherStrength,
                        entity.tetherDamping
                    );

                    vfxManager.playSound('attach', entity.pos);
                    break;
                }
            }
        }
    }

    handleCollision(entityA, entityB, currentTime, vfxManager) {
        const dist = entityA.pos.distanceTo(entityB.pos);
        const minDist = entityA.radius + entityB.radius;

        if (dist < minDist) {
            const N = entityB.pos.sub(entityA.pos).normalize();
            const penetration = minDist - dist;

            // Relative velocity along normal
            const relV = entityB.vel.sub(entityA.vel).dot(N);

            if (relV < 0) { // Approaching
                // Restitution
                const e = clamp(Math.min(entityA.restitution, entityB.restitution), 1.0, 1.06);

                // Impulse magnitude
                const J = -(1 + e) * relV / (1 / entityA.mass + 1 / entityB.mass);

                // Apply impulse
                entityA.vel = entityA.vel.sub(N.mul(J / entityA.mass));
                entityB.vel = entityB.vel.add(N.mul(J / entityB.mass));

                // Energy boost for spectacle
                const energyBoost = 1.015;
                entityA.vel = entityA.vel.mul(energyBoost);
                entityB.vel = entityB.vel.mul(energyBoost);

                // Visual spin
                entityA.angularVel += (Math.random() - 0.5) * Math.abs(relV) * 0.015;
                entityB.angularVel -= (Math.random() - 0.5) * Math.abs(relV) * 0.015;

                // Check for damage threshold
                const impactSpeed = Math.abs(relV);
                if (impactSpeed > this.damageThreshold) {
                    const collisionPos = entityA.pos.add(entityB.pos).mul(0.5);

                    entityA.triggerHitFlash();
                    entityB.triggerHitFlash();

                    vfxManager.spawnCollisionVFX(
                        collisionPos,
                        impactSpeed,
                        entityA.color,
                        entityB.color,
                        currentTime
                    );

                    // Check for damage and crit
                    this.checkDamageAndCrit(entityA, entityB, impactSpeed, collisionPos, currentTime, vfxManager);
                }
            }

            // Positional correction
            const correction = N.mul(penetration * 0.5);
            entityA.pos = entityA.pos.sub(correction);
            entityB.pos = entityB.pos.add(correction);
        }
    }

    checkDamageAndCrit(attacker, target, impactSpeed, pos, currentTime, vfxManager) {
        const S = clamp(impactSpeed / 1200, 0, 3);

        // Tension quality
        let Q = 0;
        if (attacker.tethers.length > 0) {
            const tether = attacker.tethers[0];
            const L = attacker.pos.distanceTo(tether.target.pos);
            const T = (L - tether.L0) * tether.k;
            Q = clamp(T / (tether.k * tether.L0), 0, 2);
        }

        const baseScale = 11.0;
        let damage = Math.round(baseScale * attacker.mass * S * (1 + 0.25 * Q));

        // Crit chance
        const critChance = 0.06 + S * 0.04 + Q * 0.02;
        const isCrit = Math.random() < critChance;

        if (isCrit) {
            const critMultiplier = 1 + clamp(0.6 + S * 0.45, 0, 3.0);
            damage *= critMultiplier;

            // Trigger slow motion
            vfxManager.triggerSlowMotion(0.28, 0.18);

            // Camera zoom
            vfxManager.requestCameraZoom(pos, impactSpeed);
        }

        // Spawn damage number
        vfxManager.spawnDamageNumber(pos, damage, isCrit);

        target.hp -= damage;
    }
}
