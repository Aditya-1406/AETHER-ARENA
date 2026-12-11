/* ==========================================================================
   AETHER ARENA — 2-Player Keyboard Input Manager
   ========================================================================== */

window.Aether = window.Aether || {};

Aether.Input = (function () {
  const held = new Set();
  const justPressed = new Set();
  const prevKeys = new Set();

  const gameCodes = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'KeyF', 'KeyG', 'KeyH', 'KeyR',
    'KeyJ', 'KeyK', 'KeyL', 'KeyU',
  ]);

  function attach() {
    window.addEventListener('keydown', (e) => {
      if (gameCodes.has(e.code)) {
        e.preventDefault();
      }
      if (!held.has(e.code)) {
        justPressed.add(e.code);
      }
      held.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      held.delete(e.code);
    });

    window.addEventListener('blur', () => {
      held.clear();
      justPressed.clear();
    });
  }

  function isHeld(code) {
    return held.has(code);
  }

  function wasPressed(code) {
    return justPressed.has(code);
  }

  function endFrame() {
    justPressed.clear();
    prevKeys.clear();
    held.forEach((k) => prevKeys.add(k));
  }

  function getPlayerInput(playerNum) {
    const binds = Aether.Config.KEYBINDS[playerNum];
    let mx = 0;
    let my = 0;
    if (isHeld(binds.left)) mx -= 1;
    if (isHeld(binds.right)) mx += 1;
    if (isHeld(binds.up)) my -= 1;
    if (isHeld(binds.down)) my += 1;

    if (mx !== 0 && my !== 0) {
      const inv = 1 / Math.SQRT2;
      mx *= inv;
      my *= inv;
    }

    return {
      moveX: mx,
      moveY: my,
      fire: isHeld(binds.fire),
      skill: wasPressed(binds.skill),
      dash: wasPressed(binds.dash),
      ult: wasPressed(binds.ult),
    };
  }

  return {
    attach,
    isHeld,
    wasPressed,
    endFrame,
    getPlayerInput,
  };
})();
