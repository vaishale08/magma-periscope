# Magma Periscope

A 2D browser game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Completed Phases

### Phase 1: Project Setup
- Responsive DPR-aware `#game-canvas` (960×540 logical 16:9).
- Minimal HUD bar (`STATE`, `LEVEL`, `DEPTH`, `FPS`).
- Clamped delta-time `requestAnimationFrame` loop and `assets/` directory.

### Phase 2: Volcanic Main Menu
- **Play**: Launches the currently selected level.
- **Level Selection**: Choose between *Magma Trench* (1×), *Obsidian Ridge* (1.5×), and *Caldera Core* (2×).
- **Instructions**: Field manual overlay with controls and objective.
- **Sound**: Working ON/OFF toggle backed by Web Audio API synthesized UI tones.
- **Restart**: Resets depth and restarts the active level (available in both Main Menu and Pause Menu).

### Phase 3: Volcanic Environment
- Parallax scrolling volcanic tunnels with jagged basalt ceiling and floor walls.
- Animated flowing lava river with upward incandescent heat glow.
- Pulsing glowing crystal clusters anchored to basalt formations.
- Rising smoke plumes, steam vents, and floating magma embers.

### Phase 4: Periscope System
- 3 rotatable prism stalks with adjustable angles and brass mechanical columns.
- Realistic ray-segment light reflection using the law of reflection (`R = D - 2(D·N)N`).
- Interactive controls: drag any prism stalk with the mouse/pointer, press `Q`/`E` to rotate, and `1`/`2`/`3` or `Tab` to switch stalks.

### Phase 5: Player Character
- Controllable volcanic diving suit with smooth `WASD` / Arrow key movement.
- Mouse-aiming visor and headlamp light cone.
- Collision detection against tunnel ceiling, molten lava floor (with heat bounce/flash), and prism stalk heads.
- Animated bobbing, velocity tilt, thruster flame trail, and `[F]` interaction prompt near prism stalks.

### Phase 6: Spotlight System
- Two sweeping ceiling-mounted volcanic spotlights creating illuminated corridors.
- Basalt corridor baffle walls that realistically obstruct spotlight rays and cast shadows.
- Secondary reflected spotlight beams when a spotlight sweeps across a rotatable prism stalk.
- Offscreen `destination-out` lighting mask for restricted visibility during gameplay.

### Phase 7: Sentry AI
- Two patrolling volcanic drone sentries with bobbing movement animations and glowing scanner eyes.
- Directional detection cones that shift from amber (`PATROL`) to crimson (`ALERT`) when spotting the player.
- Suspicion meter, direct-intercept detection, and a `MISSION FAILED` overlay with **Retry Level** and **Main Menu** actions.

### Phase 8: Volcanic Vent Hazards
- Three staggered volcanic vents cycling through `IDLE` → `WARNING` → `ERUPTING`.
- Pulsing `▲ HEAT` warning indicators, dashed danger zone preview, and glowing vent mouths before eruption.
- Billowing steam jets and dangerous heat zones that push the player upward and build heat exposure until failure if overexposed.

### Phase 9: Puzzle Logic
- Target crystal receiver placed at level-specific heights on the far wall.
- Real-time beam path validation checking reflected segments against the target receiver.
- Visual charge ring, pulsing halo, and rising harmonic audio feedback when aligned.
- Completion condition triggers the `LEVEL COMPLETE` overlay with **Next Level**, **Replay Level**, and **Main Menu** actions.

### Phase 10: Level 1 (Tutorial)
- Beginner-friendly **Magma Trench** tutorial with 1 wide prism stalk (`P1`), 1 target crystal, 1 slow sentry, and 1 gentle vent.
- On-canvas step-by-step instruction banner that reacts live when the beam locks onto the target.

### Phase 12: Level 2 (Obsidian Ridge)
- Challenging split-corridor cavern with **2 targets** (`TARGET 1` & `TARGET 2`), **3 rotatable prisms**, horizontal basalt corridor dividers, **2 patrolling sentries**, and **3 volcanic vents**.
- Targets lock in green once charged to 100%; locking both completes the level.

### Phase 13: Advanced Puzzles
- Live `TARGETS: X / Y` and countdown timer pill for Levels 2 and 3.
- Dual-target locking and timed sequences (60s in Level 2, 45s in Level 3).
- Incorrect alignment penalty in Level 3: misaligned beams accelerate timer drain and display a `MISALIGNED!` warning.

### Phase 14: Advanced AI & Moving Hazards
- Complex sinusoidal weaving sentry patrols on Levels 2 & 3.
- Dynamic detection cones that widen during `ALERT` state.
- Moving molten slag orb hazards bouncing across Levels 2 & 3 with knockback and heat damage.

### Phase 15: Physics & Collision System
- Accurate circle-vs-segment collision between the player and interior basalt corridor walls.
- Beam-vs-obstacle ray obstruction against corridor walls inside `traceLightBeam`.
- Verified player–enemy, player–hazard (vents & slag orbs), and prism stalk push-out collisions.

### Phase 16: HUD
- Top bar displays **Level**, **Objective**, **Target Status** (`locked/total`), **Timer**, and **FPS**.
- Bottom telemetry bar (visible during gameplay/pause) displays live **Prism Angles**, color-coded **Hazard Warnings** (`CLEAR`, `VENT WARNING`, `VENT ERUPTING`, `SENTRY ALERT`, `MISALIGNED`), and **Player Suit Heat Status** bar.

### Phase 17: Audio & Effects
- Web Audio API synthesized sound effects for vent eruptions (filtered noise hiss), sentry alert chirps, prism interactions, beam chimes, victory fanfare, and failure alarm.
- Dynamic particle burst system (`spawnParticles`, `updateParticles`, `drawParticles`) for erupting vents and sentry alerts, paired with subtle screen shake.

### Phase 18: Game Progression
- Persistent level progression (`localStorage`) tracking cleared chambers (`✓`) and sequential unlocking (`🔒` until prior level is cleared).
- Full flow across Main Menu, Level Selection, Pause, Mission Failed (**Retry Level** / **Main Menu**), and Level Complete (**Next Level** / **Replay Level** / **Main Menu**).

### Phase 19 & 20: Final Delivery & Responsive Polish
- Verified clean syntax (`node --check game.js`) and added mobile-responsive `@media (max-width: 640px)` styles for HUD, telemetry, panels, and level cards.
- All 20 phases integrated into the final playable build.

### Controls
- **Mouse / Pointer**: Aim the periscope reticle during gameplay.
- **Enter**: Start from the main menu.
- **P / Esc**: Pause, resume, or close sub-menus.

### Running Locally
Open `index.html` directly in a modern web browser.
