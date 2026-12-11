/* ==========================================================================
   AETHER ARENA — Application Entry Point
   ========================================================================== */

window.addEventListener('DOMContentLoaded', () => {
  Aether.Input.attach();
  Aether.Renderer.init(document.getElementById('game-canvas'));
  Aether.UI.init();
});
