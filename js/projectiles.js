/* ==========================================================================
   AETHER ARENA — Projectiles, Homing Missiles, Boomerangs, Mortars & Mines
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Projectiles = (function () {
  const list = [];

  function clear() {
    list.length = 0;
  }

  function spawn(opts) {
    list.push({
      ownerId: opts.ownerId,
      x: opts.x,
      y: opts.y,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      radius: opts.radius || 6,
      damage: opts.damage || 10,
      color: opts.color || '#00e5ff',
      kind: opts.kind || 'bullet', // bullet, missile, boomerang, mortar, mine
      life: opts.life || 2.2,
      maxLife: opts.life || 2.2,
      homingStrength: opts.homingStrength || 0,
      aoeRadius: opts.aoeRadius || 0,
      slowDuration: opts.slowDuration || 0,
      stunDuration: opts.stunDuration || 0,
      returning: false,
      returnSpeed: opts.returnSpeed || 680,
      pierce: opts.pierce || false,
      hitTargets: new Set(),
      armTimer: opts.armTimer || 0,
      spin: 0,
    });
  }

  function circleRectHit(cx, cy, cr, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }

  function detonateAoE(proj, arena, players, settings, onHitCallback) {
    Aether.Audio.explosion();
    Aether.Particles.addShake(11, settings.shake);
    Aether.Particles.spawnBurst(proj.x, proj.y, proj.color, 26, 80, 340, 4.5, 0.5);
    Aether.Particles.spawnRing(proj.x, proj.y, proj.aoeRadius, proj.color, 0.35, 5);

    for (const p of players) {
      if (!p.alive || p.id === proj.ownerId) continue;
      const dx = p.x - proj.x;
      const dy = p.y - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= proj.aoeRadius + p.radius) {
        const falloff = Math.max(0.45, 1 - dist / (proj.aoeRadius + p.radius + 30));
        const dmg = Math.round(proj.damage * falloff);
        const kbAngle = Math.atan2(dy, dx);
        p.applyDamage(dmg, proj.ownerId, settings, {
          kbX: Math.cos(kbAngle) * 320,
          kbY: Math.sin(kbAngle) * 320,
          stun: proj.stunDuration,
          slow: proj.slowDuration,
        });
        if (onHitCallback) onHitCallback(proj.ownerId, p.id, dmg, proj.kind);
      }
    }

    // Damage crates in AoE
    for (const c of arena.crates) {
      if (c.hp <= 0) continue;
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      if (Math.hypot(cx - proj.x, cy - proj.y) <= proj.aoeRadius + 28) {
        arena.damageCrate(c, proj.damage);
      }
    }
  }

  function update(dt, arena, players, settings, onHitCallback) {
    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;

    for (let i = list.length - 1; i >= 0; i--) {
      const pr = list[i];
      pr.life -= dt;
      pr.spin += dt * 14;

      if (pr.armTimer > 0) {
        pr.armTimer -= dt;
      }

      // Homing missile steering
      if (pr.kind === 'missile' && pr.homingStrength > 0) {
        const target = players.find((p) => p.id !== pr.ownerId && p.alive);
        if (target) {
          const desired = Math.atan2(target.y - pr.y, target.x - pr.x);
          const current = Math.atan2(pr.vy, pr.vx);
          const speed = Math.hypot(pr.vx, pr.vy);
          let diff = desired - current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAngle = current + Math.max(-pr.homingStrength * dt, Math.min(pr.homingStrength * dt, diff));
          pr.vx = Math.cos(nextAngle) * speed;
          pr.vy = Math.sin(nextAngle) * speed;
        }
        if (Math.random() < 0.65) {
          Aether.Particles.spawnBurst(pr.x, pr.y, pr.color, 1, 10, 40, 2.5, 0.22);
        }
      }

      // Boomerang return logic
      if (pr.kind === 'boomerang') {
        if (!pr.returning && pr.life < pr.maxLife * 0.55) {
          pr.returning = true;
          pr.hitTargets.clear();
        }
        if (pr.returning) {
          const owner = players.find((p) => p.id === pr.ownerId);
          if (owner && owner.alive) {
            const ang = Math.atan2(owner.y - pr.y, owner.x - pr.x);
            pr.vx = Math.cos(ang) * pr.returnSpeed;
            pr.vy = Math.sin(ang) * pr.returnSpeed;
            if (Math.hypot(owner.x - pr.x, owner.y - pr.y) < owner.radius + pr.radius) {
              list.splice(i, 1);
              continue;
            }
          }
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Arena bounds
      if (pr.x < 0 || pr.x > W || pr.y < 0 || pr.y > H) {
        if (pr.kind === 'mortar') {
          detonateAoE(pr, arena, players, settings, onHitCallback);
        }
        list.splice(i, 1);
        continue;
      }

      // Life expired
      if (pr.life <= 0) {
        if (pr.kind === 'mortar' || pr.kind === 'mine') {
          detonateAoE(pr, arena, players, settings, onHitCallback);
        }
        list.splice(i, 1);
        continue;
      }

      // Wall collision (boomerangs bounce/ignore? let's make boomerangs pass over low cover or bounce)
      let hitWall = false;
      if (pr.kind !== 'mine') {
        for (const w of arena.walls) {
          if (circleRectHit(pr.x, pr.y, pr.radius, w)) {
            hitWall = true;
            break;
          }
        }
      }

      if (hitWall) {
        if (pr.kind === 'mortar') {
          detonateAoE(pr, arena, players, settings, onHitCallback);
        } else {
          Aether.Particles.spawnBurst(pr.x, pr.y, pr.color, 6, 40, 160, 2.5, 0.25);
        }
        list.splice(i, 1);
        continue;
      }

      // Destructible crate collision
      let hitCrate = false;
      if (pr.kind !== 'mine') {
        for (const c of arena.crates) {
          if (c.hp <= 0) continue;
          if (circleRectHit(pr.x, pr.y, pr.radius, c)) {
            arena.damageCrate(c, pr.damage);
            hitCrate = true;
            break;
          }
        }
      }

      if (hitCrate) {
        if (pr.kind === 'mortar') {
          detonateAoE(pr, arena, players, settings, onHitCallback);
        } else {
          Aether.Particles.spawnBurst(pr.x, pr.y, '#ffbe3b', 7, 50, 180, 3, 0.28);
        }
        list.splice(i, 1);
        continue;
      }

      // Player collision
      let consumed = false;
      for (const p of players) {
        if (!p.alive || p.id === pr.ownerId) continue;
        if (pr.kind === 'mine' && pr.armTimer > 0) continue;
        if (pr.hitTargets.has(p.id)) continue;

        const dist = Math.hypot(p.x - pr.x, p.y - pr.y);
        const triggerDist = pr.kind === 'mine' ? p.radius + pr.radius + 14 : p.radius + pr.radius;

        if (dist <= triggerDist) {
          if (p.invulnTimer > 0) {
            // Dashed right through it!
            continue;
          }

          if (pr.kind === 'mortar' || pr.kind === 'mine') {
            detonateAoE(pr, arena, players, settings, onHitCallback);
            consumed = true;
            break;
          }

          const kbAng = Math.atan2(pr.vy, pr.vx);
          const owner = players.find((o) => o.id === pr.ownerId);
          const dmgMult = owner && owner.overdriveTimer > 0 ? 1.35 : 1;
          const finalDmg = Math.round(pr.damage * dmgMult);

          p.applyDamage(finalDmg, pr.ownerId, settings, {
            kbX: Math.cos(kbAng) * 110,
            kbY: Math.sin(kbAng) * 110,
            slow: pr.slowDuration,
            stun: pr.stunDuration,
          });
          if (onHitCallback) onHitCallback(pr.ownerId, p.id, finalDmg, pr.kind);

          Aether.Particles.spawnBurst(pr.x, pr.y, pr.color, 10, 60, 220, 3, 0.3);
          Aether.Particles.addShake(pr.damage > 20 ? 7 : 3, settings.shake);

          if (pr.pierce) {
            pr.hitTargets.add(p.id);
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        list.splice(i, 1);
      }
    }
  }

  function clearEnemyProjectilesInRadius(x, y, radius, ownerId) {
    let cleared = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const pr = list[i];
      if (pr.ownerId === ownerId) continue;
      if (Math.hypot(pr.x - x, pr.y - y) <= radius) {
        Aether.Particles.spawnBurst(pr.x, pr.y, '#ffffff', 6, 40, 140, 2.5, 0.25);
        list.splice(i, 1);
        cleared++;
      }
    }
    return cleared;
  }

  function render(ctx) {
    for (const pr of list) {
      ctx.save();
      ctx.translate(pr.x, pr.y);

      if (pr.kind === 'boomerang') {
        ctx.rotate(pr.spin);
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 4, -Math.PI * 0.7, Math.PI * 0.7);
        ctx.stroke();
      } else if (pr.kind === 'mine') {
        const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.012);
        ctx.fillStyle = pr.armTimer > 0 ? '#556688' : pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = pr.armTimer > 0 ? 0 : 14 * pulse;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 10 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pr.kind === 'mortar') {
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const angle = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(angle);
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 10;
        const len = pr.kind === 'missile' ? 16 : 14;
        ctx.beginPath();
        ctx.roundRect(-len / 2, -pr.radius * 0.65, len, pr.radius * 1.3, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(len * 0.25, 0, pr.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function getList() {
    return list;
  }

  return {
    clear,
    spawn,
    update,
    render,
    clearEnemyProjectilesInRadius,
    getList,
  };
})();
