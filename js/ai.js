/* ==========================================================================
   AETHER ARENA — Tactical CPU AI Controller (for 1P vs CPU Mode)
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.AI = (function () {
  let strafeDir = 1;
  let strafeTimer = 0;

  function computeInput(dt, aiMech, opponent, arena, difficulty) {
    if (!aiMech.alive || !opponent || !opponent.alive) {
      return { moveX: 0, moveY: 0, fire: false, skill: false, dash: false, ult: false };
    }

    const diffParams = {
      easy: { reactChance: 0.35, fireChance: 0.55, dodgeDist: 65, skillChance: 0.3 },
      medium: { reactChance: 0.72, fireChance: 0.82, dodgeDist: 105, skillChance: 0.65 },
      hard: { reactChance: 0.96, fireChance: 0.96, dodgeDist: 145, skillChance: 0.92 },
    }[difficulty || 'medium'];

    strafeTimer -= dt;
    if (strafeTimer <= 0) {
      strafeDir = Math.random() < 0.5 ? 1 : -1;
      strafeTimer = 0.8 + Math.random() * 1.1;
    }

    const dx = opponent.x - aiMech.x;
    const dy = opponent.y - aiMech.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;

    // Preferred combat range per mech
    let idealDist = 310;
    if (aiMech.def.id === 'titan') idealDist = 200;
    if (aiMech.def.id === 'phantom') idealDist = 460;

    let moveX = 0;
    let moveY = 0;

    // Power-up seeking if close or low HP
    let targetPowerUp = null;
    let bestPuDist = aiMech.hp < aiMech.maxHp * 0.55 ? 480 : 280;
    for (const pu of arena.powerUps) {
      const d = Math.hypot(pu.x - aiMech.x, pu.y - aiMech.y);
      if (d < bestPuDist) {
        bestPuDist = d;
        targetPowerUp = pu;
      }
    }

    if (targetPowerUp) {
      const pAng = Math.atan2(targetPowerUp.y - aiMech.y, targetPowerUp.x - aiMech.x);
      moveX = Math.cos(pAng);
      moveY = Math.sin(pAng);
    } else {
      // Approach or retreat to ideal range + strafe
      if (dist > idealDist + 55) {
        moveX += dirX * 0.75;
        moveY += dirY * 0.75;
      } else if (dist < idealDist - 55) {
        moveX -= dirX * 0.75;
        moveY -= dirY * 0.75;
      }
      // Perpendicular strafe
      moveX += -dirY * strafeDir * 0.7;
      moveY += dirX * strafeDir * 0.7;
    }

    // Sudden Death: stay inside ring
    if (arena.isSuddenDeath()) {
      const cx = Aether.Config.ARENA_WIDTH / 2;
      const cy = Aether.Config.ARENA_HEIGHT / 2;
      const distCenter = Math.hypot(aiMech.x - cx, aiMech.y - cy);
      if (distCenter > arena.suddenDeathRadius - 70) {
        const toCenter = Math.atan2(cy - aiMech.y, cx - aiMech.x);
        moveX = Math.cos(toCenter);
        moveY = Math.sin(toCenter);
      }
    }

    // Normalize movement
    const mLen = Math.hypot(moveX, moveY);
    if (mLen > 0.01) {
      moveX /= mLen;
      moveY /= mLen;
    }

    // Dodge incoming projectiles
    let wantDash = false;
    if (aiMech.dashTimer <= 0 && Math.random() < diffParams.reactChance) {
      for (const pr of Aether.Projectiles.getList()) {
        if (pr.ownerId === aiMech.id) continue;
        const pd = Math.hypot(pr.x - aiMech.x, pr.y - aiMech.y);
        if (pd < diffParams.dodgeDist) {
          wantDash = true;
          break;
        }
      }
    }

    // Firing, Skill & Ultimate
    const wantFire = dist < 760 && Math.random() < diffParams.fireChance;
    const wantSkill = aiMech.skillTimer <= 0 && dist < 440 && Math.random() < diffParams.skillChance * dt * 3;
    const wantUlt = aiMech.ultCharge >= 100 && dist < 680;

    return {
      moveX,
      moveY,
      fire: wantFire,
      skill: wantSkill,
      dash: wantDash,
      ult: wantUlt,
    };
  }

  return { computeInput };
})();
