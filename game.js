/**
 * Magma Periscope - Phase 2: Volcanic Main Menu
 * Adds functional Play, Level Selection, Instructions, Sound toggle (Web Audio),
 * and Restart buttons alongside the responsive 2D canvas loop.
 */

(function () {
  "use strict";

  const LEVELS = [
    {
      id: 1,
      name: "Magma Trench",
      speedMultiplier: 1,
      horizonColor: "#4d1706",
      glowColor: "rgba(255, 115, 29, 0.35)",
    },
    {
      id: 2,
      name: "Obsidian Ridge",
      speedMultiplier: 1.5,
      horizonColor: "#5e1c08",
      glowColor: "rgba(255, 90, 18, 0.42)",
    },
    {
      id: 3,
      name: "Caldera Core",
      speedMultiplier: 2,
      horizonColor: "#781d06",
      glowColor: "rgba(255, 59, 0, 0.52)",
    },
  ];

  const GAME_CONFIG = {
    logicalWidth: 960,
    logicalHeight: 540,
    maxDeltaTime: 0.05,
    baseDepthRate: 4,
  };

  const GAME_STATES = {
    TITLE: "TITLE",
    LEVEL_SELECT: "LEVEL_SELECT",
    INSTRUCTIONS: "INSTRUCTIONS",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!canvas || !ctx) {
    console.error("Magma Periscope: Could not initialize 2D canvas context.");
    return;
  }

  // DOM references
  const hudLevelEl = document.getElementById("hud-level");
  const hudObjectiveEl = document.getElementById("hud-objective");
  const hudTargetsEl = document.getElementById("hud-targets");
  const hudTimerEl = document.getElementById("hud-timer");
  const hudFpsEl = document.getElementById("hud-fps");
  const hudTelemetryEl = document.getElementById("hud-telemetry");
  const hudPrismsEl = document.getElementById("hud-prisms");
  const hudHazardEl = document.getElementById("hud-hazard");
  const hudHeatFillEl = document.getElementById("hud-heat-fill");
  const hudPlayerStatusEl = document.getElementById("hud-player-status");
  const menuSelectedLevelEl = document.getElementById("menu-selected-level");

  const mainMenuEl = document.getElementById("main-menu");
  const levelMenuEl = document.getElementById("level-menu");
  const instructionsMenuEl = document.getElementById("instructions-menu");
  const pauseMenuEl = document.getElementById("pause-menu");
  const gameoverMenuEl = document.getElementById("gameover-menu");
  const gameoverReasonEl = document.getElementById("gameover-reason");
  const completeMenuEl = document.getElementById("complete-menu");
  const completeSubtitleEl = document.getElementById("complete-subtitle");

  const btnPlay = document.getElementById("btn-play");
  const btnLevels = document.getElementById("btn-levels");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnSound = document.getElementById("btn-sound");
  const btnRestart = document.getElementById("btn-restart");
  const btnLevelPlay = document.getElementById("btn-level-play");
  const btnLevelBack = document.getElementById("btn-level-back");
  const btnInstructionsBack = document.getElementById("btn-instructions-back");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseSound = document.getElementById("btn-pause-sound");
  const btnPauseMenu = document.getElementById("btn-pause-menu");
  const btnRetry = document.getElementById("btn-retry");
  const btnGameoverMenu = document.getElementById("btn-gameover-menu");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnCompleteReplay = document.getElementById("btn-complete-replay");
  const btnCompleteMenu = document.getElementById("btn-complete-menu");
  const levelCards = Array.from(document.querySelectorAll(".level-card"));

  const state = {
    mode: GAME_STATES.TITLE,
    selectedLevel: LEVELS[0],
    soundEnabled: true,
    elapsed: 0,
    depth: 0,
    fps: 0,
    fpsTimer: 0,
    frameCount: 0,
    lastTimestamp: 0,
    rafId: null,
    audioCtx: null,
    viewport: {
      width: GAME_CONFIG.logicalWidth,
      height: GAME_CONFIG.logicalHeight,
      dpr: 1,
    },
    input: {
      keys: new Set(),
      pointer: { x: GAME_CONFIG.logicalWidth / 2, y: GAME_CONFIG.logicalHeight / 2, down: false },
    },
    scrollX: 0,
    embers: Array.from({ length: 28 }, (_, i) => ({
      x: (i * 0.037) % 1,
      y: (i * 0.13) % 1,
      speed: 0.04 + (i % 5) * 0.015,
      size: 1.5 + (i % 3) * 1.2,
    })),
    // Volcanic tunnel basalt pillars (repeating normalized segments)
    basaltSegments: Array.from({ length: 16 }, (_, i) => ({
      index: i,
      topHeight: 0.14 + ((i * 7) % 5) * 0.032,
      bottomHeight: 0.16 + ((i * 5) % 4) * 0.025,
      widthFactor: 0.85 + ((i * 3) % 4) * 0.1,
      hasCrystal: i % 3 === 0,
      crystalTop: i % 2 === 0,
      crystalColor: i % 6 === 0 ? "#ff5c38" : i % 3 === 0 ? "#4de6ff" : "#ffb347",
    })),
    // Rising smoke & steam plumes
    steamParticles: Array.from({ length: 22 }, (_, i) => ({
      x: (i * 0.049) % 1,
      y: 0.35 + ((i * 0.17) % 0.65),
      speed: 0.035 + (i % 4) * 0.012,
      radius: 14 + (i % 5) * 7,
      alpha: 0.08 + (i % 4) * 0.035,
      isSteam: i % 2 === 0,
      drift: ((i % 5) - 2) * 0.008,
    })),
    // Phase 4: Rotatable periscope prism stalks
    selectedStalkIndex: 0,
    draggingStalkIndex: -1,
    prismStalks: [
      { id: 1, nx: 0.30, ny: 0.42, baseY: 0.88, mirrorLen: 54, angle: Math.PI * 0.24 },
      { id: 2, nx: 0.56, ny: 0.62, baseY: 0.88, mirrorLen: 54, angle: -Math.PI * 0.22 },
      { id: 3, nx: 0.78, ny: 0.34, baseY: 0.88, mirrorLen: 54, angle: Math.PI * 0.18 },
    ],
    // Phase 5: Controllable volcanic explorer/diver player
    player: {
      x: 150,
      y: 260,
      vx: 0,
      vy: 0,
      radius: 18,
      aimAngle: 0,
      facing: 1,
      moveSpeed: 225,
      heatFlash: 0,
      nearbyStalkIndex: -1,
      thrusterPhase: 0,
    },
    // Phase 6: Rotating spotlights & obstructing basalt corridor walls
    spotlights: [
      { id: 1, nx: 0.42, ny: 0.14, baseAngle: Math.PI * 0.5, sweepRange: 0.55, speed: 0.85, phase: 0, fov: 0.24, range: 430 },
      { id: 2, nx: 0.74, ny: 0.14, baseAngle: Math.PI * 0.52, sweepRange: 0.62, speed: 1.05, phase: 2.1, fov: 0.22, range: 420 },
    ],
    corridorWalls: [
      { x1n: 0.44, y1n: 0.36, x2n: 0.44, y2n: 0.60 },
      { x1n: 0.67, y1n: 0.48, x2n: 0.67, y2n: 0.74 },
    ],
    lightCanvas: document.createElement("canvas"),
    // Phase 7: Patrolling Sentry AI drones
    sentries: [
      { id: 1, x: 380, y: 210, minXn: 0.32, maxXn: 0.60, ny: 0.30, dir: 1, speed: 68, alertLevel: 0, state: "PATROL", bobPhase: 0, viewRange: 145, viewFov: 0.42 },
      { id: 2, x: 690, y: 360, minXn: 0.56, maxXn: 0.86, ny: 0.66, dir: -1, speed: 78, alertLevel: 0, state: "PATROL", bobPhase: 1.7, viewRange: 140, viewFov: 0.42 },
    ],
    // Phase 8: Volcanic vent hazards
    vents: [
      { id: 1, nx: 0.24, width: 34, heightFactor: 0.56, cycle: 5.8, warnAt: 3.1, eruptAt: 4.3, phase: 0.0, state: "IDLE", steamOffset: 0 },
      { id: 2, nx: 0.50, width: 36, heightFactor: 0.64, cycle: 6.2, warnAt: 3.4, eruptAt: 4.6, phase: 2.2, state: "IDLE", steamOffset: 0 },
      { id: 3, nx: 0.84, width: 34, heightFactor: 0.58, cycle: 5.4, warnAt: 2.8, eruptAt: 3.9, phase: 4.0, state: "IDLE", steamOffset: 0 },
    ],
    playerHeat: 0,
    // Phase 9/12: Puzzle target crystals & beam activation state
    targets: [
      { id: 1, nx: 0.86, ny: 0.62, radius: 22, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
    ],
    // Phase 13: Advanced puzzle timer & penalty state
    levelTimer: 0,
    penaltyFlash: 0,
    // Phase 14: Moving magma orb hazards
    movingHazards: [
      { x: 0.35, y: 0.35, vx: 0.08, vy: 0.05, r: 10 },
      { x: 0.68, y: 0.58, vx: -0.09, vy: 0.06, r: 11 },
    ],
    // Phase 17: Dynamic FX particles & ambient audio state
    particles: [],
    ambientGain: null,
    screenShake: 0,
    lastVentStates: {},
    lastSentryStates: {},
    // Phase 18: Level progression tracking
    unlockedLevel: 1,
    completedLevels: new Set(),
  };

  function ensureAudioContext() {
    if (!state.soundEnabled) return null;
    if (!state.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        state.audioCtx = new AudioCtx();
      }
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    return state.audioCtx;
  }

  function playTone(frequency, duration, type = "triangle", volume = 0.08) {
    if (!state.soundEnabled) return;
    const audioCtx = ensureAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playNoiseBurst(duration = 0.22, filterFreq = 900, volume = 0.04) {
    if (!state.soundEnabled) return;
    const audioCtx = ensureAudioContext();
    if (!audioCtx) return;

    const bufferSize = Math.floor(audioCtx.sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  function spawnParticles(x, y, color, count = 10, speed = 95, life = 0.55) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 2 + Math.random() * 3,
        color,
      });
    }
    if (state.particles.length > 180) {
      state.particles.splice(0, state.particles.length - 180);
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
    if (state.screenShake > 0) {
      state.screenShake = Math.max(0, state.screenShake - dt * 14);
    }
  }

  function drawParticles() {
    if (!state.particles.length) return;
    ctx.save();
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    state.viewport.width = width;
    state.viewport.height = height;
    state.viewport.dpr = dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player safely inside viewport bounds after resize
    state.player.x = Math.max(state.player.radius + 8, Math.min(width - state.player.radius - 8, state.player.x));
    state.player.y = Math.max(height * 0.17 + state.player.radius, Math.min(height * 0.87 - state.player.radius, state.player.y));
  }

  function updateHud() {
    if (hudLevelEl) hudLevelEl.textContent = `${state.selectedLevel.id} - ${state.selectedLevel.name}`;
    if (hudFpsEl) hudFpsEl.textContent = String(state.fps);
    if (menuSelectedLevelEl) {
      menuSelectedLevelEl.textContent = `Selected: Level ${state.selectedLevel.id} — ${state.selectedLevel.name}`;
    }

    const totalTargets = state.targets.length || 1;
    const lockedTargets = state.targets.filter((t) => t.locked).length;
    if (hudTargetsEl) hudTargetsEl.textContent = `${lockedTargets}/${totalTargets}`;

    if (hudObjectiveEl) {
      if (state.selectedLevel.id === 1) {
        hudObjectiveEl.textContent = lockedTargets >= 1 ? "Complete!" : "Aim P1 at Target";
      } else if (state.selectedLevel.id === 2) {
        hudObjectiveEl.textContent = "Lock both targets";
      } else {
        hudObjectiveEl.textContent = "Lock both before time runs out";
      }
    }

    if (hudTimerEl) {
      hudTimerEl.textContent = state.selectedLevel.id === 1 ? "∞" : `${Math.ceil(state.levelTimer)}s`;
    }

    const showTelemetry = state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED;
    hudTelemetryEl?.classList.toggle("hidden", !showTelemetry);

    if (hudPrismsEl) {
      hudPrismsEl.textContent = state.prismStalks
        .map((s) => {
          const deg = Math.round((((s.angle * 180) / Math.PI) % 360 + 360) % 360);
          return `P${s.id} ${deg}°`;
        })
        .join("  ");
    }

    if (hudHazardEl) {
      const sentryAlert = state.sentries.some((s) => s.state === "ALERT");
      const ventErupt = state.vents.some((v) => v.state === "ERUPTING");
      const ventWarn = state.vents.some((v) => v.state === "WARNING");

      hudHazardEl.classList.remove("warn", "danger");
      if (sentryAlert) {
        hudHazardEl.textContent = "HAZARD: SENTRY ALERT";
        hudHazardEl.classList.add("danger");
      } else if (ventErupt) {
        hudHazardEl.textContent = "HAZARD: VENT ERUPTING";
        hudHazardEl.classList.add("danger");
      } else if (state.penaltyFlash > 0.35 && state.selectedLevel.id === 3) {
        hudHazardEl.textContent = "HAZARD: MISALIGNED";
        hudHazardEl.classList.add("warn");
      } else if (ventWarn) {
        hudHazardEl.textContent = "HAZARD: VENT WARNING";
        hudHazardEl.classList.add("warn");
      } else {
        hudHazardEl.textContent = "HAZARD: CLEAR";
      }
    }

    const heatPct = Math.round(state.playerHeat * 100);
    if (hudHeatFillEl) hudHeatFillEl.style.width = `${heatPct}%`;
    if (hudPlayerStatusEl) {
      hudPlayerStatusEl.textContent = heatPct >= 75 ? "CRITICAL" : heatPct >= 35 ? "HOT" : "OK";
    }
  }

  function updateSoundButtons() {
    const label = state.soundEnabled ? "Sound: ON" : "Sound: OFF";
    [btnSound, btnPauseSound].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.setAttribute("aria-pressed", String(state.soundEnabled));
    });
  }

  function setScreen(nextMode) {
    state.mode = nextMode;
    mainMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.TITLE);
    levelMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.LEVEL_SELECT);
    instructionsMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.INSTRUCTIONS);
    pauseMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.PAUSED);
    gameoverMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.GAME_OVER);
    completeMenuEl?.classList.toggle("hidden", nextMode !== GAME_STATES.LEVEL_COMPLETE);
    if (nextMode === GAME_STATES.LEVEL_SELECT) {
      updateLevelCards();
    }
    updateHud();
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem("magma_periscope_progress");
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.unlockedLevel === "number") {
        state.unlockedLevel = Math.max(1, Math.min(LEVELS.length, data.unlockedLevel));
      }
      if (Array.isArray(data.completedLevels)) {
        state.completedLevels = new Set(data.completedLevels);
      }
    } catch {
      // Ignore storage errors in private/restricted browsers
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        "magma_periscope_progress",
        JSON.stringify({
          unlockedLevel: state.unlockedLevel,
          completedLevels: Array.from(state.completedLevels),
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function updateLevelCards() {
    levelCards.forEach((card) => {
      const lvlId = Number(card.dataset.level);
      const locked = lvlId > state.unlockedLevel;
      const cleared = state.completedLevels.has(lvlId);
      card.disabled = locked;
      card.style.opacity = locked ? "0.45" : "1";
      card.classList.toggle("selected", lvlId === state.selectedLevel.id);

      const numEl = card.querySelector(".level-num");
      if (numEl) {
        numEl.textContent = cleared ? `LVL ${lvlId} ✓` : locked ? `LVL ${lvlId} 🔒` : `LVL ${lvlId}`;
      }
    });
  }

  function configureTargetForLevel() {
    const { width, height } = state.viewport;
    const lvl = state.selectedLevel.id;

    if (lvl === 1) {
      // Phase 10: Beginner-friendly Tutorial Level (1 prism, 1 target, 1 slow sentry, 1 vent)
      state.prismStalks = [
        { id: 1, nx: 0.44, ny: 0.42, baseY: 0.88, mirrorLen: 72, angle: Math.PI * 0.28 },
      ];
      state.selectedStalkIndex = 0;
      // Clear corridor wall out of P1's beam path so the emitter reaches P1 and reflects cleanly to Target 1
      state.corridorWalls = [];
      state.sentries = [
        { id: 1, x: 0.66 * width, y: 0.68 * height, minXn: 0.54, maxXn: 0.78, ny: 0.68, dir: 1, speed: 44, alertLevel: 0, state: "PATROL", bobPhase: 0, viewRange: 120, viewFov: 0.36 },
      ];
      state.vents = [
        { id: 1, nx: 0.26, width: 34, heightFactor: 0.46, cycle: 6.8, warnAt: 3.6, eruptAt: 5.2, phase: 0.0, state: "IDLE", steamOffset: 0 },
      ];
      state.targets = [
        { id: 1, nx: 0.86, ny: 0.62, radius: 22, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
      ];
      state.levelTimer = 0; // No timer pressure in Tutorial Level 1
    } else if (lvl === 2) {
      // Phase 12: Challenging Level 2 (2 targets, 3 prisms, split corridors, 2 sentries)
      state.prismStalks = [
        { id: 1, nx: 0.28, ny: 0.42, baseY: 0.88, mirrorLen: 56, angle: Math.PI * 0.22 },
        { id: 2, nx: 0.54, ny: 0.64, baseY: 0.88, mirrorLen: 56, angle: -Math.PI * 0.22 },
        { id: 3, nx: 0.74, ny: 0.34, baseY: 0.88, mirrorLen: 56, angle: Math.PI * 0.16 },
      ];
      state.selectedStalkIndex = 0;
      // Split corridor basalt dividers (upper & lower lanes)
      state.corridorWalls = [
        { x1n: 0.41, y1n: 0.48, x2n: 0.58, y2n: 0.48 },
        { x1n: 0.64, y1n: 0.48, x2n: 0.82, y2n: 0.48 },
      ];
      state.sentries = [
        { id: 1, x: 0.48 * width, y: 0.29 * height, minXn: 0.34, maxXn: 0.66, ny: 0.29, dir: 1, speed: 68, alertLevel: 0, state: "PATROL", bobPhase: 0, viewRange: 140, viewFov: 0.40 },
        { id: 2, x: 0.74 * width, y: 0.68 * height, minXn: 0.52, maxXn: 0.84, ny: 0.68, dir: -1, speed: 74, alertLevel: 0, state: "PATROL", bobPhase: 1.7, viewRange: 140, viewFov: 0.40 },
      ];
      state.vents = [
        { id: 1, nx: 0.22, width: 34, heightFactor: 0.56, cycle: 5.8, warnAt: 3.1, eruptAt: 4.3, phase: 0.0, state: "IDLE", steamOffset: 0 },
        { id: 2, nx: 0.49, width: 36, heightFactor: 0.60, cycle: 6.0, warnAt: 3.2, eruptAt: 4.5, phase: 2.1, state: "IDLE", steamOffset: 0 },
        { id: 3, nx: 0.80, width: 34, heightFactor: 0.56, cycle: 5.5, warnAt: 2.9, eruptAt: 4.0, phase: 3.9, state: "IDLE", steamOffset: 0 },
      ];
      state.targets = [
        { id: 1, nx: 0.90, ny: 0.29, radius: 21, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
        { id: 2, nx: 0.90, ny: 0.68, radius: 21, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
      ];
      state.levelTimer = 60;
    } else {
      // Level 3: Caldera Core (Dual beam paths, timed sequence, alignment penalties)
      state.prismStalks = [
        { id: 1, nx: 0.30, ny: 0.42, baseY: 0.88, mirrorLen: 54, angle: Math.PI * 0.24 },
        { id: 2, nx: 0.56, ny: 0.62, baseY: 0.88, mirrorLen: 54, angle: -Math.PI * 0.22 },
        { id: 3, nx: 0.78, ny: 0.34, baseY: 0.88, mirrorLen: 54, angle: Math.PI * 0.18 },
      ];
      state.selectedStalkIndex = 0;
      state.corridorWalls = [
        { x1n: 0.44, y1n: 0.36, x2n: 0.44, y2n: 0.60 },
        { x1n: 0.67, y1n: 0.48, x2n: 0.67, y2n: 0.74 },
      ];
      state.sentries = [
        { id: 1, x: 0.52 * width, y: 0.30 * height, minXn: 0.32, maxXn: 0.60, ny: 0.30, dir: 1, speed: 74, alertLevel: 0, state: "PATROL", bobPhase: 0, viewRange: 145, viewFov: 0.42 },
        { id: 2, x: 0.80 * width, y: 0.66 * height, minXn: 0.56, maxXn: 0.86, ny: 0.66, dir: -1, speed: 84, alertLevel: 0, state: "PATROL", bobPhase: 1.7, viewRange: 140, viewFov: 0.42 },
      ];
      state.vents = [
        { id: 1, nx: 0.24, width: 34, heightFactor: 0.56, cycle: 5.4, warnAt: 2.8, eruptAt: 4.0, phase: 0.0, state: "IDLE", steamOffset: 0 },
        { id: 2, nx: 0.50, width: 36, heightFactor: 0.64, cycle: 5.8, warnAt: 3.0, eruptAt: 4.2, phase: 2.0, state: "IDLE", steamOffset: 0 },
        { id: 3, nx: 0.84, width: 34, heightFactor: 0.58, cycle: 5.0, warnAt: 2.6, eruptAt: 3.7, phase: 3.6, state: "IDLE", steamOffset: 0 },
      ];
      state.targets = [
        { id: 1, nx: 0.92, ny: 0.28, radius: 20, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
        { id: 2, nx: 0.92, ny: 0.70, radius: 20, charge: 0, beamHit: false, locked: false, chimeTimer: 0 },
      ];
      state.levelTimer = 45;
    }
    state.penaltyFlash = 0;
  }

  function triggerLevelComplete() {
    if (state.mode === GAME_STATES.LEVEL_COMPLETE) return;
    state.completedLevels.add(state.selectedLevel.id);
    if (state.selectedLevel.id >= state.unlockedLevel && state.selectedLevel.id < LEVELS.length) {
      state.unlockedLevel = state.selectedLevel.id + 1;
    }
    saveProgress();
    updateLevelCards();

    const nextExists = state.selectedLevel.id < LEVELS.length;
    if (btnNextLevel) {
      btnNextLevel.style.display = nextExists ? "" : "none";
    }
    if (completeSubtitleEl) {
      completeSubtitleEl.textContent = nextExists
        ? `Level ${state.selectedLevel.id} (${state.selectedLevel.name}) solved! Ready for the next chamber.`
        : "All volcanic chambers aligned! Congratulations!";
    }
    playTone(523, 0.14, "triangle", 0.08);
    setTimeout(() => playTone(659, 0.14, "triangle", 0.08), 110);
    setTimeout(() => playTone(784, 0.24, "triangle", 0.09), 220);
    setScreen(GAME_STATES.LEVEL_COMPLETE);
  }

  function resetSentries() {
    const { width, height } = state.viewport;
    state.sentries.forEach((s, idx) => {
      s.x = (idx === 0 ? 0.52 : 0.80) * width;
      s.y = s.ny * height;
      s.dir = idx === 0 ? 1 : -1;
      s.alertLevel = 0;
      s.state = "PATROL";
    });
  }

  function triggerGameOver(reason) {
    if (state.mode === GAME_STATES.GAME_OVER) return;
    if (gameoverReasonEl) gameoverReasonEl.textContent = reason;
    playTone(140, 0.32, "sawtooth", 0.09);
    setScreen(GAME_STATES.GAME_OVER);
  }

  function startGame() {
    configureTargetForLevel();
    state.player.x = state.viewport.width * 0.15;
    state.player.y = state.viewport.height * 0.5;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.heatFlash = 0;
    state.playerHeat = 0;
    playTone(320, 0.14, "sawtooth", 0.06);
    setScreen(GAME_STATES.PLAYING);
  }

  function restartGame() {
    state.depth = 0;
    state.elapsed = 0;
    state.scrollX = 0;
    state.player.x = state.viewport.width * 0.15;
    state.player.y = state.viewport.height * 0.5;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.heatFlash = 0;
    state.playerHeat = 0;
    resetSentries();
    configureTargetForLevel();
    playTone(220, 0.18, "triangle", 0.08);
    setScreen(GAME_STATES.PLAYING);
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    updateSoundButtons();
    if (state.soundEnabled) {
      playTone(520, 0.09, "sine", 0.07);
    }
  }

  function selectLevel(levelId) {
    if (levelId > state.unlockedLevel) {
      playTone(180, 0.08, "sawtooth", 0.05);
      return;
    }
    const match = LEVELS.find((lvl) => lvl.id === levelId);
    if (!match) return;
    state.selectedLevel = match;
    updateLevelCards();
    playTone(400 + levelId * 60, 0.08, "triangle", 0.06);
    updateHud();
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    btnPlay?.addEventListener("click", startGame);
    btnLevels?.addEventListener("click", () => {
      playTone(420, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.LEVEL_SELECT);
    });
    btnInstructions?.addEventListener("click", () => {
      playTone(380, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.INSTRUCTIONS);
    });
    btnSound?.addEventListener("click", toggleSound);
    btnRestart?.addEventListener("click", restartGame);

    btnLevelPlay?.addEventListener("click", () => {
      state.depth = 0;
      startGame();
    });
    btnLevelBack?.addEventListener("click", () => {
      playTone(280, 0.07, "triangle", 0.05);
      setScreen(GAME_STATES.TITLE);
    });
    btnInstructionsBack?.addEventListener("click", () => {
      playTone(280, 0.07, "triangle", 0.05);
      setScreen(GAME_STATES.TITLE);
    });

    btnResume?.addEventListener("click", () => {
      playTone(460, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.PLAYING);
    });
    btnPauseRestart?.addEventListener("click", restartGame);
    btnPauseSound?.addEventListener("click", toggleSound);
    btnPauseMenu?.addEventListener("click", () => {
      playTone(240, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.TITLE);
    });
    btnRetry?.addEventListener("click", restartGame);
    btnGameoverMenu?.addEventListener("click", () => {
      playTone(240, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.TITLE);
    });
    btnNextLevel?.addEventListener("click", () => {
      const nextId = Math.min(LEVELS.length, state.selectedLevel.id + 1);
      selectLevel(nextId);
      restartGame();
    });
    btnCompleteReplay?.addEventListener("click", restartGame);
    btnCompleteMenu?.addEventListener("click", () => {
      playTone(240, 0.08, "triangle", 0.06);
      setScreen(GAME_STATES.TITLE);
    });

    levelCards.forEach((card) => {
      card.addEventListener("click", () => selectLevel(Number(card.dataset.level)));
    });

    window.addEventListener("keydown", (event) => {
      state.input.keys.add(event.code);

      // Interact with nearby prism stalk using F
      if (event.code === "KeyF" && state.mode === GAME_STATES.PLAYING) {
        if (state.player.nearbyStalkIndex >= 0) {
          state.selectedStalkIndex = state.player.nearbyStalkIndex;
          state.prismStalks[state.selectedStalkIndex].angle += Math.PI / 12;
          playTone(620, 0.07, "sine", 0.06);
        }
      }

      if (event.code === "Enter" && state.mode === GAME_STATES.TITLE) {
        event.preventDefault();
        startGame();
      } else if (event.code === "Digit1" || event.code === "Digit2" || event.code === "Digit3") {
        if (state.mode === GAME_STATES.PLAYING) {
          state.selectedStalkIndex = Number(event.code.replace("Digit", "")) - 1;
          playTone(540 + state.selectedStalkIndex * 70, 0.06, "sine", 0.05);
        }
      } else if (event.code === "Tab" && state.mode === GAME_STATES.PLAYING) {
        event.preventDefault();
        state.selectedStalkIndex = (state.selectedStalkIndex + 1) % state.prismStalks.length;
        playTone(540 + state.selectedStalkIndex * 70, 0.06, "sine", 0.05);
      } else if (event.code === "KeyP" || event.code === "Escape") {
        if (state.mode === GAME_STATES.PLAYING) {
          playTone(260, 0.08, "triangle", 0.05);
          setScreen(GAME_STATES.PAUSED);
        } else if (state.mode === GAME_STATES.PAUSED) {
          playTone(460, 0.08, "triangle", 0.05);
          setScreen(GAME_STATES.PLAYING);
        } else if (state.mode === GAME_STATES.LEVEL_SELECT || state.mode === GAME_STATES.INSTRUCTIONS) {
          setScreen(GAME_STATES.TITLE);
        }
      }
    });

    window.addEventListener("keyup", (event) => {
      state.input.keys.delete(event.code);
    });

    canvas.addEventListener("pointermove", (event) => {
      const rect = canvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      state.input.pointer.x = px;
      state.input.pointer.y = py;

      if (state.mode === GAME_STATES.PLAYING && state.draggingStalkIndex >= 0) {
        const stalk = state.prismStalks[state.draggingStalkIndex];
        const sx = stalk.nx * state.viewport.width;
        const sy = stalk.ny * state.viewport.height;
        stalk.angle = Math.atan2(py - sy, px - sx);
      }
    });

    canvas.addEventListener("pointerdown", (event) => {
      const rect = canvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      state.input.pointer.x = px;
      state.input.pointer.y = py;
      state.input.pointer.down = true;
      ensureAudioContext();

      if (state.mode === GAME_STATES.PLAYING) {
        // Select and start dragging nearest prism stalk within hit radius
        let nearestIdx = -1;
        let nearestDist = 48;
        state.prismStalks.forEach((stalk, idx) => {
          const sx = stalk.nx * state.viewport.width;
          const sy = stalk.ny * state.viewport.height;
          const d = Math.hypot(px - sx, py - sy);
          if (d < nearestDist) {
            nearestDist = d;
            nearestIdx = idx;
          }
        });
        if (nearestIdx >= 0) {
          state.selectedStalkIndex = nearestIdx;
          state.draggingStalkIndex = nearestIdx;
          playTone(580 + nearestIdx * 65, 0.06, "sine", 0.05);
        }
      }
    });

    window.addEventListener("pointerup", () => {
      state.input.pointer.down = false;
      state.draggingStalkIndex = -1;
    });
  }

  function updatePlayer(dt) {
    const p = state.player;
    const { width, height } = state.viewport;

    let moveX = 0;
    let moveY = 0;
    if (state.input.keys.has("KeyA") || state.input.keys.has("ArrowLeft")) moveX -= 1;
    if (state.input.keys.has("KeyD") || state.input.keys.has("ArrowRight")) moveX += 1;
    if (state.input.keys.has("KeyW") || state.input.keys.has("ArrowUp")) moveY -= 1;
    if (state.input.keys.has("KeyS") || state.input.keys.has("ArrowDown")) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const accel = 12;
    const targetVx = moveX * p.moveSpeed;
    const targetVy = moveY * p.moveSpeed;
    p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
    p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Animation phase & aim angle toward mouse pointer
    const speedMag = Math.hypot(p.vx, p.vy);
    p.thrusterPhase += dt * (speedMag > 20 ? 16 : 5);
    p.aimAngle = Math.atan2(state.input.pointer.y - p.y, state.input.pointer.x - p.x);
    if (Math.abs(state.input.pointer.x - p.x) > 4) {
      p.facing = state.input.pointer.x >= p.x ? 1 : -1;
    }

    // Tunnel boundary collision detection (ceiling basalt & molten lava floor)
    const ceilingY = height * 0.17 + p.radius;
    const lavaFloorY = height * 0.87 - p.radius;
    if (p.x < p.radius + 8) {
      p.x = p.radius + 8;
      p.vx = Math.max(0, p.vx);
    } else if (p.x > width - p.radius - 8) {
      p.x = width - p.radius - 8;
      p.vx = Math.min(0, p.vx);
    }
    if (p.y < ceilingY) {
      p.y = ceilingY;
      p.vy = Math.max(0, p.vy);
    } else if (p.y > lavaFloorY) {
      p.y = lavaFloorY;
      p.vy = -120; // Bounce gently upward off the heat
      p.heatFlash = 0.45;
      playTone(150, 0.1, "sawtooth", 0.05);
    }

    if (p.heatFlash > 0) {
      p.heatFlash = Math.max(0, p.heatFlash - dt);
    }

    // Player vs interior corridor wall segment collision (accurate circle-segment push-out)
    for (const w of state.corridorWalls) {
      const x1 = w.x1n * width;
      const y1 = w.y1n * height;
      const x2 = w.x2n * width;
      const y2 = w.y2n * height;
      const sx = x2 - x1;
      const sy = y2 - y1;
      const lenSq = sx * sx + sy * sy;
      if (lenSq < 1e-6) continue;
      let t = ((p.x - x1) * sx + (p.y - y1) * sy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * sx;
      const cy = y1 + t * sy;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy);
      const minSep = p.radius + 9; // half visual wall thickness
      if (dist > 0.0001 && dist < minSep) {
        const push = minSep - dist;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      }
    }

    // Interaction & collision check with prism stalks
    p.nearbyStalkIndex = -1;
    let closestDist = 66;
    state.prismStalks.forEach((stalk, idx) => {
      const sx = stalk.nx * width;
      const sy = stalk.ny * height;
      const dist = Math.hypot(p.x - sx, p.y - sy);
      if (dist < closestDist) {
        closestDist = dist;
        p.nearbyStalkIndex = idx;
      }

      // Soft circular collision push-out from prism head
      const minSep = p.radius + 14;
      if (dist > 0.001 && dist < minSep) {
        const push = minSep - dist;
        p.x += ((p.x - sx) / dist) * push;
        p.y += ((p.y - sy) / dist) * push;
      }
    });
  }

  function updateSentries(dt) {
    const { width, height } = state.viewport;
    const p = state.player;
    const speedMult = state.selectedLevel.speedMultiplier;

    for (const s of state.sentries) {
      s.bobPhase += dt * (s.state === "ALERT" ? 9 : 4.2);
      const minX = s.minXn * width;
      const maxX = s.maxXn * width;
      const baseY = s.ny * height;

      s.x += s.dir * s.speed * (s.state === "ALERT" ? 1.45 : 1) * speedMult * dt;
      // Phase 14: Complex sinusoidal vertical weaving patrol on Levels 2 & 3
      const weaveAmp = state.selectedLevel.id === 1 ? 6 : 16;
      s.y = baseY + Math.sin(s.bobPhase) * weaveAmp;
      if (s.x <= minX) {
        s.x = minX;
        s.dir = 1;
      } else if (s.x >= maxX) {
        s.x = maxX;
        s.dir = -1;
      }

      // Dynamic detection cone (widens slightly during ALERT)
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dist = Math.hypot(dx, dy);
      const facingAngle = s.dir >= 0 ? 0 : Math.PI;
      const angleToPlayer = Math.atan2(dy, dx);
      let diff = angleToPlayer - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const dynamicFov = s.state === "ALERT" ? s.viewFov * 1.18 : s.viewFov;
      const inCone = dist < s.viewRange && Math.abs(diff) < dynamicFov;
      const directCatch = dist < p.radius + 16;

      if (directCatch) {
        triggerGameOver(`Sentry #${s.id} intercepted you!`);
        return;
      }

      if (inCone) {
        s.alertLevel = Math.min(1, s.alertLevel + dt * 0.95);
        s.state = "ALERT";
        if (s.alertLevel >= 1) {
          triggerGameOver(`Sentry #${s.id} locked onto your position!`);
          return;
        }
      } else {
        s.alertLevel = Math.max(0, s.alertLevel - dt * 0.45);
        s.state = s.alertLevel > 0.15 ? "ALERT" : "PATROL";
      }
    }
  }

  function updateVents(dt) {
    const { width, height } = state.viewport;
    const p = state.player;
    const speedMult = state.selectedLevel.speedMultiplier;
    const lavaBaseY = height * 0.89;
    let inHazard = false;

    for (const v of state.vents) {
      v.phase = (v.phase + dt * speedMult) % v.cycle;
      v.steamOffset += dt * 220;

      if (v.phase < v.warnAt) {
        v.state = "IDLE";
      } else if (v.phase < v.eruptAt) {
        v.state = "WARNING";
      } else {
        v.state = "ERUPTING";
        const vx = v.nx * width;
        const halfW = v.width * 0.55;
        const topY = lavaBaseY - height * v.heightFactor;

        // Check if player enters the active dangerous heat zone
        if (
          p.x + p.radius * 0.6 > vx - halfW &&
          p.x - p.radius * 0.6 < vx + halfW &&
          p.y + p.radius * 0.6 > topY &&
          p.y - p.radius * 0.6 < lavaBaseY
        ) {
          inHazard = true;
          p.heatFlash = 0.25;
          p.vy -= 260 * dt; // Strong upward steam thrust
        }
      }
    }

    if (inHazard) {
      state.playerHeat = Math.min(1, state.playerHeat + dt * 0.85);
      if (state.playerHeat >= 1) {
        triggerGameOver("Overheated inside an erupting volcanic vent!");
      }
    } else {
      state.playerHeat = Math.max(0, state.playerHeat - dt * 0.4);
    }
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function updatePuzzleTarget(dt) {
    const { width, height } = state.viewport;
    const { points } = traceLightBeam(width, height);
    let allLocked = state.targets.length > 0;
    let anyHit = false;

    for (const t of state.targets) {
      if (t.locked) continue;
      allLocked = false;

      const tx = t.nx * width;
      const ty = t.ny * height;
      let hit = false;
      for (let i = 0; i < points.length - 1; i++) {
        const d = pointToSegmentDist(tx, ty, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
        if (d <= t.radius + 6) {
          hit = true;
          break;
        }
      }

      t.beamHit = hit;
      if (hit) {
        anyHit = true;
        t.charge = Math.min(1, t.charge + dt * 0.68);
        t.chimeTimer += dt;
        if (t.chimeTimer >= 0.24) {
          t.chimeTimer = 0;
          playTone(440 + t.charge * 380, 0.09, "sine", 0.045);
        }
        if (t.charge >= 1) {
          t.locked = true;
          t.beamHit = true;
          playTone(740, 0.16, "triangle", 0.08);
        }
      } else {
        t.charge = Math.max(0, t.charge - dt * 0.3);
        t.chimeTimer = 0;
      }
    }

    // Phase 13: Timed sequence & incorrect alignment penalty for Levels 2 & 3
    if (state.levelTimer > 0 && state.selectedLevel.id >= 2) {
      const penaltyRate = !anyHit && state.selectedLevel.id === 3 ? 1.25 : 1.0;
      state.levelTimer = Math.max(0, state.levelTimer - dt * penaltyRate);
      state.penaltyFlash = !anyHit && state.selectedLevel.id === 3 ? Math.min(1, state.penaltyFlash + dt * 2) : Math.max(0, state.penaltyFlash - dt * 3);

      if (state.levelTimer <= 0) {
        triggerGameOver("Chamber pressure critical — timer expired before alignment!");
        return;
      }
    }

    if (allLocked && state.targets.every((t) => t.locked)) {
      triggerLevelComplete();
    }
  }

  function updateMovingHazards(dt) {
    if (state.selectedLevel.id === 1) return;
    const { width, height } = state.viewport;
    const p = state.player;
    const speedMult = state.selectedLevel.speedMultiplier;

    for (const h of state.movingHazards) {
      h.x += h.vx * speedMult * dt;
      h.y += h.vy * speedMult * dt;
      if (h.x < 0.16 || h.x > 0.88) h.vx = -h.vx;
      if (h.y < 0.22 || h.y > 0.78) h.vy = -h.vy;

      const hx = h.x * width;
      const hy = h.y * height;
      const d = Math.hypot(p.x - hx, p.y - hy);
      if (d < p.radius + h.r) {
        p.heatFlash = 0.35;
        state.playerHeat = Math.min(1, state.playerHeat + dt * 1.8);
        const pushX = d > 0.01 ? (p.x - hx) / d : 1;
        const pushY = d > 0.01 ? (p.y - hy) / d : 0;
        p.vx += pushX * 140;
        p.vy += pushY * 140;
        if (state.playerHeat >= 1) {
          triggerGameOver("Struck by a molten slag orb!");
          return;
        }
      }
    }
  }

  function update(dt) {
    state.elapsed += dt;

    const speedFactor = state.selectedLevel.speedMultiplier;
    // Scroll the volcanic tunnel smoothly (faster while actively playing)
    if (state.mode === GAME_STATES.PLAYING) {
      state.scrollX += 68 * speedFactor * dt;
      state.depth += dt * GAME_CONFIG.baseDepthRate * speedFactor;

      updatePlayer(dt);
      updateSentries(dt);
      updateVents(dt);
      updateMovingHazards(dt);
      updatePuzzleTarget(dt);

      // Keyboard rotation for the selected prism stalk (Q/E or ArrowLeft/ArrowRight)
      const stalk = state.prismStalks[state.selectedStalkIndex];
      if (stalk) {
        const rotateSpeed = 1.65;
        if (state.input.keys.has("KeyQ") || state.input.keys.has("ArrowLeft")) {
          stalk.angle -= rotateSpeed * dt;
        }
        if (state.input.keys.has("KeyE") || state.input.keys.has("ArrowRight")) {
          stalk.angle += rotateSpeed * dt;
        }
      }
    } else if (state.mode !== GAME_STATES.PAUSED) {
      state.scrollX += 20 * speedFactor * dt;
    }

    // Animate rising volcanic embers across all screens
    for (const ember of state.embers) {
      ember.y -= ember.speed * speedFactor * dt;
      if (ember.y < -0.05) {
        ember.y = 1.05;
      }
    }

    // Animate smoke and steam plumes
    for (const p of state.steamParticles) {
      p.y -= p.speed * speedFactor * dt;
      p.x += p.drift * dt;
      if (p.y < -0.1) {
        p.y = 0.92;
      }
      if (p.x < -0.05) p.x = 1.05;
      if (p.x > 1.05) p.x = -0.05;
    }

    // Trigger event-driven audio & particles on vent/sentry transitions
    if (state.mode === GAME_STATES.PLAYING) {
      for (const v of state.vents) {
        const prev = state.lastVentStates[v.id];
        if (prev !== v.state) {
          state.lastVentStates[v.id] = v.state;
          if (v.state === "ERUPTING") {
            playNoiseBurst(0.28, 700, 0.045);
            spawnParticles(v.nx * state.viewport.width, state.viewport.height * 0.85, "#ffae42", 14, 120, 0.65);
            state.screenShake = Math.max(state.screenShake, 3.5);
          }
        }
      }
      for (const s of state.sentries) {
        const prev = state.lastSentryStates[s.id];
        if (prev !== s.state) {
          state.lastSentryStates[s.id] = s.state;
          if (s.state === "ALERT") {
            playTone(680, 0.12, "square", 0.045);
            spawnParticles(s.x, s.y, "#ff4e3b", 10, 80, 0.45);
          }
        }
      }
    }

    updateParticles(dt);

    state.fpsTimer += dt;
    state.frameCount += 1;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }

    if (state.mode === GAME_STATES.PLAYING) {
      updateHud();
    }
  }

  function drawBackground(width, height) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.6);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#0b0504");
    bgGrad.addColorStop(0.55, "#230e07");
    bgGrad.addColorStop(1, state.selectedLevel.horizonColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const glowRadius = Math.max(width, height) * (0.48 + pulse * 0.04);
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.9,
      10,
      width * 0.5,
      height * 0.9,
      glowRadius
    );
    glow.addColorStop(0, state.selectedLevel.glowColor);
    glow.addColorStop(0.5, "rgba(255, 59, 0, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawDistantTunnel(width, height) {
    const offset = state.scrollX * 0.35;
    const step = 90;

    ctx.save();
    ctx.fillStyle = "rgba(18, 8, 6, 0.72)";
    // Far ceiling silhouette
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = -step; x <= width + step; x += step) {
      const worldX = x + offset;
      const y = height * 0.22 + Math.sin(worldX * 0.008) * 24 + Math.cos(worldX * 0.017) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, 0);
    ctx.closePath();
    ctx.fill();

    // Far floor ridge silhouette
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = -step; x <= width + step; x += step) {
      const worldX = x + offset;
      const y = height * 0.78 + Math.cos(worldX * 0.009) * 18 + Math.sin(worldX * 0.021) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCrystalCluster(x, y, color, facingDown) {
    const dir = facingDown ? 1 : -1;
    const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 3.2 + x * 0.05);

    ctx.save();
    // Soft glow halo
    const halo = ctx.createRadialGradient(x, y + dir * 16, 2, x, y + dir * 16, 34);
    halo.addColorStop(0, `${color}${Math.round(pulse * 95).toString(16).padStart(2, "0")}`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y + dir * 16, 34, 0, Math.PI * 2);
    ctx.fill();

    // Main crystal shard
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.8 + pulse * 0.2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x, y + dir * 28);
    ctx.lineTo(x + 7, y);
    ctx.closePath();
    ctx.fill();

    // Side shard
    ctx.beginPath();
    ctx.moveTo(x + 5, y);
    ctx.lineTo(x + 15, y + dir * 18);
    ctx.lineTo(x + 13, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBasaltWalls(width, height) {
    const segCount = state.basaltSegments.length;
    const segWidth = width / 8;
    const totalWidth = segCount * segWidth;
    const offset = state.scrollX % totalWidth;

    ctx.save();
    for (let pass = -1; pass <= 1; pass++) {
      for (const seg of state.basaltSegments) {
        const x = seg.index * segWidth - offset + pass * totalWidth;
        if (x + segWidth < -40 || x > width + 40) continue;

        const w = segWidth * seg.widthFactor;
        const topH = seg.topHeight * height;
        const botH = seg.bottomHeight * height;

        // Top basalt column
        const topGrad = ctx.createLinearGradient(x, 0, x, topH);
        topGrad.addColorStop(0, "#140b0a");
        topGrad.addColorStop(0.85, "#2b1612");
        topGrad.addColorStop(1, "#5c2614");
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + w, 0);
        ctx.lineTo(x + w * 0.88, topH * 0.82);
        ctx.lineTo(x + w * 0.55, topH);
        ctx.lineTo(x + w * 0.2, topH * 0.76);
        ctx.closePath();
        ctx.fill();

        // Bottom basalt column
        const botY = height - botH;
        const botGrad = ctx.createLinearGradient(x, botY, x, height);
        botGrad.addColorStop(0, "#662812");
        botGrad.addColorStop(0.25, "#2b1511");
        botGrad.addColorStop(1, "#120908");
        ctx.fillStyle = botGrad;
        ctx.beginPath();
        ctx.moveTo(x, height);
        ctx.lineTo(x + w, height);
        ctx.lineTo(x + w * 0.9, botY + botH * 0.18);
        ctx.lineTo(x + w * 0.48, botY);
        ctx.lineTo(x + w * 0.14, botY + botH * 0.24);
        ctx.closePath();
        ctx.fill();

        if (seg.hasCrystal) {
          if (seg.crystalTop) {
            drawCrystalCluster(x + w * 0.54, topH - 4, seg.crystalColor, true);
          } else {
            drawCrystalCluster(x + w * 0.48, botY + 4, seg.crystalColor, false);
          }
        }
      }
    }
    ctx.restore();
  }

  function drawLavaRiver(width, height) {
    const lavaBaseY = height * 0.89;
    ctx.save();

    // Upward heat glow from the molten surface
    const heatGrad = ctx.createLinearGradient(0, lavaBaseY - 60, 0, height);
    heatGrad.addColorStop(0, "rgba(255, 80, 0, 0)");
    heatGrad.addColorStop(0.6, "rgba(255, 90, 15, 0.26)");
    heatGrad.addColorStop(1, "rgba(255, 160, 40, 0.55)");
    ctx.fillStyle = heatGrad;
    ctx.fillRect(0, lavaBaseY - 60, width, height - (lavaBaseY - 60));

    // Molten lava wave body
    const lavaGrad = ctx.createLinearGradient(0, lavaBaseY - 12, 0, height);
    lavaGrad.addColorStop(0, "#ffe066");
    lavaGrad.addColorStop(0.28, "#ff6a1a");
    lavaGrad.addColorStop(0.75, "#c92a00");
    lavaGrad.addColorStop(1, "#5c0f00");

    ctx.fillStyle = lavaGrad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 24; x += 24) {
      const wave =
        Math.sin(x * 0.02 + state.elapsed * 2.8) * 6 +
        Math.cos(x * 0.045 - state.elapsed * 1.9) * 3;
      ctx.lineTo(x, lavaBaseY + wave);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSmokeAndSteam(width, height) {
    ctx.save();
    for (const p of state.steamParticles) {
      const x = p.x * width + Math.sin(state.elapsed * 1.2 + p.y * 10) * 10;
      const y = p.y * height;
      const lifeFade = Math.max(0, Math.min(1, p.y));
      const r = p.radius * (1.25 - lifeFade * 0.35);

      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      if (p.isSteam) {
        grad.addColorStop(0, `rgba(255, 225, 200, ${p.alpha * lifeFade})`);
        grad.addColorStop(1, "rgba(255, 225, 200, 0)");
      } else {
        grad.addColorStop(0, `rgba(45, 24, 18, ${p.alpha * 1.6 * lifeFade})`);
        grad.addColorStop(1, "rgba(20, 10, 8, 0)");
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEmbers(width, height) {
    ctx.save();
    for (const ember of state.embers) {
      const sway = Math.sin(state.elapsed * 2 + ember.x * 20) * 6;
      const x = ember.x * width + sway;
      const y = ember.y * height;
      ctx.fillStyle = "rgba(255, 175, 75, 0.8)";
      ctx.beginPath();
      ctx.arc(x, y, ember.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPeriscopeReticle(width, height) {
    const cx = state.mode === GAME_STATES.PLAYING ? state.input.pointer.x : width * 0.5;
    const cy = state.mode === GAME_STATES.PLAYING ? state.input.pointer.y : height * 0.5;
    const radius = state.mode === GAME_STATES.PLAYING ? 44 : Math.min(width, height) * 0.38;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 179, 71, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 179, 71, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - radius - 14, cy);
    ctx.lineTo(cx - 12, cy);
    ctx.moveTo(cx + 12, cy);
    ctx.lineTo(cx + radius + 14, cy);
    ctx.moveTo(cx, cy - radius - 14);
    ctx.lineTo(cx, cy - 12);
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx, cy + radius + 14);
    ctx.stroke();
    ctx.restore();
  }

  function intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const denom = dx * vy - dy * vx;
    if (Math.abs(denom) < 1e-6) return null;

    const qx = x1 - ox;
    const qy = y1 - oy;
    const t = (qx * vy - qy * vx) / denom;
    const u = (qx * dy - qy * dx) / denom;
    if (t > 1.5 && u >= 0 && u <= 1) {
      return { t, x: ox + dx * t, y: oy + dy * t };
    }
    return null;
  }

  function traceLightBeam(width, height) {
    let ox = 0;
    let oy = height * 0.42;
    let dx = 1;
    let dy = 0;

    const points = [{ x: ox, y: oy }];
    const hits = [];
    const maxBounces = 6;
    let lastStalkId = -1;

    for (let bounce = 0; bounce < maxBounces; bounce++) {
      let bestHit = null;
      let hitStalk = null;
      let hitWall = false;

      // Check interior basalt corridor walls first (beam obstruction)
      for (const w of state.corridorWalls) {
        const hit = intersectRaySegment(ox, oy, dx, dy, w.x1n * width, w.y1n * height, w.x2n * width, w.y2n * height);
        if (hit && (!bestHit || hit.t < bestHit.t)) {
          bestHit = hit;
          hitStalk = null;
          hitWall = true;
        }
      }

      for (const stalk of state.prismStalks) {
        if (stalk.id === lastStalkId) continue;
        const cx = stalk.nx * width;
        const cy = stalk.ny * height;
        const half = stalk.mirrorLen * 0.5;
        const cos = Math.cos(stalk.angle);
        const sin = Math.sin(stalk.angle);
        const x1 = cx - cos * half;
        const y1 = cy - sin * half;
        const x2 = cx + cos * half;
        const y2 = cy + sin * half;

        const hit = intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2);
        if (hit && (!bestHit || hit.t < bestHit.t)) {
          bestHit = hit;
          hitStalk = stalk;
          hitWall = false;
        }
      }

      if (!bestHit) {
        points.push({ x: ox + dx * (width + height), y: oy + dy * (width + height) });
        break;
      }

      if (hitWall || !hitStalk) {
        points.push({ x: bestHit.x, y: bestHit.y });
        hits.push({ x: bestHit.x, y: bestHit.y });
        break;
      }

      points.push({ x: bestHit.x, y: bestHit.y });
      hits.push({ x: bestHit.x, y: bestHit.y });

      // Compute surface normal perpendicular to the prism mirror plane
      let nx = -Math.sin(hitStalk.angle);
      let ny = Math.cos(hitStalk.angle);
      // Ensure normal faces against the incoming ray
      if (dx * nx + dy * ny > 0) {
        nx = -nx;
        ny = -ny;
      }

      // Law of reflection: R = D - 2(D·N)N
      const dot = dx * nx + dy * ny;
      dx = dx - 2 * dot * nx;
      dy = dy - 2 * dot * ny;
      ox = bestHit.x;
      oy = bestHit.y;
      lastStalkId = hitStalk.id;
    }

    return { points, hits };
  }

  function drawLightBeam(width, height) {
    const { points, hits } = traceLightBeam(width, height);

    ctx.save();
    // Emitter glow on left wall
    const emitterGrad = ctx.createRadialGradient(8, height * 0.42, 2, 8, height * 0.42, 28);
    emitterGrad.addColorStop(0, "rgba(255, 245, 190, 0.95)");
    emitterGrad.addColorStop(0.5, "rgba(255, 175, 45, 0.45)");
    emitterGrad.addColorStop(1, "rgba(255, 120, 0, 0)");
    ctx.fillStyle = emitterGrad;
    ctx.beginPath();
    ctx.arc(8, height * 0.42, 28, 0, Math.PI * 2);
    ctx.fill();

    // Outer beam glow
    ctx.strokeStyle = "rgba(255, 200, 80, 0.35)";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    // Crisp inner core ray
    ctx.strokeStyle = "rgba(255, 248, 210, 0.95)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Reflection flash nodes
    for (const h of hits) {
      const flash = ctx.createRadialGradient(h.x, h.y, 1, h.x, h.y, 18);
      flash.addColorStop(0, "rgba(255, 255, 235, 1)");
      flash.addColorStop(0.45, "rgba(120, 235, 255, 0.65)");
      flash.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPrismStalks(width, height) {
    ctx.save();
    state.prismStalks.forEach((stalk, idx) => {
      const x = stalk.nx * width;
      const y = stalk.ny * height;
      const baseY = stalk.baseY * height;
      const isSelected = state.mode === GAME_STATES.PLAYING && idx === state.selectedStalkIndex;

      // Brass mechanical stalk column
      const stalkGrad = ctx.createLinearGradient(x - 6, y, x + 6, y);
      stalkGrad.addColorStop(0, "#3b2316");
      stalkGrad.addColorStop(0.5, "#8f5f3b");
      stalkGrad.addColorStop(1, "#2b180e");
      ctx.fillStyle = stalkGrad;
      ctx.fillRect(x - 5, y, 10, baseY - y);

      // Selection ring & angle label
      if (isSelected) {
        ctx.strokeStyle = "rgba(77, 230, 255, 0.78)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(x, y, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const deg = Math.round(((stalk.angle * 180) / Math.PI) % 360);
        ctx.fillStyle = "#9ef2ff";
        ctx.font = `600 11px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(`P${stalk.id} ${deg}°`, x, y - 42);
      }

      // Rotatable prism housing & reflective mirror surface
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(stalk.angle);

      const half = stalk.mirrorLen * 0.5;
      // Dark backing
      ctx.fillStyle = "#211510";
      ctx.strokeStyle = isSelected ? "#73ecff" : "#a86c3e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-half - 3, -6, stalk.mirrorLen + 6, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Reflective crystal mirror face
      const prismGrad = ctx.createLinearGradient(-half, -4, half, 4);
      prismGrad.addColorStop(0, "#4de6ff");
      prismGrad.addColorStop(0.5, "#e6fbff");
      prismGrad.addColorStop(1, "#ffbe66");
      ctx.fillStyle = prismGrad;
      ctx.fillRect(-half, -2.5, stalk.mirrorLen, 5);
      ctx.restore();

      // Center pivot pin
      ctx.fillStyle = isSelected ? "#73ecff" : "#ffb347";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawPlayer() {
    if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) return;
    const p = state.player;
    const speedMag = Math.hypot(p.vx, p.vy);
    const bob = Math.sin(p.thrusterPhase) * (speedMag > 20 ? 1.5 : 3);
    const tilt = Math.max(-0.22, Math.min(0.22, p.vx / 480));

    ctx.save();
    ctx.translate(p.x, p.y + bob);

    // Headlamp / aiming light cone following mouse aimAngle
    ctx.save();
    ctx.rotate(p.aimAngle);
    const coneGrad = ctx.createLinearGradient(10, 0, 125, 0);
    coneGrad.addColorStop(0, "rgba(255, 240, 180, 0.32)");
    coneGrad.addColorStop(1, "rgba(255, 200, 90, 0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(125, -34);
    ctx.lineTo(125, 34);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.rotate(tilt);

    // Animated thruster flame behind the suit when moving
    if (speedMag > 18) {
      const flameLen = 10 + Math.sin(p.thrusterPhase * 1.8) * 5;
      ctx.fillStyle = "rgba(255, 130, 30, 0.85)";
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.lineTo(-14 - flameLen, 8);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
    }

    // Main volcanic diving suit hull
    const hullColor = p.heatFlash > 0 ? "#ff6b4a" : "#c87d44";
    ctx.fillStyle = hullColor;
    ctx.strokeStyle = "#33190d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing glass visor facing aim direction
    const vx = Math.cos(p.aimAngle) * 7;
    const vy = Math.sin(p.aimAngle) * 6;
    ctx.fillStyle = "#8cf4ff";
    ctx.strokeStyle = "#1c3b47";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(vx, vy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Interaction prompt when close to a prism stalk
    if (p.nearbyStalkIndex >= 0 && state.mode === GAME_STATES.PLAYING) {
      const stalk = state.prismStalks[p.nearbyStalkIndex];
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#9ef2ff";
      ctx.font = `600 11px "Segoe UI", sans-serif`;
      ctx.fillText(`[F] ROTATE P${stalk.id}`, p.x, p.y - 28);
      ctx.restore();
    }
  }

  function drawPlayingHint(width, height) {
    if (state.mode !== GAME_STATES.PLAYING) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245, 230, 216, 0.78)";
    ctx.font = `400 ${Math.round(Math.min(width, height) * 0.024)}px "Segoe UI", sans-serif`;
    ctx.fillText(
      "WASD / Arrows: Move • Mouse: Aim • Q/E or Drag: Rotate Prism • F: Interact • P/Esc: Pause",
      width * 0.5,
      height * 0.94
    );
    ctx.restore();
  }

  function drawCorridorWalls(width, height) {
    ctx.save();
    for (const w of state.corridorWalls) {
      const x1 = w.x1n * width;
      const y1 = w.y1n * height;
      const x2 = w.x2n * width;
      const y2 = w.y2n * height;

      ctx.strokeStyle = "#180d0b";
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = "#5c2f1c";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 130, 50, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1 - 5, y1 + 4);
      ctx.lineTo(x2 - 5, y2 - 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function castObstructedRay(ox, oy, angle, maxDist, width, height) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestT = maxDist;
    let hitStalk = null;

    // Check corridor wall obstructions
    for (const w of state.corridorWalls) {
      const hit = intersectRaySegment(ox, oy, dx, dy, w.x1n * width, w.y1n * height, w.x2n * width, w.y2n * height);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        hitStalk = null;
      }
    }

    // Check prism stalks for reflected spotlight beams
    for (const stalk of state.prismStalks) {
      const cx = stalk.nx * width;
      const cy = stalk.ny * height;
      const half = stalk.mirrorLen * 0.5;
      const cos = Math.cos(stalk.angle);
      const sin = Math.sin(stalk.angle);
      const hit = intersectRaySegment(
        ox,
        oy,
        dx,
        dy,
        cx - cos * half,
        cy - sin * half,
        cx + cos * half,
        cy + sin * half
      );
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        hitStalk = stalk;
      }
    }

    return {
      x: ox + dx * bestT,
      y: oy + dy * bestT,
      t: bestT,
      hitStalk,
    };
  }

  function getSpotlightPolygon(spot, width, height) {
    const ox = spot.nx * width;
    const oy = spot.ny * height;
    const currentAngle = spot.baseAngle + Math.sin(state.elapsed * spot.speed + spot.phase) * spot.sweepRange;
    const rays = 14;
    const pts = [{ x: ox, y: oy }];

    for (let i = 0; i <= rays; i++) {
      const a = currentAngle - spot.fov + (i / rays) * spot.fov * 2;
      const end = castObstructedRay(ox, oy, a, spot.range, width, height);
      pts.push({ x: end.x, y: end.y });
    }

    const centerHit = castObstructedRay(ox, oy, currentAngle, spot.range, width, height);
    return { ox, oy, currentAngle, pts, centerHit };
  }

  function drawSpotlights(width, height) {
    ctx.save();
    for (const spot of state.spotlights) {
      const { ox, oy, currentAngle, pts, centerHit } = getSpotlightPolygon(spot, width, height);

      // Illuminated corridor cone
      const coneGrad = ctx.createRadialGradient(ox, oy, 8, ox, oy, spot.range);
      coneGrad.addColorStop(0, "rgba(255, 232, 165, 0.42)");
      coneGrad.addColorStop(0.55, "rgba(255, 175, 75, 0.16)");
      coneGrad.addColorStop(1, "rgba(255, 120, 30, 0)");
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();

      // Secondary reflected spotlight beam if center hits a prism stalk
      if (centerHit.hitStalk) {
        const s = centerHit.hitStalk;
        let nx = -Math.sin(s.angle);
        let ny = Math.cos(s.angle);
        const dx = Math.cos(currentAngle);
        const dy = Math.sin(currentAngle);
        if (dx * nx + dy * ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        const dot = dx * nx + dy * ny;
        const rdx = dx - 2 * dot * nx;
        const rdy = dy - 2 * dot * ny;
        const rAngle = Math.atan2(rdy, rdx);
        const rEnd = castObstructedRay(centerHit.x, centerHit.y, rAngle, 290, width, height);

        ctx.strokeStyle = "rgba(140, 240, 255, 0.42)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(centerHit.x, centerHit.y);
        ctx.lineTo(rEnd.x, rEnd.y);
        ctx.stroke();

        ctx.strokeStyle = "rgba(235, 255, 255, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Ceiling spotlight housing fixture
      ctx.fillStyle = "#2b1912";
      ctx.strokeStyle = "#9c683e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffe99e";
      ctx.beginPath();
      ctx.arc(ox + Math.cos(currentAngle) * 6, oy + Math.sin(currentAngle) * 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRestrictedVisibility(width, height) {
    if (state.mode !== GAME_STATES.PLAYING) return;

    const lc = state.lightCanvas;
    if (lc.width !== Math.round(width) || lc.height !== Math.round(height)) {
      lc.width = Math.round(width);
      lc.height = Math.round(height);
    }
    const lctx = lc.getContext("2d");
    if (!lctx) return;

    lctx.clearRect(0, 0, width, height);
    lctx.fillStyle = "rgba(10, 4, 3, 0.46)";
    lctx.fillRect(0, 0, width, height);

    lctx.globalCompositeOperation = "destination-out";

    // Cut out player visibility halo
    const p = state.player;
    const pGrad = lctx.createRadialGradient(p.x, p.y, 18, p.x, p.y, 175);
    pGrad.addColorStop(0, "rgba(0,0,0,1)");
    pGrad.addColorStop(1, "rgba(0,0,0,0)");
    lctx.fillStyle = pGrad;
    lctx.beginPath();
    lctx.arc(p.x, p.y, 175, 0, Math.PI * 2);
    lctx.fill();

    // Cut out rotating spotlight illuminated corridors
    for (const spot of state.spotlights) {
      const { pts } = getSpotlightPolygon(spot, width, height);
      lctx.fillStyle = "rgba(0,0,0,0.92)";
      lctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? lctx.moveTo(pt.x, pt.y) : lctx.lineTo(pt.x, pt.y)));
      lctx.closePath();
      lctx.fill();
    }

    // Cut out subtle lava glow strip along the bottom
    const lavaGrad = lctx.createLinearGradient(0, height * 0.72, 0, height);
    lavaGrad.addColorStop(0, "rgba(0,0,0,0)");
    lavaGrad.addColorStop(1, "rgba(0,0,0,0.85)");
    lctx.fillStyle = lavaGrad;
    lctx.fillRect(0, height * 0.72, width, height * 0.28);

    lctx.globalCompositeOperation = "source-over";
    ctx.drawImage(lc, 0, 0, width, height);
  }

  function drawSentries() {
    if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED && state.mode !== GAME_STATES.GAME_OVER) {
      return;
    }

    ctx.save();
    for (const s of state.sentries) {
      const facingAngle = s.dir >= 0 ? 0 : Math.PI;
      const isAlert = s.state === "ALERT";

      // Detection zone cone
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(facingAngle);
      const coneGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, s.viewRange);
      if (isAlert) {
        coneGrad.addColorStop(0, "rgba(255, 55, 45, 0.42)");
        coneGrad.addColorStop(1, "rgba(255, 30, 20, 0)");
      } else {
        coneGrad.addColorStop(0, "rgba(255, 195, 70, 0.24)");
        coneGrad.addColorStop(1, "rgba(255, 140, 25, 0)");
      }
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s.viewRange, -s.viewFov, s.viewFov);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Sentry drone body
      ctx.fillStyle = isAlert ? "#7a1d17" : "#3a251f";
      ctx.strokeStyle = isAlert ? "#ff4e3b" : "#9c623a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 17, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing scanner eye facing patrol direction
      const eyeX = s.x + s.dir * 8;
      ctx.fillStyle = isAlert ? "#ff4e3b" : "#ffd04d";
      ctx.beginPath();
      ctx.arc(eyeX, s.y, 5, 0, Math.PI * 2);
      ctx.fill();

      // Alert indicator & suspicion bar
      if (s.alertLevel > 0.05) {
        ctx.fillStyle = "#ff4e3b";
        ctx.font = `700 14px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("!", s.x, s.y - 24);

        const barW = 32;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(s.x - barW / 2, s.y - 20, barW, 4);
        ctx.fillStyle = s.alertLevel > 0.65 ? "#ff3b2f" : "#ffae36";
        ctx.fillRect(s.x - barW / 2, s.y - 20, barW * s.alertLevel, 4);
      }
    }
    ctx.restore();
  }

  function drawVents(width, height) {
    const lavaBaseY = height * 0.89;
    ctx.save();

    for (const v of state.vents) {
      const x = v.nx * width;
      const hw = v.width * 0.5;
      const colH = height * v.heightFactor;

      // Basalt vent nozzle anchored to lava floor
      ctx.fillStyle = "#2b1611";
      ctx.strokeStyle = v.state === "IDLE" ? "#6b3820" : "#ff6a1a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - hw - 10, lavaBaseY + 6);
      ctx.lineTo(x - hw * 0.72, lavaBaseY - 16);
      ctx.lineTo(x + hw * 0.72, lavaBaseY - 16);
      ctx.lineTo(x + hw + 10, lavaBaseY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (v.state === "WARNING") {
        const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 16);
        // Glowing fissure mouth
        ctx.fillStyle = `rgba(255, 110, 25, ${0.45 + pulse * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(x, lavaBaseY - 16, hw * 0.75, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Vertical danger outline preview
        ctx.strokeStyle = `rgba(255, 120, 40, ${0.22 + pulse * 0.25})`;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(x - hw * 0.85, lavaBaseY - colH, hw * 1.7, colH - 16);
        ctx.setLineDash([]);

        // Warning beacon icon
        ctx.fillStyle = `rgba(255, 200, 70, ${0.7 + pulse * 0.3})`;
        ctx.font = `700 13px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("▲ HEAT", x, lavaBaseY - 28);
      } else if (v.state === "ERUPTING") {
        // Pressurized heat & steam column
        const grad = ctx.createLinearGradient(x, lavaBaseY - 16, x, lavaBaseY - colH);
        grad.addColorStop(0, "rgba(255, 190, 90, 0.78)");
        grad.addColorStop(0.35, "rgba(255, 105, 35, 0.52)");
        grad.addColorStop(0.75, "rgba(235, 225, 215, 0.34)");
        grad.addColorStop(1, "rgba(235, 225, 215, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(x - hw * 0.9, lavaBaseY - colH, hw * 1.8, colH - 16);

        // Animated billowing steam puffs rising inside the jet
        for (let i = 0; i < 6; i++) {
          const frac = ((v.steamOffset + i * 52) % colH) / colH;
          const py = lavaBaseY - 16 - frac * (colH - 16);
          const pr = 10 + frac * 18;
          const sway = Math.sin(state.elapsed * 12 + i * 1.7) * 5;
          ctx.fillStyle = `rgba(255, 238, 220, ${(1 - frac) * 0.36})`;
          ctx.beginPath();
          ctx.arc(x + sway, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Small heat-exposure bar above player when heating up
    if (state.playerHeat > 0.02 && state.mode === GAME_STATES.PLAYING) {
      const p = state.player;
      const bw = 38;
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(p.x - bw / 2, p.y + 24, bw, 5);
      ctx.fillStyle = state.playerHeat > 0.65 ? "#ff3b2f" : "#ff9b2f";
      ctx.fillRect(p.x - bw / 2, p.y + 24, bw * state.playerHeat, 5);
    }

    ctx.restore();
  }

  function drawPuzzleTarget(width, height) {
    ctx.save();
    for (const t of state.targets) {
      const x = t.nx * width;
      const y = t.ny * height;
      const isLit = t.beamHit || t.locked;
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * (isLit ? 10 : 3.2));

      // Activation halo
      const haloRadius = t.radius + 18 + pulse * 8;
      const halo = ctx.createRadialGradient(x, y, 4, x, y, haloRadius);
      if (t.locked) {
        halo.addColorStop(0, "rgba(110, 255, 190, 0.85)");
        halo.addColorStop(0.5, "rgba(70, 220, 160, 0.35)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (t.beamHit) {
        halo.addColorStop(0, "rgba(130, 250, 255, 0.85)");
        halo.addColorStop(0.5, "rgba(255, 220, 90, 0.4)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        halo.addColorStop(0, "rgba(255, 190, 75, 0.35)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Brass receiver frame
      ctx.strokeStyle = t.locked ? "#7dffbe" : t.beamHit ? "#9ef2ff" : "#a66c3c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, t.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner diamond crystal
      ctx.fillStyle = t.locked ? "#a8ffd4" : t.beamHit ? "#d6fcff" : "#ff9b3d";
      ctx.beginPath();
      ctx.moveTo(x, y - 13);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 13);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.fill();

      // Progress charge arc
      if (t.charge > 0.01) {
        ctx.strokeStyle = t.locked ? "#7dffbe" : "#73ecff";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(x, y, t.radius + 6, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * t.charge);
        ctx.stroke();
      }

      ctx.fillStyle = t.locked ? "#a8ffd4" : t.beamHit ? "#d6fcff" : "rgba(245, 230, 216, 0.78)";
      ctx.font = `600 10px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(t.locked ? `T${t.id} LOCKED` : t.beamHit ? "CHARGING" : `TARGET ${t.id}`, x, y + t.radius + 17);
    }
    ctx.restore();
  }

  function drawTutorialOverlay(width) {
    if (state.mode !== GAME_STATES.PLAYING || state.selectedLevel.id !== 1) return;

    const firstTarget = state.targets[0];
    const tip = firstTarget && firstTarget.beamHit
      ? "Great! Hold the beam on the TARGET crystal until it charges to 100%!"
      : "Tutorial: 1) Move with WASD / Arrows   2) Drag P1 or press Q / E to aim the beam at TARGET";

    ctx.save();
    ctx.fillStyle = "rgba(18, 9, 6, 0.72)";
    ctx.strokeStyle = "rgba(255, 179, 71, 0.55)";
    ctx.lineWidth = 1.5;
    const boxW = Math.min(width - 40, 680);
    const boxX = (width - boxW) * 0.5;
    ctx.beginPath();
    ctx.roundRect(boxX, 34, boxW, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = firstTarget && firstTarget.beamHit ? "#9ef2ff" : "#ffe0a3";
    ctx.font = `600 12px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tip, width * 0.5, 49);
    ctx.restore();
  }

  function drawMovingHazards(width, height) {
    if (state.selectedLevel.id === 1 || state.mode !== GAME_STATES.PLAYING) return;
    ctx.save();
    for (const h of state.movingHazards) {
      const x = h.x * width;
      const y = h.y * height;
      const halo = ctx.createRadialGradient(x, y, 2, x, y, h.r * 2.2);
      halo.addColorStop(0, "rgba(255, 190, 60, 0.95)");
      halo.addColorStop(0.5, "rgba(255, 70, 15, 0.5)");
      halo.addColorStop(1, "rgba(255, 40, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, h.r * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffe066";
      ctx.beginPath();
      ctx.arc(x, y, h.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    const { width, height } = state.viewport;
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    if (state.screenShake > 0.1) {
      const sx = (Math.random() - 0.5) * state.screenShake * 2;
      const sy = (Math.random() - 0.5) * state.screenShake * 2;
      ctx.translate(sx, sy);
    }

    drawBackground(width, height);
    drawDistantTunnel(width, height);
    drawSmokeAndSteam(width, height);
    drawBasaltWalls(width, height);
    drawCorridorWalls(width, height);
    drawLavaRiver(width, height);
    drawVents(width, height);
    drawSpotlights(width, height);
    drawLightBeam(width, height);
    drawPuzzleTarget(width, height);
    drawPrismStalks(width, height);
    drawSentries();
    drawMovingHazards(width, height);
    drawPlayer();
    drawParticles();
    drawRestrictedVisibility(width, height);
    drawEmbers(width, height);
    drawPeriscopeReticle(width, height);
    drawTutorialOverlay(width);
    drawPlayingHint(width, height);

    ctx.restore();
  }

  function gameLoop(timestamp) {
    if (!state.lastTimestamp) {
      state.lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - state.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.maxDeltaTime);
    state.lastTimestamp = timestamp;

    update(dt);
    render();

    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  function init() {
    loadProgress();
    resizeCanvas();
    configureTargetForLevel();
    updateLevelCards();
    updateSoundButtons();
    setScreen(GAME_STATES.TITLE);
    bindEvents();
    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  init();
})();
