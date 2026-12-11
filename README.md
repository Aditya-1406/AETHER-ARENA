# AETHER ARENA // Chrono-Mech Duel

A fast-paced **2-player local tactical mech brawler** (with an optional **1P vs CPU** skirmish mode) built in pure **HTML5, CSS3, and Vanilla JavaScript** — zero frameworks, zero external assets, and procedural Web Audio API sound effects.

---

## Features

- **2-Player Local PvP & 1P vs CPU**: Battle a friend on a shared keyboard or test your skills against a tactical AI opponent (`Recruit`, `Veteran`, or `Ace Pilot` difficulty).
- **4 Playable Chrono-Mechs** (each with unique stats, primary weapon, tactical skill, and ultimate):
  - **Vanguard** *(Balanced Striker)* — Twin Pulse Rifle, *Aegis Pulse* (clears enemy projectiles + knockback), *Orbital Barrage* (7 homing missiles).
  - **Phantom** *(Precision Assassin)* — Flux Sniper, *Phase Blade* (returning slowing boomerang), *Singularity Rail* (instant arena-wide piercing beam).
  - **Titan** *(Heavy Juggernaut)* — Tri-Scatter Cannon, *Magma Mortar* (AoE plasma shell), *Fortress Overdrive* (overshield + speed + rapid fire).
  - **Volt** *(Arc Skirmisher)* — Arc Repeater, *EMP Mine* (proximity stun trap), *Tempest Nova* (16-way arc burst + haste).
- **4 Combat Arenas**:
  - **Cyber Nexus** — Symmetrical cover pillars, destructible crates, and corner speed-boost pads.
  - **Reactor Core** — Central plasma vent hazard and linked flank teleporters.
  - **Iron Colosseum** — Tight close-quarters corridors and barricades.
  - **Void Station** — Long-range sightlines, EMP slowing fields, and 3-way warp gates.
- **Core Combat Mechanics**:
  - **Chrono Dash** with brief invulnerability frames (i-frames) to dodge projectiles.
  - **Arena Power-Ups**: Repair Kit (`+35 HP`), Overdrive (`+35% DMG & +20% Speed`), Aegis Core (`+45 Overshield`), and Chrono Haste (`2x Fire Rate`).
  - **Sudden Death**: When the round timer hits `00:00`, a shrinking plasma ring closes in on the arena.
  - **Post-Match Stats & Highlights**: Tracks Damage Dealt/Taken, Accuracy, Ultimates Used, Dashes, and Power-Ups grabbed.
- **Procedural Web Audio Synthesizer**: Real-time synthesized weapon fire, dashes, explosions, pickups, and round fanfares.

---

## Controls

| Action | Player 1 | Player 2 |
| :--- | :--- | :--- |
| **Move / Aim** | `W` `A` `S` `D` | `↑` `←` `↓` `→` |
| **Primary Fire** | `F` (hold for auto) | `J` (hold for auto) |
| **Tactical Skill** | `G` | `K` |
| **Chrono Dash** | `H` | `L` |
| **Ultimate Ability** | `R` (at 100%) | `U` (at 100%) |
| **Pause Match** | `ESC` or `P` | `ESC` or `P` |

---

## Getting Started

No build step or package installation is required.

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/<your-repo-name>.git
   cd <your-repo-name>
   ```
2. Open `index.html` directly in any modern browser, **or** serve it with a local static server:
   ```bash
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080`.

---

## Project Structure

```text
├── index.html          # Screens, modals, and HUD markup
├── styles/
│   ├── main.css        # Base theme, buttons, modals, and form controls
│   ├── menus.css       # Title, Mech/Arena select, guide, and victory screens
│   └── hud.css         # In-game health/shield bars, cooldowns, and feed
└── js/
    ├── config.js       # Mech kits, arena layouts, power-ups, and keybinds
    ├── audio.js        # Procedural Web Audio API sound synthesizer
    ├── input.js        # 2-player keyboard input manager
    ├── particles.js    # Particles, shockwaves, beams, shake, and hit-stop
    ├── projectiles.js  # Bullets, homing missiles, boomerangs, mortars, mines
    ├── arena.js        # Walls, crates, hazards, teleporters, boost pads, ring
    ├── entities.js     # Mech class, abilities, buffs, and match stats
    ├── ai.js           # Tactical CPU AI controller
    ├── renderer.js     # 2D HTML5 Canvas renderer & arena previewer
    ├── engine.js       # Main game loop, round state machine, HUD sync
    ├── ui.js           # Menu navigation, settings persistence, victory screen
    └── main.js         # Application entry point
```
