/* ==========================================================================
   AETHER ARENA — Particle, Shockwave, Beam & Floating Text System
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Particles = (function () {
  const particles = [];
  const rings = [];
  const beams = [];
  const floatingTexts = [];
  const afterimages = [];

  let shakeIntensity = 0;
  let hitStopTimer = 0;

  function clear() {
    particles.length = 0;
    rings.length = 0;
    beams.length = 0;
    floatingTexts.length = 0;
    afterimages.length = 0;
    shakeIntensity = 0;
    hitStopTimer = 0;
  }

  function addShake(amount, enabled = true) {
    if (!enabled) return;
    shakeIntensity = Math.min(24, shakeIntensity + amount);
  }

  function addHitStop(duration, enabled = true) {
    if (!enabled) return;
    hitStopTimer = Math.max(hitStopTimer, duration);
  }

  function consumeHitStop(dt) {
    if (hitStopTimer > 0) {
      hitStopTimer -= dt;
      return true;
    }
    return false;
  }

  function spawnBurst(x, y, color, count = 14, speedMin = 60, speedMax = 280, size = 3.5, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: size * (0.6 + Math.random() * 0.8),
        life: life * (0.7 + Math.random() * 0.6),
        maxLife: life,
        drag: 0.92,
      });
    }
  }

  function spawnDirectional(x, y, baseAngle, spread, color, count = 8, speed = 260, size = 3, life = 0.35) {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const s = speed * (0.5 + Math.random() * 0.7);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * s,
        vy: Math.sin(angle) * s,
        color,
        size,
        life,
        maxLife: life,
        drag: 0.9,
      });
    }
  }

  function spawnRing(x, y, maxRadius, color, duration = 0.35, lineWidth = 4) {
    rings.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  function spawnBeam(x1, y1, x2, y2, color, width = 12, duration = 0.28) {
    beams.push({
      x1,
      y1,
      x2,
      y2,
      color,
      width,
      life: duration,
      maxLife: duration,
    });
  }

  function spawnText(x, y, text, color = '#ffffff', size = 15, enabled = true) {
    if (!enabled) return;
    floatingTexts.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y - 16,
      vy: -48,
      text,
      color,
      size,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  function spawnAfterimage(x, y, angle, radius, color) {
    afterimages.push({
      x,
      y,
      angle,
      radius,
      color,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  function update(dt) {
    shakeIntensity = Math.max(0, shakeIntensity - dt * 42);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = 8 + (r.maxRadius - 8) * (1 - Math.pow(1 - t, 3));
      if (r.life <= 0) rings.splice(i, 1);
    }

    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }
  }

  function render(ctx) {
    // Afterimages
    for (const a of afterimages) {
      const alpha = Math.max(0, a.life / a.maxLife) * 0.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rings
    for (const r of rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * alpha + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Beams
    for (const b of beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * alpha;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, b.width * 0.38 * alpha);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Damage Numbers
    for (const ft of floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${ft.size}px Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function getShakeOffset() {
    if (shakeIntensity <= 0.1) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * 2 * shakeIntensity,
      y: (Math.random() - 0.5) * 2 * shakeIntensity,
    };
  }

  return {
    clear,
    addShake,
    addHitStop,
    consumeHitStop,
    spawnBurst,
    spawnDirectional,
    spawnRing,
    spawnBeam,
    spawnText,
    spawnAfterimage,
    update,
    render,
    getShakeOffset,
  };
})();
