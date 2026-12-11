/* ==========================================================================
   AETHER ARENA — Core Match Engine, Round State Machine & HUD Sync
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Engine = (function () {
  let running = false;
  let paused = false;
  let lastTime = 0;
  let elapsed = 0;
  let rafId = null;

  let matchConfig = {
    mode: '2p', // '2p' or '1p'
    p1Mech: 'vanguard',
    p2Mech: 'phantom',
    arenaId: 'nexus',
    roundsToWin: 3,
    cpuDifficulty: 'medium',
  };

  let settings = {
    roundTime: 90,
    powerupFreq: 'normal',
    hazards: true,
    shake: true,
    dmgNums: true,
    volume: 65,
  };

  let players = [];
  let scores = { 1: 0, 2: 0 };
  let roundNumber = 1;
  let roundTimer = 90;
  let phase = 'idle'; // 'countdown', 'fighting', 'round_over', 'match_over'
  let phaseTimer = 0;
  let onMatchEndCallback = null;

  // Aggregate match stats across rounds
  let matchStats = { 1: null, 2: null };

  function initStatsObj() {
    return {
      damageDealt: 0,
      damageTaken: 0,
      shotsFired: 0,
      shotsHit: 0,
      ultsUsed: 0,
      dashesUsed: 0,
      powerUpsGrabbed: 0,
    };
  }

  function accumulateRoundStats() {
    for (const p of players) {
      const m = matchStats[p.id];
      for (const k of Object.keys(m)) {
        m[k] += p.stats[k];
      }
    }
  }

  function startMatch(cfg, currentSettings, onMatchEnd) {
    matchConfig = { ...cfg };
    settings = { ...currentSettings };
    onMatchEndCallback = onMatchEnd;

    scores = { 1: 0, 2: 0 };
    roundNumber = 1;
    matchStats = { 1: initStatsObj(), 2: initStatsObj() };
    paused = false;
    running = true;

    const arenaTemplate = Aether.Config.ARENAS[matchConfig.arenaId] || Aether.Config.ARENAS.nexus;
    players = [
      new Aether.Mech(1, matchConfig.p1Mech, arenaTemplate.spawns[0]),
      new Aether.Mech(2, matchConfig.p2Mech, arenaTemplate.spawns[1]),
    ];

    setupHUDIdentity();
    startRound();

    lastTime = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function startRound() {
    Aether.Arena.load(matchConfig.arenaId, settings);
    Aether.Projectiles.clear();
    Aether.Particles.clear();

    const spawns = Aether.Arena.template.spawns;
    players[0].resetForRound(spawns[0]);
    players[1].resetForRound(spawns[1]);

    roundTimer = settings.roundTime;
    phase = 'countdown';
    phaseTimer = 1.8;

    document.getElementById('hud-sudden-death').classList.add('hidden');
    showBanner(`ROUND ${roundNumber}`, 'GET READY');
    Aether.Audio.roundStart();
    updateRoundPips();
  }

  function stopMatch() {
    running = false;
    paused = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setPaused(val) {
    paused = val;
    const modal = document.getElementById('modal-pause');
    if (paused) {
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
      lastTime = performance.now();
    }
  }

  function isPaused() {
    return paused;
  }

  function isRunning() {
    return running;
  }

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    const rawDt = Math.min(Aether.Config.MAX_DT, (now - lastTime) / 1000);
    lastTime = now;

    if (paused) {
      Aether.Input.endFrame();
      return;
    }

    if (Aether.Particles.consumeHitStop(rawDt)) {
      Aether.Renderer.renderGame(players, elapsed);
      Aether.Input.endFrame();
      return;
    }

    elapsed += rawDt;
    update(rawDt);
    Aether.Renderer.renderGame(players, elapsed);
    updateHUD();
    Aether.Input.endFrame();
  }

  function update(dt) {
    Aether.Particles.update(dt);

    if (phase === 'countdown') {
      phaseTimer -= dt;
      if (phaseTimer <= 0.45 && phaseTimer > 0) {
        showBanner('FIGHT!', `${Aether.Arena.template.name.toUpperCase()}`);
      }
      if (phaseTimer <= 0) {
        phase = 'fighting';
        hideBanner();
      }
      return;
    }

    if (phase === 'round_over') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        if (scores[1] >= matchConfig.roundsToWin || scores[2] >= matchConfig.roundsToWin) {
          finishMatch();
        } else {
          roundNumber++;
          startRound();
        }
      }
      return;
    }

    if (phase === 'fighting') {
      roundTimer = Math.max(0, roundTimer - dt);
      if (roundTimer <= 0 && !Aether.Arena.isSuddenDeath()) {
        Aether.Arena.activateSuddenDeath();
        document.getElementById('hud-sudden-death').classList.remove('hidden');
        pushFeed('SUDDEN DEATH! Plasma ring closing!', '#ff4757');
      }

      const p1Input = Aether.Input.getPlayerInput(1);
      const p2Input =
        matchConfig.mode === '1p'
          ? Aether.AI.computeInput(dt, players[1], players[0], Aether.Arena, matchConfig.cpuDifficulty)
          : Aether.Input.getPlayerInput(2);

      players[0].update(dt, p1Input, players[1], Aether.Arena, settings, pushFeed);
      players[1].update(dt, p2Input, players[0], Aether.Arena, settings, pushFeed);

      Aether.Projectiles.update(dt, Aether.Arena, players, settings, (attackerId, targetId, dmg) => {
        const attacker = players.find((p) => p.id === attackerId);
        if (attacker) {
          attacker.stats.damageDealt += dmg;
          attacker.stats.shotsHit++;
          attacker.ultCharge = Math.min(100, attacker.ultCharge + dmg * Aether.Config.ULT_DAMAGE_DEALT_MULT);
        }
      });

      Aether.Arena.update(dt, players, settings, pushFeed);

      // Check round end
      if (!players[0].alive || !players[1].alive) {
        let winner = 0;
        if (players[0].alive && !players[1].alive) winner = 1;
        else if (players[1].alive && !players[0].alive) winner = 2;

        if (winner > 0) {
          scores[winner]++;
          showBanner(`PLAYER ${winner} WINS ROUND`, players[winner - 1].def.name);
          pushFeed(`Round ${roundNumber} won by P${winner}!`, players[winner - 1].colors.primary);
        } else {
          showBanner('DOUBLE KO!', 'DRAW ROUND');
          pushFeed(`Round ${roundNumber} ended in a Double KO!`, '#ffbe3b');
        }

        accumulateRoundStats();
        players[0].stats = initStatsObj();
        players[1].stats = initStatsObj();

        updateRoundPips();
        Aether.Audio.roundWin();
        phase = 'round_over';
        phaseTimer = 2.4;
      }
    }
  }

  function finishMatch() {
    phase = 'match_over';
    running = false;
    hideBanner();
    const winnerId = scores[1] >= scores[2] ? 1 : 2;
    if (onMatchEndCallback) {
      onMatchEndCallback({
        winnerId,
        scores: { ...scores },
        matchConfig: { ...matchConfig },
        stats: matchStats,
      });
    }
  }

  function setupHUDIdentity() {
    document.getElementById('hud-p1-name').textContent = players[0].def.name;
    document.getElementById('hud-p2-name').textContent = players[1].def.name;
    document.getElementById('hud-p2-tag').textContent = matchConfig.mode === '1p' ? 'CPU' : 'P2';
    document.getElementById('hud-feed').innerHTML = '';
  }

  function updateRoundPips() {
    for (const pid of [1, 2]) {
      const container = document.getElementById(`hud-p${pid}-rounds`);
      container.innerHTML = '';
      for (let i = 0; i < matchConfig.roundsToWin; i++) {
        const pip = document.createElement('div');
        pip.className = 'round-pip';
        if (i < scores[pid]) pip.classList.add(`won-p${pid}`);
        container.appendChild(pip);
      }
    }
    document.getElementById('hud-round-label').textContent = `ROUND ${roundNumber}`;
  }

  function updateHUD() {
    const mins = Math.floor(roundTimer / 60);
    const secs = Math.floor(roundTimer % 60);
    document.getElementById('hud-timer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    for (const p of players) {
      const prefix = `hud-p${p.id}`;
      const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
      const shPct = Math.max(0, Math.min(100, (p.shield / (p.maxShield + 45)) * 100));

      document.getElementById(`${prefix}-hp`).style.width = `${hpPct}%`;
      document.getElementById(`${prefix}-hp-lag`).style.width = `${hpPct}%`;
      document.getElementById(`${prefix}-hp-text`).textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
      document.getElementById(`${prefix}-shield`).style.width = `${shPct}%`;

      // Cooldowns
      updateAbilityPip(`${prefix}-skill`, p.skillTimer, p.def.skillCooldown);
      updateAbilityPip(`${prefix}-dash`, p.dashTimer, p.def.dashCooldown);

      const ultEl = document.getElementById(`${prefix}-ult`);
      const ultPct = Math.floor(p.ultCharge);
      document.getElementById(`${prefix}-ult-pct`).textContent = `${ultPct}%`;
      ultEl.querySelector('.ab-cd-mask').style.height = `${100 - ultPct}%`;
      ultEl.classList.toggle('ready', ultPct >= 100);

      // Active buffs
      const buffsEl = document.getElementById(`${prefix}-buffs`);
      const tags = [];
      if (p.overdriveTimer > 0) tags.push(`<span class="buff-tag" style="color:#ff9f1c">OVERDRIVE ${p.overdriveTimer.toFixed(1)}s</span>`);
      if (p.hasteTimer > 0) tags.push(`<span class="buff-tag" style="color:#b16dff">HASTE ${p.hasteTimer.toFixed(1)}s</span>`);
      if (p.fortressTimer > 0) tags.push(`<span class="buff-tag" style="color:#ffbe3b">FORTRESS ${p.fortressTimer.toFixed(1)}s</span>`);
      if (p.slowTimer > 0) tags.push(`<span class="buff-tag" style="color:#ff6b6b">SLOWED</span>`);
      if (p.stunTimer > 0) tags.push(`<span class="buff-tag" style="color:#2ee59d">STUNNED</span>`);
      buffsEl.innerHTML = tags.join('');
    }
  }

  function updateAbilityPip(id, current, max) {
    const el = document.getElementById(id);
    const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;
    el.querySelector('.ab-cd-mask').style.height = `${pct}%`;
    el.classList.toggle('ready', current <= 0.01);
  }

  function showBanner(main, sub) {
    const banner = document.getElementById('hud-banner');
    document.getElementById('hud-banner-main').textContent = main;
    document.getElementById('hud-banner-sub').textContent = sub;
    banner.classList.remove('hidden');
  }

  function hideBanner() {
    document.getElementById('hud-banner').classList.add('hidden');
  }

  function pushFeed(text, color = '#ffbe3b') {
    const feed = document.getElementById('hud-feed');
    const item = document.createElement('div');
    item.className = 'feed-item';
    item.style.borderLeftColor = color;
    item.textContent = text;
    feed.prepend(item);
    while (feed.children.length > 4) {
      feed.removeChild(feed.lastChild);
    }
    setTimeout(() => {
      if (item.parentNode) item.remove();
    }, 4500);
  }

  return {
    startMatch,
    stopMatch,
    setPaused,
    isPaused,
    isRunning,
  };
})();
