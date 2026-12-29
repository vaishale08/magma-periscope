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
    state.scrollX = 0;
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

    const speedFactor = state.selectedLevel.speedMultiplier;
    // Scroll the volcanic tunnel smoothly (faster while actively playing)
    if (state.mode === GAME_STATES.PLAYING) {
      state.scrollX += 68 * speedFactor * dt;
      state.depth += dt * GAME_CONFIG.baseDepthRate * speedFactor;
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
    drawDistantTunnel(width, height);
    drawSmokeAndSteam(width, height);
    drawBasaltWalls(width, height);
    drawLavaRiver(width, height);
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
