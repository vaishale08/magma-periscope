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
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!canvas || !ctx) {
    console.error("Magma Periscope: Could not initialize 2D canvas context.");
    return;
  }

  // DOM references
  const hudStateEl = document.getElementById("hud-state");
  const hudLevelEl = document.getElementById("hud-level");
  const hudDepthEl = document.getElementById("hud-depth");
  const hudFpsEl = document.getElementById("hud-fps");
  const menuSelectedLevelEl = document.getElementById("menu-selected-level");

  const mainMenuEl = document.getElementById("main-menu");
  const levelMenuEl = document.getElementById("level-menu");
  const instructionsMenuEl = document.getElementById("instructions-menu");
  const pauseMenuEl = document.getElementById("pause-menu");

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
    embers: Array.from({ length: 28 }, (_, i) => ({
      x: (i * 0.037) % 1,
      y: (i * 0.13) % 1,
      speed: 0.04 + (i % 5) * 0.015,
      size: 1.5 + (i % 3) * 1.2,
    })),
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
  }

  function updateHud() {
    if (hudStateEl) hudStateEl.textContent = state.mode;
    if (hudLevelEl) hudLevelEl.textContent = `${state.selectedLevel.id} - ${state.selectedLevel.name}`;
    if (hudDepthEl) hudDepthEl.textContent = `${Math.floor(state.depth)}m`;
    if (hudFpsEl) hudFpsEl.textContent = String(state.fps);
    if (menuSelectedLevelEl) {
      menuSelectedLevelEl.textContent = `Selected: Level ${state.selectedLevel.id} — ${state.selectedLevel.name}`;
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
    updateHud();
  }

  function startGame() {
    playTone(320, 0.14, "sawtooth", 0.06);
    setScreen(GAME_STATES.PLAYING);
  }

  function restartGame() {
    state.depth = 0;
    state.elapsed = 0;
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
    const match = LEVELS.find((lvl) => lvl.id === levelId);
    if (!match) return;
    state.selectedLevel = match;
    levelCards.forEach((card) => {
      card.classList.toggle("selected", Number(card.dataset.level) === levelId);
    });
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

    levelCards.forEach((card) => {
      card.addEventListener("click", () => selectLevel(Number(card.dataset.level)));
    });

    window.addEventListener("keydown", (event) => {
      state.input.keys.add(event.code);

      if (event.code === "Enter" && state.mode === GAME_STATES.TITLE) {
        event.preventDefault();
        startGame();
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
      state.input.pointer.x = event.clientX - rect.left;
      state.input.pointer.y = event.clientY - rect.top;
    });

    canvas.addEventListener("pointerdown", () => {
      state.input.pointer.down = true;
      ensureAudioContext();
    });

    window.addEventListener("pointerup", () => {
      state.input.pointer.down = false;
    });
  }

  function update(dt) {
    state.elapsed += dt;

    // Animate rising volcanic embers across all screens
    for (const ember of state.embers) {
      ember.y -= ember.speed * state.selectedLevel.speedMultiplier * dt;
      if (ember.y < -0.05) {
        ember.y = 1.05;
      }
    }

    if (state.mode === GAME_STATES.PLAYING) {
      state.depth += dt * GAME_CONFIG.baseDepthRate * state.selectedLevel.speedMultiplier;
    }

    state.fpsTimer += dt;
    state.frameCount += 1;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
      updateHud();
    }
  }

  function drawBackground(width, height) {
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.6);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#120806");
    bgGrad.addColorStop(0.65, "#260f08");
    bgGrad.addColorStop(1, state.selectedLevel.horizonColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const glowRadius = Math.max(width, height) * (0.45 + pulse * 0.04);
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.92,
      10,
      width * 0.5,
      height * 0.92,
      glowRadius
    );
    glow.addColorStop(0, state.selectedLevel.glowColor);
    glow.addColorStop(0.5, "rgba(255, 59, 0, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawEmbers(width, height) {
    ctx.save();
    for (const ember of state.embers) {
      const sway = Math.sin(state.elapsed * 2 + ember.x * 20) * 6;
      const x = ember.x * width + sway;
      const y = ember.y * height;
      ctx.fillStyle = "rgba(255, 160, 64, 0.65)";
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

  function drawPlayingHint(width, height) {
    if (state.mode !== GAME_STATES.PLAYING) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245, 230, 216, 0.72)";
    ctx.font = `400 ${Math.round(Math.min(width, height) * 0.03)}px "Segoe UI", sans-serif`;
    ctx.fillText(
      `Level ${state.selectedLevel.id}: ${state.selectedLevel.name} — Press P or Esc to Pause`,
      width * 0.5,
      height * 0.9
    );
    ctx.restore();
  }

  function render() {
    const { width, height } = state.viewport;
    ctx.clearRect(0, 0, width, height);

    drawBackground(width, height);
    drawEmbers(width, height);
    drawPeriscopeReticle(width, height);
    drawPlayingHint(width, height);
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
    resizeCanvas();
    updateSoundButtons();
    setScreen(GAME_STATES.TITLE);
    bindEvents();
    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  init();
})();
