# Platform Painter (G0040)

A hand-painted 2D puzzle-platformer built with HTML5 Canvas, CSS3, vanilla JavaScript, and procedural Web Audio sound effects. Missing platforms block your path to the exit—spend your limited magical ink to paint horizontal bridges or vertical walls inside glowing Paint Zones while avoiding hazards.

## Gameplay & Mechanics

- **Move & Jump**: Navigate platforms with smooth acceleration, coyote time, jump buffering, and variable jump height.
- **Paint Platforms**: Click and drag inside dashed **Paint Zones** to draw solid horizontal or vertical platforms. Longer strokes consume more ink.
- **Placement Rules**: You cannot paint outside Paint Zones, without sufficient ink, or over the player, hazards, the exit door, or existing platforms.
- **Collectibles**:
  - **Ink Bottles**: Refill your ink meter mid-round.
  - **Golden Drops**: Award `+150` bonus points.
  - **Stars (`★`)**: Award `+300` bonus points and track round mastery.
- **Hazards**: Static spikes, moving spikes, rotating paint-blades, falling spiked blocks (with `!` warning), and timed danger zones.

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Move left / right |
| `Space` or `↑` | Jump (hold for higher jump) |
| Left Mouse Drag / Touch Drag | Paint horizontal or vertical platform |
| `R` | Restart current round |
| `Esc` | Pause / resume game |

## Rounds

1. **First Brush** (Easy) — Learn movement, jumping, and your first painted bridge.
2. **Ink and Instinct** (Medium) — Manage tighter ink reserves and static spikes.
3. **The Moving Canvas** (Hard) — Vertical climbs with moving platforms and patrolling traps.
4. **Hazard Gallery** (Very Hard) — Timed danger zones, falling blocks, and spinning blades.
5. **The Masterpiece** (Final) — Multi-route gauntlet combining every hazard and tight ink economy.

## Running Locally

No build tools or package dependencies are required.

1. Clone or download the repository.
2. Open `index.html` directly in a modern browser, or serve the folder with any static HTTP server:
   ```bash
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000`.

## Project Structure

- `index.html` — Game shell, HUD, menu, round select, tutorial, pause, and result overlays.
- `style.css` — Responsive layout, pastel ink-outlined UI styling, and animations.
- `script.js` — Game loop, physics, platform painting, hazard logic, rendering, and `localStorage` save state.
- `levels.js` — Level definitions, themes, paint zones, hazards, collectibles, and tutorial hints for all 5 rounds.
- `audio.js` — Procedural Web Audio API synthesizer (`PlatformPainterAudio`) for sound effects.
- `assets/brush-icon.svg` — SVG favicon and HUD emblem.
