/* ==========================================================================
   AETHER ARENA — Arena Geometry, Crates, Hazards, Teleporters & Power-Ups
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Arena = (function () {
  let current = null;
  let walls = [];
  let crates = [];
  let hazards = [];
  let boostPads = [];
  let teleporters = [];
  let powerUps = [];
  let powerUpSpawnTimer = 6;
  let suddenDeathRadius = 9999;
  let suddenDeathActive = false;

  function load(arenaId, settings) {
    const template = Aether.Config.ARENAS[arenaId] || Aether.Config.ARENAS.nexus;
    current = template;
    walls = template.walls.map((w) => ({ ...w }));
    crates = template.crates.map((c) => ({ ...c, maxHp: c.hp }));
    hazards = settings.hazards ? template.hazards.map((h) => ({ ...h })) : [];
    boostPads = template.boostPads.map((b) => ({ ...b }));
    teleporters = template.teleporters.map((t) => ({ ...t }));
    powerUps = [];
    powerUpSpawnTimer = getPowerUpInterval(settings.powerupFreq);
    suddenDeathRadius = Math.hypot(Aether.Config.ARENA_WIDTH / 2, Aether.Config.ARENA_HEIGHT / 2) + 40;
    suddenDeathActive = false;
  }

  function getPowerUpInterval(freq) {
    if (freq === 'off') return 99999;
    if (freq === 'low') return 14;
    if (freq === 'high') return 5.5;
    return 9.0;
  }

  function damageCrate(crate, dmg) {
    if (crate.hp <= 0) return;
    crate.hp -= dmg;
    if (crate.hp <= 0) {
      crate.hp = 0;
      Aether.Audio.explosion();
      Aether.Particles.spawnBurst(crate.x + crate.w / 2, crate.y + crate.h / 2, '#ffbe3b', 18, 60, 240, 4, 0.45);
      // 35% chance to drop a power-up
      if (Math.random() < 0.35) {
        spawnPowerUpAt(crate.x + crate.w / 2, crate.y + crate.h / 2);
      }
    }
  }

  function spawnPowerUpAt(x, y) {
    const keys = Object.keys(Aether.Config.POWERUPS);
    const kind = keys[Math.floor(Math.random() * keys.length)];
    const def = Aether.Config.POWERUPS[kind];
    powerUps.push({
      x,
      y,
      r: 17,
      kind,
      def,
      bobPhase: Math.random() * Math.PI * 2,
      life: 16,
    });
  }

  function findClearPoint() {
    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = 140 + Math.random() * (W - 280);
      const y = 110 + Math.random() * (H - 220);
      let blocked = false;
      for (const w of walls) {
        if (x > w.x - 30 && x < w.x + w.w + 30 && y > w.y - 30 && y < w.y + w.h + 30) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, y };
    }
    return { x: W / 2, y: H / 2 };
  }

  function update(dt, players, settings, onFeedEvent) {
    if (settings.powerupFreq !== 'off') {
      powerUpSpawnTimer -= dt;
      if (powerUpSpawnTimer <= 0 && powerUps.length < 3) {
        const pt = findClearPoint();
        spawnPowerUpAt(pt.x, pt.y);
        powerUpSpawnTimer = getPowerUpInterval(settings.powerupFreq);
      }
    }

    for (let i = powerUps.length - 1; i >= 0; i--) {
      const pu = powerUps[i];
      pu.bobPhase += dt * 4;
      pu.life -= dt;
      if (pu.life <= 0) {
        powerUps.splice(i, 1);
        continue;
      }

      for (const p of players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - pu.x, p.y - pu.y) <= p.radius + pu.r) {
          p.applyPowerUp(pu.kind);
          Aether.Audio.powerup();
          Aether.Particles.spawnBurst(pu.x, pu.y, pu.def.color, 16, 60, 220, 3.5, 0.4);
          Aether.Particles.spawnText(p.x, p.y - 20, pu.def.name, pu.def.color, 14, settings.dmgNums);
          if (onFeedEvent) onFeedEvent(`P${p.id} picked up ${pu.def.name}`, pu.def.color);
          powerUps.splice(i, 1);
          break;
        }
      }
    }

    if (suddenDeathActive) {
      suddenDeathRadius = Math.max(135, suddenDeathRadius - Aether.Config.SUDDEN_DEATH_SHRINK_SPEED * dt);
      const cx = Aether.Config.ARENA_WIDTH / 2;
      const cy = Aether.Config.ARENA_HEIGHT / 2;
      for (const p of players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - cx, p.y - cy) > suddenDeathRadius) {
          p.applyDamage(Aether.Config.SUDDEN_DEATH_DPS * dt, 0, settings, { silent: true });
        }
      }
    }
  }

  function resolveCircleRect(entity, rect) {
    const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < entity.radius * entity.radius) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = entity.radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    }
  }

  function collideEntity(entity) {
    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;
    entity.x = Math.max(entity.radius + 8, Math.min(W - entity.radius - 8, entity.x));
    entity.y = Math.max(entity.radius + 8, Math.min(H - entity.radius - 8, entity.y));

    for (const w of walls) {
      resolveCircleRect(entity, w);
    }
    for (const c of crates) {
      if (c.hp > 0) resolveCircleRect(entity, c);
    }
  }

  function raycastWall(x1, y1, angle, maxDist) {
    const steps = Math.floor(maxDist / 10);
    const dx = Math.cos(angle) * 10;
    const dy = Math.sin(angle) * 10;
    let cx = x1;
    let cy = y1;
    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;

    for (let i = 0; i < steps; i++) {
      cx += dx;
      cy += dy;
      if (cx <= 0 || cx >= W || cy <= 0 || cy >= H) {
        return { x: cx, y: cy };
      }
      for (const w of walls) {
        if (cx >= w.x && cx <= w.x + w.w && cy >= w.y && cy <= w.y + w.h) {
          return { x: cx, y: cy };
        }
      }
    }
    return { x: cx, y: cy };
  }

  function render(ctx, time) {
    if (!current) return;
    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;

    // Floor
    ctx.fillStyle = current.floorColor;
    ctx.fillRect(0, 0, W, H);

    // Tactical Grid
    ctx.strokeStyle = current.gridColor;
    ctx.lineWidth = 1;
    const step = 50;
    ctx.beginPath();
    for (let x = 0; x <= W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    // Arena Border
    ctx.strokeStyle = current.accentColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // Hazards
    for (const h of hazards) {
      const pulse = 0.55 + 0.35 * Math.sin(time * 5);
      ctx.save();
      if (h.type === 'plasma') {
        ctx.fillStyle = `rgba(255, 70, 40, ${0.22 * pulse + 0.12})`;
        ctx.strokeStyle = 'rgba(255, 110, 60, 0.75)';
      } else {
        ctx.fillStyle = `rgba(177, 109, 255, ${0.22 * pulse + 0.12})`;
        ctx.strokeStyle = 'rgba(177, 109, 255, 0.75)';
      }
      ctx.lineWidth = 2;
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeRect(h.x, h.y, h.w, h.h);

      ctx.font = '700 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(h.type === 'plasma' ? 'PLASMA VENT' : 'EMP FIELD', h.x + h.w / 2, h.y + h.h / 2 + 4);
      ctx.restore();
    }

    // Boost Pads
    for (const b of boostPads) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(46, 229, 157, 0.16)';
      ctx.strokeStyle = '#2ee59d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const ang = Math.atan2(b.vy, b.vx);
      ctx.rotate(ang);
      ctx.fillStyle = '#2ee59d';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Teleporters
    for (const t of teleporters) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(time * 2.4);
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, t.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Power-Ups
    for (const pu of powerUps) {
      const yOff = Math.sin(pu.bobPhase) * 4;
      ctx.save();
      ctx.translate(pu.x, pu.y + yOff);
      ctx.fillStyle = pu.def.color;
      ctx.shadowColor = pu.def.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, pu.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070a12';
      ctx.font = '900 16px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pu.def.symbol, 0, 1);
      ctx.restore();
    }

    // Destructible Crates
    for (const c of crates) {
      if (c.hp <= 0) continue;
      const ratio = c.hp / c.maxHp;
      ctx.save();
      ctx.fillStyle = '#2a241b';
      ctx.strokeStyle = '#ffbe3b';
      ctx.lineWidth = 2;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);

      // X brace
      ctx.strokeStyle = 'rgba(255, 190, 59, 0.45)';
      ctx.beginPath();
      ctx.moveTo(c.x + 6, c.y + 6);
      ctx.lineTo(c.x + c.w - 6, c.y + c.h - 6);
      ctx.moveTo(c.x + c.w - 6, c.y + 6);
      ctx.lineTo(c.x + 6, c.y + c.h - 6);
      ctx.stroke();

      // Small HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(c.x + 4, c.y - 8, c.w - 8, 4);
      ctx.fillStyle = '#ffbe3b';
      ctx.fillRect(c.x + 4, c.y - 8, (c.w - 8) * ratio, 4);
      ctx.restore();
    }

    // Solid Walls
    for (const w of walls) {
      ctx.save();
      ctx.fillStyle = '#17223b';
      ctx.strokeStyle = current.accentColor;
      ctx.lineWidth = 2;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(w.x + 4, w.y + 4, w.w - 8, w.h - 8);
      ctx.restore();
    }

    // Sudden Death Ring
    if (suddenDeathActive) {
      const cx = W / 2;
      const cy = H / 2;
      ctx.save();
      ctx.strokeStyle = '#ff4757';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff4757';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, suddenDeathRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Danger tint outside ring
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(cx, cy, suddenDeathRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(255, 35, 60, 0.16)';
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    load,
    update,
    render,
    collideEntity,
    damageCrate,
    raycastWall,
    activateSuddenDeath: () => { suddenDeathActive = true; },
    isSuddenDeath: () => suddenDeathActive,
    get suddenDeathRadius() { return suddenDeathRadius; },
    get walls() { return walls; },
    get crates() { return crates; },
    get hazards() { return hazards; },
    get boostPads() { return boostPads; },
    get teleporters() { return teleporters; },
    get powerUps() { return powerUps; },
    get template() { return current; },
  };
})();
