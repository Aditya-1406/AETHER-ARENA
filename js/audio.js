/* ==========================================================================
   AETHER ARENA — Procedural Web Audio Synthesizer
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let volume = 0.65;

  function init() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? volume : 0;
      masterGain.connect(ctx.destination);
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.02);
    }
  }

  function isEnabled() {
    return enabled;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (masterGain && ctx && enabled) {
      masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.25, delay = 0) {
    if (!enabled) return;
    init();
    if (!ctx || !masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration, filterFreq = 800, gainVal = 0.25) {
    if (!enabled) return;
    init();
    if (!ctx || !masterGain) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    noise.start();
    noise.stop(ctx.currentTime + duration);
  }

  return {
    init,
    setEnabled,
    isEnabled,
    setVolume,

    click() {
      playTone(540, 760, 0.06, 'triangle', 0.14);
    },

    shoot(mechId) {
      if (mechId === 'phantom') {
        playTone(980, 210, 0.16, 'sawtooth', 0.2);
      } else if (mechId === 'titan') {
        playTone(220, 65, 0.18, 'square', 0.22);
        playNoise(0.12, 600, 0.16);
      } else if (mechId === 'volt') {
        playTone(720, 380, 0.07, 'triangle', 0.14);
      } else {
        playTone(560, 220, 0.09, 'sawtooth', 0.16);
      }
    },

    dash() {
      playTone(240, 620, 0.13, 'sine', 0.18);
      playNoise(0.1, 1400, 0.12);
    },

    skill() {
      playTone(420, 880, 0.18, 'triangle', 0.2);
    },

    ult() {
      playTone(220, 880, 0.28, 'sawtooth', 0.26);
      playTone(330, 1320, 0.34, 'triangle', 0.2, 0.06);
    },

    hit(isShield = false) {
      if (isShield) {
        playTone(880, 520, 0.08, 'sine', 0.16);
      } else {
        playTone(190, 75, 0.09, 'square', 0.18);
      }
    },

    explosion() {
      playTone(140, 32, 0.38, 'sawtooth', 0.32);
      playNoise(0.35, 550, 0.34);
    },

    powerup() {
      playTone(523.25, 659.25, 0.1, 'triangle', 0.2, 0);
      playTone(659.25, 783.99, 0.12, 'triangle', 0.2, 0.07);
      playTone(783.99, 1046.5, 0.16, 'triangle', 0.22, 0.14);
    },

    teleport() {
      playTone(300, 1100, 0.2, 'sine', 0.2);
    },

    roundStart() {
      playTone(440, 440, 0.12, 'triangle', 0.22, 0);
      playTone(554.37, 554.37, 0.12, 'triangle', 0.22, 0.14);
      playTone(880, 880, 0.28, 'triangle', 0.28, 0.28);
    },

    roundWin() {
      playTone(523.25, 523.25, 0.14, 'triangle', 0.24, 0);
      playTone(659.25, 659.25, 0.14, 'triangle', 0.24, 0.12);
      playTone(783.99, 783.99, 0.16, 'triangle', 0.24, 0.24);
      playTone(1046.5, 1046.5, 0.34, 'triangle', 0.28, 0.38);
    },
  };
})();
