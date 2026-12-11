/* ==========================================================================
   AETHER ARENA — Mech Entity, Combat Kits, Buffs & Match Stats
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Mech = class Mech {
  constructor(id, mechId, spawn) {
    this.id = id;
    this.def = Aether.Config.MECHS[mechId] || Aether.Config.MECHS.vanguard;
    this.colors = Aether.Config.PLAYER_COLORS[id];

    this.x = spawn.x;
    this.y = spawn.y;
    this.angle = spawn.angle;
    this.radius = Aether.Config.PLAYER_RADIUS;

    this.vx = 0;
    this.vy = 0;
    this.kbVx = 0;
    this.kbVy = 0;

    this.maxHp = this.def.maxHp;
    this.hp = this.maxHp;
    this.maxShield = this.def.maxShield;
    this.shield = this.maxShield;
    this.shieldRegenDelay = 0;

    this.alive = true;

    // Cooldowns & Meters
    this.fireTimer = 0;
    this.skillTimer = 0;
    this.dashTimer = 0;
    this.dashActiveTimer = 0;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.invulnTimer = 0;
    this.ultCharge = 0; // 0 to 100

    // Buffs & Status Effects
    this.overdriveTimer = 0;
    this.hasteTimer = 0;
    this.fortressTimer = 0;
    this.slowTimer = 0;
    this.stunTimer = 0;
    this.teleCooldown = 0;
    this.boostTimer = 0;
    this.hitFlashTimer = 0;

    // Per-round / match stats
    this.stats = {
      damageDealt: 0,
      damageTaken: 0,
      shotsFired: 0,
      shotsHit: 0,
      ultsUsed: 0,
      dashesUsed: 0,
      powerUpsGrabbed: 0,
    };
  }

  resetForRound(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.angle = spawn.angle;
    this.vx = 0;
    this.vy = 0;
    this.kbVx = 0;
    this.kbVy = 0;
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.shieldRegenDelay = 0;
    this.alive = true;

    this.fireTimer = 0;
    this.skillTimer = 0;
    this.dashTimer = 0;
    this.dashActiveTimer = 0;
    this.invulnTimer = 0;
    this.overdriveTimer = 0;
    this.hasteTimer = 0;
    this.fortressTimer = 0;
    this.slowTimer = 0;
    this.stunTimer = 0;
    this.teleCooldown = 0;
    this.boostTimer = 0;
    this.hitFlashTimer = 0;
  }

  update(dt, input, opponent, arena, settings, onFeedEvent) {
    if (!this.alive) return;

    // Timers
    const cdMult = this.hasteTimer > 0 ? 1.6 : 1.0;
    if (this.fireTimer > 0) this.fireTimer -= dt * (this.hasteTimer > 0 || this.fortressTimer > 0 ? 1.85 : 1);
    if (this.skillTimer > 0) this.skillTimer = Math.max(0, this.skillTimer - dt * cdMult);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt * cdMult);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.hasteTimer > 0) this.hasteTimer = Math.max(0, this.hasteTimer - dt);
    if (this.fortressTimer > 0) this.fortressTimer = Math.max(0, this.fortressTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.teleCooldown > 0) this.teleCooldown = Math.max(0, this.teleCooldown - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    // Passive Ult Charge
    this.ultCharge = Math.min(100, this.ultCharge + Aether.Config.ULT_PASSIVE_RATE * dt);

    // Shield Regeneration
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + 9 * dt);
    }

    // Auto-aim gently toward opponent when not moving, or face movement + opponent tracking
    if (opponent && opponent.alive) {
      this.angle = Math.atan2(opponent.y - this.y, opponent.x - this.x);
    }

    // Stunned?
    if (this.stunTimer > 0) {
      this.vx *= 0.85;
      this.vy *= 0.85;
    } else if (this.dashActiveTimer > 0) {
      this.dashActiveTimer -= dt;
      this.vx = this.dashDirX * this.def.dashSpeed;
      this.vy = this.dashDirY * this.def.dashSpeed;
      if (Math.random() < 0.75) {
        Aether.Particles.spawnAfterimage(this.x, this.y, this.angle, this.radius, this.colors.primary);
      }
    } else {
      let speedMult = 1.0;
      if (this.overdriveTimer > 0) speedMult *= 1.2;
      if (this.fortressTimer > 0) speedMult *= 1.35;
      if (this.boostTimer > 0) speedMult *= 1.55;
      if (this.slowTimer > 0) speedMult *= 0.55;

      const targetVx = input.moveX * this.def.speed * speedMult;
      const targetVy = input.moveY * this.def.speed * speedMult;
      const accel = 14;
      this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
      this.vy += (targetVy - this.vy) * Math.min(1, accel * dt);

      // Dash trigger
      if (input.dash && this.dashTimer <= 0) {
        this.performDash(input.moveX, input.moveY);
      }

      // Primary fire
      if (input.fire && this.fireTimer <= 0) {
        this.firePrimary();
      }

      // Tactical Skill
      if (input.skill && this.skillTimer <= 0) {
        this.useSkill(opponent, arena, settings);
      }

      // Ultimate
      if (input.ult && this.ultCharge >= 100) {
        this.useUltimate(opponent, arena, settings, onFeedEvent);
      }
    }

    // Apply Knockback decay
    this.x += (this.vx + this.kbVx) * dt;
    this.y += (this.vy + this.kbVy) * dt;
    this.kbVx *= Math.pow(0.05, dt);
    this.kbVy *= Math.pow(0.05, dt);

    // Arena Collisions
    arena.collideEntity(this);

    // Arena Hazards, Boost Pads & Teleporters
    this.checkArenaInteractions(dt, arena, settings);
  }

  checkArenaInteractions(dt, arena, settings) {
    for (const h of arena.hazards) {
      if (this.x > h.x && this.x < h.x + h.w && this.y > h.y && this.y < h.y + h.h) {
        if (h.type === 'plasma') {
          this.applyDamage(h.dps * dt, 0, settings, { silent: true });
        } else if (h.type === 'emp') {
          this.slowTimer = Math.max(this.slowTimer, 0.35);
          this.applyDamage(h.dps * dt, 0, settings, { silent: true });
        }
      }
    }

    for (const b of arena.boostPads) {
      if (Math.hypot(this.x - b.x, this.y - b.y) <= b.r + this.radius * 0.6) {
        this.boostTimer = 1.25;
        this.kbVx += b.vx * 240;
        this.kbVy += b.vy * 240;
      }
    }

    if (this.teleCooldown <= 0) {
      for (const t of arena.teleporters) {
        if (Math.hypot(this.x - t.x, this.y - t.y) <= t.r) {
          this.x = t.targetX;
          this.y = t.targetY;
          this.teleCooldown = 2.5;
          Aether.Audio.teleport();
          Aether.Particles.spawnRing(t.x, t.y, 44, t.color, 0.3, 3);
          Aether.Particles.spawnRing(t.targetX, t.targetY, 44, t.color, 0.3, 3);
          break;
        }
      }
    }
  }

  performDash(moveX, moveY) {
    let dx = moveX;
    let dy = moveY;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(this.angle);
      dy = Math.sin(this.angle);
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    this.dashActiveTimer = this.def.dashDuration;
    this.invulnTimer = this.def.dashDuration + 0.05;
    this.dashTimer = this.def.dashCooldown;
    this.stats.dashesUsed++;

    Aether.Audio.dash();
    Aether.Particles.spawnDirectional(this.x, this.y, Math.atan2(-dy, -dx), 0.8, this.colors.primary, 10, 220, 3, 0.25);
  }

  firePrimary() {
    this.fireTimer = this.def.fireRate;
    const muzzleDist = this.radius + 10;
    const mx = this.x + Math.cos(this.angle) * muzzleDist;
    const my = this.y + Math.sin(this.angle) * muzzleDist;

    const pellets = this.def.pellets || 1;
    const spread = this.def.spread || 0;

    for (let i = 0; i < pellets; i++) {
      const offset = pellets === 1 ? 0 : (i - (pellets - 1) / 2) * spread;
      const ang = this.angle + offset;
      Aether.Projectiles.spawn({
        ownerId: this.id,
        x: mx,
        y: my,
        vx: Math.cos(ang) * this.def.projectileSpeed,
        vy: Math.sin(ang) * this.def.projectileSpeed,
        radius: this.def.projectileRadius,
        damage: this.def.projectileDamage,
        color: this.colors.primary,
        kind: 'bullet',
        life: 1.9,
      });
      this.stats.shotsFired++;
    }

    Aether.Audio.shoot(this.def.id);
    Aether.Particles.spawnDirectional(mx, my, this.angle, 0.5, this.colors.primary, 4, 160, 2.5, 0.16);
  }

  useSkill(opponent, arena, settings) {
    this.skillTimer = this.def.skillCooldown;
    Aether.Audio.skill();

    if (this.def.id === 'vanguard') {
      // Aegis Pulse: clears nearby enemy projectiles + AoE knockback
      const pulseRadius = 155;
      Aether.Particles.spawnRing(this.x, this.y, pulseRadius, this.colors.primary, 0.35, 5);
      Aether.Projectiles.clearEnemyProjectilesInRadius(this.x, this.y, pulseRadius, this.id);
      if (opponent && opponent.alive) {
        const dist = Math.hypot(opponent.x - this.x, opponent.y - this.y);
        if (dist <= pulseRadius + opponent.radius) {
          const ang = Math.atan2(opponent.y - this.y, opponent.x - this.x);
          opponent.applyDamage(18, this.id, settings, {
            kbX: Math.cos(ang) * 440,
            kbY: Math.sin(ang) * 440,
          });
          this.stats.damageDealt += 18;
        }
      }
    } else if (this.def.id === 'phantom') {
      // Phase Blade: returning boomerang
      Aether.Projectiles.spawn({
        ownerId: this.id,
        x: this.x + Math.cos(this.angle) * 28,
        y: this.y + Math.sin(this.angle) * 28,
        vx: Math.cos(this.angle) * 690,
        vy: Math.sin(this.angle) * 690,
        radius: 10,
        damage: 20,
        color: '#b16dff',
        kind: 'boomerang',
        life: 1.35,
        pierce: true,
        slowDuration: 1.8,
      });
    } else if (this.def.id === 'titan') {
      // Magma Mortar
      Aether.Projectiles.spawn({
        ownerId: this.id,
        x: this.x + Math.cos(this.angle) * 30,
        y: this.y + Math.sin(this.angle) * 30,
        vx: Math.cos(this.angle) * 460,
        vy: Math.sin(this.angle) * 460,
        radius: 11,
        damage: 32,
        color: '#ff9f1c',
        kind: 'mortar',
        life: 0.95,
        aoeRadius: 115,
      });
    } else if (this.def.id === 'volt') {
      // EMP Mine
      Aether.Projectiles.spawn({
        ownerId: this.id,
        x: this.x,
        y: this.y,
        vx: 0,
        vy: 0,
        radius: 12,
        damage: 22,
        color: '#2ee59d',
        kind: 'mine',
        life: 10.0,
        armTimer: 0.55,
        aoeRadius: 95,
        stunDuration: 0.9,
      });
    }
  }

  useUltimate(opponent, arena, settings, onFeedEvent) {
    this.ultCharge = 0;
    this.stats.ultsUsed++;
    Aether.Audio.ult();
    Aether.Particles.addShake(9, settings.shake);
    Aether.Particles.spawnRing(this.x, this.y, 90, '#ffbe3b', 0.4, 5);
    if (onFeedEvent) onFeedEvent(`P${this.id} unleashed ${this.def.ultName.toUpperCase()}!`, '#ffbe3b');

    if (this.def.id === 'vanguard') {
      // Orbital Barrage: 7 homing missiles
      for (let i = 0; i < 7; i++) {
        const spreadAng = this.angle + (i - 3) * 0.24;
        Aether.Projectiles.spawn({
          ownerId: this.id,
          x: this.x + Math.cos(spreadAng) * 26,
          y: this.y + Math.sin(spreadAng) * 26,
          vx: Math.cos(spreadAng) * 460,
          vy: Math.sin(spreadAng) * 460,
          radius: 7,
          damage: 11,
          color: '#ffbe3b',
          kind: 'missile',
          life: 2.6,
          homingStrength: 4.2,
        });
      }
    } else if (this.def.id === 'phantom') {
      // Singularity Rail: instant arena-wide piercing beam
      const hitPt = arena.raycastWall(this.x, this.y, this.angle, 1600);
      Aether.Particles.spawnBeam(this.x, this.y, hitPt.x, hitPt.y, '#b16dff', 22, 0.35);
      Aether.Particles.addHitStop(0.06, settings.shake);

      if (opponent && opponent.alive && opponent.invulnTimer <= 0) {
        // Point-to-segment distance check
        const dist = pointToSegmentDistance(opponent.x, opponent.y, this.x, this.y, hitPt.x, hitPt.y);
        if (dist <= opponent.radius + 12) {
          opponent.applyDamage(48, this.id, settings, {
            kbX: Math.cos(this.angle) * 260,
            kbY: Math.sin(this.angle) * 260,
          });
          this.stats.damageDealt += 48;
          this.stats.shotsHit++;
        }
      }
    } else if (this.def.id === 'titan') {
      // Fortress Overdrive
      this.shield = Math.min(this.maxShield + 50, this.shield + 50);
      this.fortressTimer = 5.5;
    } else if (this.def.id === 'volt') {
      // Tempest Nova: 16-way spiral bolts + speed surge
      this.hasteTimer = Math.max(this.hasteTimer, 3.5);
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + this.angle;
        Aether.Projectiles.spawn({
          ownerId: this.id,
          x: this.x + Math.cos(ang) * 24,
          y: this.y + Math.sin(ang) * 24,
          vx: Math.cos(ang) * 620,
          vy: Math.sin(ang) * 620,
          radius: 6,
          damage: 13,
          color: '#2ee59d',
          kind: 'bullet',
          life: 1.6,
        });
      }
    }
  }

  applyPowerUp(kind) {
    this.stats.powerUpsGrabbed++;
    if (kind === 'heal') {
      this.hp = Math.min(this.maxHp, this.hp + 35);
    } else if (kind === 'overdrive') {
      this.overdriveTimer = 7.0;
    } else if (kind === 'shield') {
      this.shield = Math.min(this.maxShield + 45, this.shield + 45);
    } else if (kind === 'haste') {
      this.hasteTimer = 6.5;
    }
  }

  applyDamage(amount, attackerId, settings, opts = {}) {
    if (!this.alive || this.invulnTimer > 0) return;

    const dmg = amount;
    this.stats.damageTaken += dmg;
    this.shieldRegenDelay = 3.2;

    if (!opts.silent) {
      this.hitFlashTimer = 0.1;
      Aether.Audio.hit(this.shield > 0);
      Aether.Particles.spawnText(
        this.x,
        this.y - 14,
        `-${Math.round(dmg)}`,
        this.shield > 0 ? '#74c0fc' : '#ff6b6b',
        15,
        settings.dmgNums
      );
    }

    if (opts.kbX) this.kbVx += opts.kbX;
    if (opts.kbY) this.kbVy += opts.kbY;
    if (opts.slow) this.slowTimer = Math.max(this.slowTimer, opts.slow);
    if (opts.stun) this.stunTimer = Math.max(this.stunTimer, opts.stun);

    // Ult charge gain from taking damage
    if (attackerId > 0) {
      this.ultCharge = Math.min(100, this.ultCharge + dmg * Aether.Config.ULT_DAMAGE_TAKEN_MULT);
    }

    let remaining = dmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }

    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      Aether.Audio.explosion();
      Aether.Particles.addShake(16, settings.shake);
      Aether.Particles.addHitStop(0.09, settings.shake);
      Aether.Particles.spawnBurst(this.x, this.y, this.colors.primary, 42, 80, 420, 5, 0.7);
      Aether.Particles.spawnRing(this.x, this.y, 130, '#ffffff', 0.45, 6);
    }
  }
};

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}
