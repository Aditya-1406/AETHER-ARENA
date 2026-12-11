/* ==========================================================================
   AETHER ARENA — UI Controller, Menu Navigation & Post-Match Summary
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.UI = (function () {
  const state = {
    mode: '2p',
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

  let menuParticles = [];
  let menuBgCtx = null;
  let menuBgCanvas = null;

  function loadSettings() {
    try {
      const saved = localStorage.getItem('aether_arena_settings');
      if (saved) settings = { ...settings, ...JSON.parse(saved) };
    } catch (_) {}
    Aether.Audio.setVolume(settings.volume / 100);
    syncSettingsModal();
  }

  function saveSettings() {
    settings.roundTime = parseInt(document.getElementById('setting-round-time').value, 10) || 90;
    settings.powerupFreq = document.getElementById('setting-powerups').value;
    settings.hazards = document.getElementById('setting-hazards').checked;
    settings.shake = document.getElementById('setting-shake').checked;
    settings.dmgNums = document.getElementById('setting-dmg-nums').checked;
    settings.volume = parseInt(document.getElementById('setting-volume').value, 10);
    Aether.Audio.setVolume(settings.volume / 100);
    try {
      localStorage.setItem('aether_arena_settings', JSON.stringify(settings));
    } catch (_) {}
  }

  function syncSettingsModal() {
    document.getElementById('setting-round-time').value = String(settings.roundTime);
    document.getElementById('setting-powerups').value = settings.powerupFreq;
    document.getElementById('setting-hazards').checked = settings.hazards;
    document.getElementById('setting-shake').checked = settings.shake;
    document.getElementById('setting-dmg-nums').checked = settings.dmgNums;
    document.getElementById('setting-volume').value = String(settings.volume);
  }

  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');

    const gameCanvas = document.getElementById('game-canvas');
    const hud = document.getElementById('game-hud');
    if (screenId === 'game') {
      gameCanvas.classList.add('active');
      hud.classList.remove('hidden');
    } else {
      gameCanvas.classList.remove('active');
      hud.classList.add('hidden');
    }
  }

  function initMenuBackground() {
    menuBgCanvas = document.getElementById('menu-bg-canvas');
    menuBgCtx = menuBgCanvas.getContext('2d');
    const resizeBg = () => {
      menuBgCanvas.width = window.innerWidth;
      menuBgCanvas.height = window.innerHeight;
    };
    resizeBg();
    window.addEventListener('resize', resizeBg);

    for (let i = 0; i < 65; i++) {
      menuParticles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 24,
        vy: (Math.random() - 0.5) * 24,
        r: 1 + Math.random() * 2.2,
        color: i % 2 === 0 ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 77, 109, 0.3)',
      });
    }

    function animateBg() {
      requestAnimationFrame(animateBg);
      if (Aether.Engine.isRunning()) return;
      const w = menuBgCanvas.width;
      const h = menuBgCanvas.height;
      menuBgCtx.fillStyle = '#070a12';
      menuBgCtx.fillRect(0, 0, w, h);

      for (const p of menuParticles) {
        p.x += p.vx * 0.016;
        p.y += p.vy * 0.016;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;
        menuBgCtx.fillStyle = p.color;
        menuBgCtx.beginPath();
        menuBgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        menuBgCtx.fill();
      }
    }
    requestAnimationFrame(animateBg);
  }

  function renderSelectScreen() {
    const isCpu = state.mode === '1p';
    document.getElementById('select-mode-title').textContent = isCpu
      ? '1P VS CPU — DEPLOYMENT'
      : '2P LOCAL DUEL — DEPLOYMENT';
    document.getElementById('p2-panel-badge').textContent = isCpu ? 'CPU OPPONENT' : 'PLAYER 2';
    document.getElementById('cpu-difficulty-wrap').style.display = isCpu ? 'flex' : 'none';

    renderMechCards(1);
    renderMechCards(2);
    renderMechDetails(1, state.p1Mech);
    renderMechDetails(2, state.p2Mech);
    renderArenaCards();
    updateArenaPreview();
  }

  function renderMechCards(playerNum) {
    const container = document.getElementById(`p${playerNum}-mech-list`);
    const selectedId = playerNum === 1 ? state.p1Mech : state.p2Mech;
    container.innerHTML = '';

    for (const mech of Object.values(Aether.Config.MECHS)) {
      const card = document.createElement('button');
      card.className = 'mech-card';
      if (mech.id === selectedId) {
        card.classList.add(`selected-p${playerNum}`);
      }
      card.innerHTML = `
        <div class="mech-card-top">
          <span class="mech-card-name">${mech.name}</span>
          <span class="mech-swatch" style="background:${mech.accent}"></span>
        </div>
        <div class="mech-card-role">${mech.role}</div>
      `;
      card.addEventListener('click', () => {
        Aether.Audio.click();
        if (playerNum === 1) state.p1Mech = mech.id;
        else state.p2Mech = mech.id;
        renderMechCards(playerNum);
        renderMechDetails(playerNum, mech.id);
      });
      container.appendChild(card);
    }
  }

  function renderMechDetails(playerNum, mechId) {
    const box = document.getElementById(`p${playerNum}-mech-details`);
    const m = Aether.Config.MECHS[mechId];
    box.innerHTML = `
      <div class="mech-detail-header">
        <h3 style="color:${m.accent}">${m.name}</h3>
        <span>HP ${m.maxHp} // SHD ${m.maxShield}</span>
      </div>
      <div class="mech-stats-bars">
        <div class="stat-bar-row">
          <span>Firepower</span>
          <div class="stat-track"><div class="stat-fill" style="width:${m.stats.firepower}%; background:${m.accent}"></div></div>
          <span>${m.stats.firepower}</span>
        </div>
        <div class="stat-bar-row">
          <span>Armor</span>
          <div class="stat-track"><div class="stat-fill" style="width:${m.stats.armor}%; background:${m.accent}"></div></div>
          <span>${m.stats.armor}</span>
        </div>
        <div class="stat-bar-row">
          <span>Mobility</span>
          <div class="stat-track"><div class="stat-fill" style="width:${m.stats.mobility}%; background:${m.accent}"></div></div>
          <span>${m.stats.mobility}</span>
        </div>
      </div>
      <div class="mech-kit-list">
        <div class="kit-item"><strong>Primary:</strong> ${m.primaryDesc}</div>
        <div class="kit-item"><strong>Skill (${m.skillName}):</strong> ${m.skillDesc}</div>
        <div class="kit-item"><strong>Ultimate (${m.ultName}):</strong> ${m.ultDesc}</div>
      </div>
    `;
  }

  function renderArenaCards() {
    const container = document.getElementById('arena-list');
    container.innerHTML = '';
    for (const arena of Object.values(Aether.Config.ARENAS)) {
      const card = document.createElement('div');
      card.className = 'arena-card';
      if (arena.id === state.arenaId) card.classList.add('selected');
      card.innerHTML = `
        <div class="arena-card-name">${arena.name}</div>
        <div class="arena-card-sub">${arena.subtitle}</div>
      `;
      card.addEventListener('click', () => {
        Aether.Audio.click();
        state.arenaId = arena.id;
        renderArenaCards();
        updateArenaPreview();
      });
      container.appendChild(card);
    }
  }

  function updateArenaPreview() {
    const arena = Aether.Config.ARENAS[state.arenaId];
    const canvas = document.getElementById('arena-preview-canvas');
    Aether.Renderer.renderArenaPreview(canvas, state.arenaId);
    document.getElementById('arena-preview-desc').textContent = arena.desc;
    const tag = document.getElementById('arena-hazard-tag');
    tag.textContent = arena.hazards.length > 0 ? 'HAZARDS ACTIVE' : 'STANDARD COVER';
  }

  function launchMatch() {
    state.roundsToWin = parseInt(document.getElementById('select-rounds').value, 10) || 3;
    state.cpuDifficulty = document.getElementById('select-cpu-diff').value || 'medium';
    showScreen('game');
    Aether.Engine.startMatch(state, settings, showVictoryScreen);
  }

  function showVictoryScreen(result) {
    showScreen('screen-victory');
    const isCpu = result.matchConfig.mode === '1p';
    const winnerLabel = result.winnerId === 1 ? 'PLAYER 1 VICTORY' : isCpu ? 'CPU VICTORY' : 'PLAYER 2 VICTORY';
    const winMech = Aether.Config.MECHS[result.winnerId === 1 ? result.matchConfig.p1Mech : result.matchConfig.p2Mech];

    document.getElementById('victory-winner-badge').textContent = winnerLabel;
    document.getElementById('victory-headline').textContent = `${winMech.name} DOMINATES`;
    document.getElementById('victory-scoreline').textContent = `${result.scores[1]} — ${result.scores[2]}`;

    const p1Mech = Aether.Config.MECHS[result.matchConfig.p1Mech];
    const p2Mech = Aether.Config.MECHS[result.matchConfig.p2Mech];
    document.getElementById('stats-p1-title').textContent = `P1 // ${p1Mech.name}`;
    document.getElementById('stats-p2-title').textContent = `${isCpu ? 'CPU' : 'P2'} // ${p2Mech.name}`;

    renderPlayerStats('stats-p1-rows', result.stats[1]);
    renderPlayerStats('stats-p2-rows', result.stats[2]);

    // Highlights
    const s1 = result.stats[1];
    const s2 = result.stats[2];
    const hl = document.getElementById('stats-highlights');
    const topDmg = s1.damageDealt >= s2.damageDealt ? `Player 1 (${Math.round(s1.damageDealt)})` : `Player 2 (${Math.round(s2.damageDealt)})`;
    const topDash = s1.dashesUsed >= s2.dashesUsed ? `Player 1 (${s1.dashesUsed})` : `Player 2 (${s2.dashesUsed})`;
    const acc1 = s1.shotsFired > 0 ? Math.round((s1.shotsHit / s1.shotsFired) * 100) : 0;
    const acc2 = s2.shotsFired > 0 ? Math.round((s2.shotsHit / s2.shotsFired) * 100) : 0;
    const sharp = acc1 >= acc2 ? `Player 1 (${acc1}%)` : `Player 2 (${acc2}%)`;

    hl.innerHTML = `
      <div class="highlight-badge"><strong>Heavy Hitter</strong><span>${topDmg}</span></div>
      <div class="highlight-badge"><strong>Sharpshooter</strong><span>${sharp}</span></div>
      <div class="highlight-badge"><strong>Chrono Evader</strong><span>${topDash} dashes</span></div>
    `;
  }

  function renderPlayerStats(elId, st) {
    const acc = st.shotsFired > 0 ? Math.round((st.shotsHit / st.shotsFired) * 100) : 0;
    document.getElementById(elId).innerHTML = `
      <div class="stat-row-item"><span>Damage Dealt</span><strong>${Math.round(st.damageDealt)}</strong></div>
      <div class="stat-row-item"><span>Damage Taken</span><strong>${Math.round(st.damageTaken)}</strong></div>
      <div class="stat-row-item"><span>Accuracy</span><strong>${acc}% (${st.shotsHit}/${st.shotsFired})</strong></div>
      <div class="stat-row-item"><span>Ultimates Used</span><strong>${st.ultsUsed}</strong></div>
      <div class="stat-row-item"><span>Dashes</span><strong>${st.dashesUsed}</strong></div>
      <div class="stat-row-item"><span>Power-Ups</span><strong>${st.powerUpsGrabbed}</strong></div>
    `;
  }

  function bindEvents() {
    // Title buttons
    document.getElementById('btn-play-2p').addEventListener('click', () => {
      Aether.Audio.init();
      Aether.Audio.click();
      state.mode = '2p';
      renderSelectScreen();
      showScreen('screen-select');
    });

    document.getElementById('btn-play-1p').addEventListener('click', () => {
      Aether.Audio.init();
      Aether.Audio.click();
      state.mode = '1p';
      renderSelectScreen();
      showScreen('screen-select');
    });

    document.getElementById('btn-toggle-audio').addEventListener('click', (e) => {
      Aether.Audio.init();
      const next = !Aether.Audio.isEnabled();
      Aether.Audio.setEnabled(next);
      e.currentTarget.textContent = `Sound: ${next ? 'ON' : 'OFF'}`;
      if (next) Aether.Audio.click();
    });

    // Guide & Settings Modals
    document.getElementById('btn-how-to-play').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-guide').classList.remove('hidden');
    });
    document.getElementById('btn-close-guide').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-guide').classList.add('hidden');
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      Aether.Audio.click();
      syncSettingsModal();
      document.getElementById('modal-settings').classList.remove('hidden');
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-settings').classList.add('hidden');
    });
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      saveSettings();
      Aether.Audio.click();
      document.getElementById('modal-settings').classList.add('hidden');
    });

    // Select screen
    document.getElementById('btn-select-back').addEventListener('click', () => {
      Aether.Audio.click();
      showScreen('screen-title');
    });
    document.getElementById('btn-start-match').addEventListener('click', () => {
      Aether.Audio.click();
      launchMatch();
    });

    // Pause modal
    document.getElementById('btn-resume').addEventListener('click', () => {
      Aether.Audio.click();
      Aether.Engine.setPaused(false);
    });
    document.getElementById('btn-restart-match').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-pause').classList.add('hidden');
      Aether.Engine.stopMatch();
      launchMatch();
    });
    document.getElementById('btn-quit-to-select').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-pause').classList.add('hidden');
      Aether.Engine.stopMatch();
      renderSelectScreen();
      showScreen('screen-select');
    });
    document.getElementById('btn-quit-to-title').addEventListener('click', () => {
      Aether.Audio.click();
      document.getElementById('modal-pause').classList.add('hidden');
      Aether.Engine.stopMatch();
      showScreen('screen-title');
    });

    // Victory screen
    document.getElementById('btn-rematch').addEventListener('click', () => {
      Aether.Audio.click();
      launchMatch();
    });
    document.getElementById('btn-victory-select').addEventListener('click', () => {
      Aether.Audio.click();
      renderSelectScreen();
      showScreen('screen-select');
    });
    document.getElementById('btn-victory-title').addEventListener('click', () => {
      Aether.Audio.click();
      showScreen('screen-title');
    });

    // Escape / P pause toggle
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && Aether.Engine.isRunning()) {
        Aether.Engine.setPaused(!Aether.Engine.isPaused());
      }
    });
  }

  function init() {
    loadSettings();
    initMenuBackground();
    bindEvents();
  }

  return { init };
})();
