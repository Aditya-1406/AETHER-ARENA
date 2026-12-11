/* ==========================================================================
   AETHER ARENA — 2D Canvas Renderer (Arena, Mechs, FX, Menu Background)
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Renderer = (function () {
  let canvas = null;
  let ctx = null;

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function renderGame(players, time) {
    if (!ctx || !canvas) return;

    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;

    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Fit arena cleanly inside viewport with top margin for HUD
    const topPad = 78;
    const sidePad = 24;
    const availW = canvas.width - sidePad * 2;
    const availH = canvas.height - topPad - 28;
    const scale = Math.min(availW / W, availH / H);

    const offsetX = (canvas.width - W * scale) / 2;
    const offsetY = topPad + (availH - H * scale) / 2;

    const shake = Aether.Particles.getShakeOffset();

    ctx.save();
    ctx.translate(offsetX + shake.x, offsetY + shake.y);
    ctx.scale(scale, scale);

    // Arena
    Aether.Arena.render(ctx, time);

    // Projectiles
    Aether.Projectiles.render(ctx);

    // Mechs
    for (const p of players) {
      if (p.alive) {
        drawMech(ctx, p, time);
      }
    }

    // Particles, Beams & Floating Numbers
    Aether.Particles.render(ctx);

    ctx.restore();
  }

  function drawMech(ctx, mech, time) {
    const r = mech.radius;
    const c = mech.colors;

    ctx.save();
    ctx.translate(mech.x, mech.y);

    // Subtle aiming sightline
    ctx.save();
    ctx.rotate(mech.angle);
    ctx.strokeStyle = c.glow;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(r + 6, 0);
    ctx.lineTo(r + 95, 0);
    ctx.stroke();
    ctx.restore();

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Status aura (Overdrive / Fortress / Stun)
    if (mech.overdriveTimer > 0 || mech.fortressTimer > 0) {
      ctx.strokeStyle = mech.fortressTimer > 0 ? '#ff9f1c' : '#ffbe3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (mech.stunTimer > 0) {
      ctx.strokeStyle = '#2ee59d';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 8, time * 6, time * 6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rotate for mech chassis
    ctx.save();
    ctx.rotate(mech.angle);

    // Thruster flame if moving or dashing
    const speed = Math.hypot(mech.vx, mech.vy);
    if (speed > 40 || mech.dashActiveTimer > 0) {
      const flameLen = mech.dashActiveTimer > 0 ? 26 : 12 + Math.sin(time * 35) * 4;
      ctx.fillStyle = c.primary;
      ctx.beginPath();
      ctx.moveTo(-r + 2, -6);
      ctx.lineTo(-r - flameLen, 0);
      ctx.lineTo(-r + 2, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Shoulder / Wing Pods based on mech type
    ctx.fillStyle = mech.hitFlashTimer > 0 ? '#ffffff' : c.secondary;
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 2;

    if (mech.def.id === 'titan') {
      // Heavy armored pauldrons
      ctx.fillRect(-14, -r - 4, 24, 10);
      ctx.strokeRect(-14, -r - 4, 24, 10);
      ctx.fillRect(-14, r - 6, 24, 10);
      ctx.strokeRect(-14, r - 6, 24, 10);
    } else if (mech.def.id === 'phantom') {
      // Swept stealth wings
      ctx.beginPath();
      ctx.moveTo(6, -r + 4);
      ctx.lineTo(-r - 4, -r - 6);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(6, r - 4);
      ctx.lineTo(-r - 4, r + 6);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Standard tactical shoulder thrusters
      ctx.fillRect(-12, -r - 2, 18, 7);
      ctx.strokeRect(-12, -r - 2, 18, 7);
      ctx.fillRect(-12, r - 5, 18, 7);
      ctx.strokeRect(-12, r - 5, 18, 7);
    }

    // Weapon Barrel
    ctx.fillStyle = '#d0dcff';
    const barrelLen = mech.def.id === 'phantom' ? r + 18 : r + 11;
    ctx.fillRect(6, -4, barrelLen - 4, 8);

    // Core Chassis
    ctx.fillStyle = mech.hitFlashTimer > 0 ? '#ffffff' : '#121b30';
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 3;
    ctx.shadowColor = c.primary;
    ctx.shadowBlur = mech.ultCharge >= 100 ? 18 : 8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Cockpit Visor
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.arc(6, 0, 6.5, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    ctx.restore(); // end mech rotation

    // Active Shield Bubble
    if (mech.shield > 0) {
      ctx.strokeStyle = 'rgba(116, 192, 252, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player Tag above mech
    ctx.font = '800 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = c.primary;
    ctx.fillText(`P${mech.id}`, 0, -r - 12);

    ctx.restore();
  }

  function renderArenaPreview(previewCanvas, arenaId) {
    if (!previewCanvas) return;
    const pctx = previewCanvas.getContext('2d');
    const arena = Aether.Config.ARENAS[arenaId];
    if (!arena) return;

    const W = Aether.Config.ARENA_WIDTH;
    const H = Aether.Config.ARENA_HEIGHT;
    const scale = Math.min(previewCanvas.width / W, previewCanvas.height / H);

    pctx.fillStyle = arena.floorColor;
    pctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

    pctx.save();
    pctx.scale(scale, scale);

    pctx.strokeStyle = arena.accentColor;
    pctx.lineWidth = 8;
    pctx.strokeRect(4, 4, W - 8, H - 8);

    // Hazards
    for (const h of arena.hazards) {
      pctx.fillStyle = h.type === 'plasma' ? 'rgba(255, 80, 40, 0.45)' : 'rgba(177, 109, 255, 0.45)';
      pctx.fillRect(h.x, h.y, h.w, h.h);
    }

    // Walls
    pctx.fillStyle = '#24345a';
    for (const w of arena.walls) {
      pctx.fillRect(w.x, w.y, w.w, w.h);
    }

    // Crates
    pctx.fillStyle = '#ffbe3b';
    for (const c of arena.crates) {
      pctx.fillRect(c.x, c.y, c.w, c.h);
    }

    // Teleporters
    for (const t of arena.teleporters) {
      pctx.fillStyle = t.color;
      pctx.beginPath();
      pctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      pctx.fill();
    }

    // Spawns
    pctx.fillStyle = '#00e5ff';
    pctx.beginPath();
    pctx.arc(arena.spawns[0].x, arena.spawns[0].y, 20, 0, Math.PI * 2);
    pctx.fill();

    pctx.fillStyle = '#ff4d6d';
    pctx.beginPath();
    pctx.arc(arena.spawns[1].x, arena.spawns[1].y, 20, 0, Math.PI * 2);
    pctx.fill();

    pctx.restore();
  }

  return {
    init,
    renderGame,
    renderArenaPreview,
  };
})();
