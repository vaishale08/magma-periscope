/**
 * Magma Periscope - Phase 1: Project Setup & Initialization
 * Configures the HTML5 2D canvas, DPR scaling, input state,
 * fixed-clamped delta-time loop, and initial game state.
 */

(function () {
  "use strict";

  const GAME_CONFIG = {
    logicalWidth: 960,
    logicalHeight: 540,
    maxDeltaTime: 0.05, // Clamp dt to prevent huge jumps when tab is unfocused
    titleText: "MAGMA PERISCOPE",
    subtitleText: "Press Enter or Click to Begin",
  };

  const GAME_STATES = {
    TITLE: "TITLE",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const hudStateEl = document.getElementById("hud-state");
  const hudDepthEl = document.getElementById("hud-depth");
  const hudFpsEl = document.getElementById("hud-fps");

  if (!canvas || !ctx) {
    console.error("Magma Periscope: Could not initialize 2D canvas context.");
    return;
  }

  const state = {
    mode: GAME_STATES.TITLE,
    elapsed: 0,
    depth: 0,
    fps: 0,
    fpsTimer: 0,
    frameCount: 0,
    lastTimestamp: 0,
    rafId: null,
    viewport: {
      width: GAME_CONFIG.logicalWidth,
      height: GAME_CONFIG.logicalHeight,
      dpr: 1,
    },
    input: {
      keys: new Set(),
      pointer: { x: GAME_CONFIG.logicalWidth / 2, y: GAME_CONFIG.logicalHeight / 2, down: false },
    },
  };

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
    if (hudDepthEl) hudDepthEl.textContent = `${Math.floor(state.depth)}m`;
    if (hudFpsEl) hudFpsEl.textContent = String(state.fps);
  }

  function startOrToggleGame() {
    if (state.mode === GAME_STATES.TITLE) {
      state.mode = GAME_STATES.PLAYING;
    } else if (state.mode === GAME_STATES.PLAYING) {
      state.mode = GAME_STATES.PAUSED;
    } else if (state.mode === GAME_STATES.PAUSED) {
      state.mode = GAME_STATES.PLAYING;
    }
    updateHud();
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    window.addEventListener("keydown", (event) => {
      state.input.keys.add(event.code);

      if (event.code === "Enter" && state.mode === GAME_STATES.TITLE) {
        event.preventDefault();
        startOrToggleGame();
      } else if (event.code === "KeyP" || event.code === "Escape") {
        if (state.mode !== GAME_STATES.TITLE) {
          startOrToggleGame();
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
      if (state.mode === GAME_STATES.TITLE) {
        startOrToggleGame();
      }
    });

    window.addEventListener("pointerup", () => {
      state.input.pointer.down = false;
    });
  }

  function update(dt) {
    state.elapsed += dt;

    if (state.mode === GAME_STATES.PLAYING) {
      // Placeholder depth drift to verify the update loop is active.
      state.depth += dt * 4;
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
    bgGrad.addColorStop(1, "#4d1706");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle magma horizon glow
    const glowRadius = Math.max(width, height) * (0.45 + pulse * 0.04);
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.92,
      10,
      width * 0.5,
      height * 0.92,
      glowRadius
    );
    glow.addColorStop(0, "rgba(255, 115, 29, 0.35)");
    glow.addColorStop(0.5, "rgba(255, 59, 0, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawPeriscopeReticle(width, height) {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const radius = Math.min(width, height) * 0.38;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 179, 71, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair lines
    ctx.strokeStyle = "rgba(255, 179, 71, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - radius - 18, cy);
    ctx.lineTo(cx - 18, cy);
    ctx.moveTo(cx + 18, cy);
    ctx.lineTo(cx + radius + 18, cy);
    ctx.moveTo(cx, cy - radius - 18);
    ctx.lineTo(cx, cy - 18);
    ctx.moveTo(cx, cy + 18);
    ctx.lineTo(cx, cy + radius + 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawOverlayText(width, height) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (state.mode === GAME_STATES.TITLE) {
      ctx.fillStyle = "#ffb347";
      ctx.font = `700 ${Math.round(Math.min(width, height) * 0.085)}px "Segoe UI", sans-serif`;
      ctx.fillText(GAME_CONFIG.titleText, width * 0.5, height * 0.46);

      ctx.fillStyle = "rgba(245, 230, 216, 0.85)";
      ctx.font = `400 ${Math.round(Math.min(width, height) * 0.036)}px "Segoe UI", sans-serif`;
      ctx.fillText(GAME_CONFIG.subtitleText, width * 0.5, height * 0.56);
    } else if (state.mode === GAME_STATES.PAUSED) {
      ctx.fillStyle = "rgba(13, 7, 6, 0.55)";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#ffb347";
      ctx.font = `700 ${Math.round(Math.min(width, height) * 0.07)}px "Segoe UI", sans-serif`;
      ctx.fillText("PAUSED", width * 0.5, height * 0.48);

      ctx.fillStyle = "rgba(245, 230, 216, 0.8)";
      ctx.font = `400 ${Math.round(Math.min(width, height) * 0.032)}px "Segoe UI", sans-serif`;
      ctx.fillText("Press P or Esc to Resume", width * 0.5, height * 0.56);
    } else {
      ctx.fillStyle = "rgba(245, 230, 216, 0.65)";
      ctx.font = `400 ${Math.round(Math.min(width, height) * 0.03)}px "Segoe UI", sans-serif`;
      ctx.fillText("Phase 1 Canvas Ready — Press P or Esc to Pause", width * 0.5, height * 0.88);
    }

    ctx.restore();
  }

  function render() {
    const { width, height } = state.viewport;
    ctx.clearRect(0, 0, width, height);

    drawBackground(width, height);
    drawPeriscopeReticle(width, height);
    drawOverlayText(width, height);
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
    bindEvents();
    updateHud();
    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  init();
})();
