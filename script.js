/**
 * script.js — Core engine, physics, painting mechanic, hazards, HUD & screens
 * for PLATFORM PAINTER (G0040)
 */
(function (global) {
  'use strict';

  const CANVAS_W = 1200;
  const CANVAS_H = 675;
  const OUTLINE = '#241e38';

  // Physics constants
  const PLAYER_W = 28;
  const PLAYER_H = 38;
  const GRAVITY = 1450;
  const MAX_FALL_SPEED = 760;
  const MOVE_SPEED = 275;
  const GROUND_ACCEL = 2400;
  const AIR_ACCEL = 1650;
  const GROUND_FRICTION = 2200;
  const AIR_FRICTION = 650;
  const JUMP_VEL = -565;
  const COYOTE_TIME = 0.09;
  const JUMP_BUFFER_TIME = 0.1;

  // Painting constants
  const PLATFORM_THICKNESS = 18;
  const MIN_PAINT_LEN = 38;
  const MAX_PAINT_LEN = 220;
  const INK_COST_PER_PX = 0.18;
  const MIN_PLATFORM_COST = Math.ceil(MIN_PAINT_LEN * INK_COST_PER_PX); // 7%
  const PAINT_PALETTE = ['#38bdf8', '#fb7185', '#a855f7', '#34d399', '#fbbf24'];

  const STORAGE_KEY = 'platform_painter_save_v1';

  const AudioMgr = global.PlatformPainterAudio;
  const LEVELS = global.PLATFORM_PAINTER_LEVELS;

  // DOM Elements
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudRoundNum = document.getElementById('hud-round-num');
  const hudRoundName = document.getElementById('hud-round-name');
  const hudInkPct = document.getElementById('hud-ink-pct');
  const hudInkFill = document.getElementById('hud-ink-fill');
  const hudScore = document.getElementById('hud-score');
  const hudTimerBox = document.getElementById('hud-timer-box');
  const hudTimer = document.getElementById('hud-timer');
  const hudStars = document.getElementById('hud-stars');
  const hudDrops = document.getElementById('hud-drops');
  const btnHudSound = document.getElementById('btn-hud-sound');

  const screens = {
    menu: document.getElementById('screen-menu'),
    rounds: document.getElementById('screen-rounds'),
    howto: document.getElementById('screen-howto'),
    pause: document.getElementById('screen-pause'),
    victory: document.getElementById('screen-victory'),
    gameover: document.getElementById('screen-gameover'),
    final: document.getElementById('screen-final')
  };

  // Persistent Save State
  let save = loadSave();

  function loadSave() {
    const fallback = {
      unlockedRound: 1,
      bestScores: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      bestStars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      soundEnabled: true,
      volume: 0.7
    };
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlockedRound: Math.max(1, Math.min(5, Number(parsed.unlockedRound) || 1)),
        bestScores: Object.assign({}, fallback.bestScores, parsed.bestScores || {}),
        bestStars: Object.assign({}, fallback.bestStars, parsed.bestStars || {}),
        soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
        volume: parsed.volume !== undefined ? Number(parsed.volume) : 0.7
      };
    } catch {
      return fallback;
    }
  }

  function persistSave() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  // Game Session State
  const game = {
    state: 'menu', // menu | rounds | howto | playing | paused | dying | victory | gameover | final
    currentRoundIndex: 0,
    level: null,
    ink: 100,
    score: 0,
    timeLeft: 120,
    elapsedTime: 0,
    platformsPainted: 0,
    roundFailures: 0,
    paintedPlatforms: [],
    movingPlatforms: [],
    hazards: [],
    collectibles: [],
    particles: [],
    floatingTexts: [],
    paintRipples: [],
    confetti: [],
    tutorialStepDone: { move: false, jump: false, paint: false },
    deathTimer: 0,
    deathReason: '',
    deathDetail: '',
    sessionScores: {},
    sessionTimes: {},
    sessionStars: {},
    globalTime: 0,
    bgClouds: createClouds()
  };

  const player = {
    x: 0,
    y: 0,
    w: PLAYER_W,
    h: PLAYER_H,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    standingPlatform: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    animState: 'idle',
    animTime: 0,
    squashX: 1,
    squashY: 1,
    scarfWave: 0
  };

  const input = {
    left: false,
    right: false,
    jumpHeld: false,
    mouseX: CANVAS_W / 2,
    mouseY: CANVAS_H / 2,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurrX: 0,
    dragCurrY: 0
  };

  function createClouds() {
    return [
      { x: 110, y: 85, s: 1.0, speed: 12 },
      { x: 430, y: 120, s: 0.75, speed: 9 },
      { x: 780, y: 75, s: 1.15, speed: 14 },
      { x: 1060, y: 135, s: 0.85, speed: 10 }
    ];
  }

  // ===========================================================================
  // UI & SCREEN NAVIGATION
  // ===========================================================================
  function showScreen(name) {
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle('active', k === name);
    });
    const inGameHud = ['playing', 'paused', 'dying', 'victory', 'gameover'].includes(game.state);
    hud.classList.toggle('hidden', !inGameHud);
  }

  function syncSoundUI() {
    AudioMgr.setEnabled(save.soundEnabled);
    AudioMgr.setVolume(save.volume);
    const chk = document.getElementById('chk-sound-enabled');
    const rng = document.getElementById('rng-volume');
    if (chk) chk.checked = save.soundEnabled;
    if (rng) rng.value = Math.round(save.volume * 100);
    btnHudSound.textContent = save.soundEnabled ? '🔊' : '🔇';
  }

  function renderRoundSelect() {
    const grid = document.getElementById('rounds-grid');
    grid.innerHTML = '';

    LEVELS.forEach((lvl) => {
      const unlocked = lvl.id <= save.unlockedRound;
      const bestScore = save.bestScores[lvl.id] || 0;
      const stars = save.bestStars[lvl.id] || 0;
      const maxStars = lvl.collectibles.filter((c) => c.type === 'star').length;

      const card = document.createElement('div');
      card.className = `round-card ${unlocked ? 'unlocked' : 'locked'}`;

      const starIcons = Array.from({ length: maxStars }, (_, i) => (i < stars ? '★' : '☆')).join('');

      card.innerHTML = `
        <span class="rc-num">ROUND ${lvl.id}</span>
        <div class="rc-title">${lvl.name}</div>
        <span class="rc-diff ${lvl.diffClass}">${lvl.difficulty}</span>
        <div class="rc-stars">${starIcons}</div>
        <div class="rc-score">Best: ${bestScore.toLocaleString()}</div>
        <button class="btn btn-sm ${unlocked ? 'btn-primary' : 'btn-neutral'} rc-btn" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? '▶ PLAY' : '🔒 LOCKED'}
        </button>
      `;

      if (unlocked) {
        card.querySelector('button').addEventListener('click', () => {
          startRound(lvl.id - 1, true);
        });
      }

      grid.appendChild(card);
    });
  }

  function openMenu() {
    game.state = 'menu';
    input.isDragging = false;
    showScreen('menu');
  }

  let resetProgressArmed = false;
  let resetProgressTimer = null;

  function disarmProgressReset() {
    resetProgressArmed = false;
    if (resetProgressTimer) {
      global.clearTimeout(resetProgressTimer);
      resetProgressTimer = null;
    }
    const btn = document.getElementById('btn-reset-progress');
    if (btn) btn.textContent = '🗑 Reset Progress';
  }

  function openRoundSelect() {
    game.state = 'rounds';
    disarmProgressReset();
    renderRoundSelect();
    showScreen('rounds');
  }

  function openHowToPlay() {
    game.state = 'howto';
    showScreen('howto');
  }

  function togglePause() {
    if (game.state === 'playing') {
      game.state = 'paused';
      input.isDragging = false;
      document.getElementById('pause-round-label').textContent =
        `Round ${game.level.id}: ${game.level.name}`;
      showScreen('pause');
    } else if (game.state === 'paused') {
      game.state = 'playing';
      showScreen(null);
    }
  }

  // ===========================================================================
  // LEVEL INITIALIZATION & RESTART
  // ===========================================================================
  function startRound(roundIndex, resetFailures = false) {
    game.currentRoundIndex = Math.max(0, Math.min(LEVELS.length - 1, roundIndex));
    const template = LEVELS[game.currentRoundIndex];
    game.level = template;

    if (resetFailures) {
      game.roundFailures = 0;
    }

    game.state = 'playing';
    game.ink = template.startInk;
    game.score = 0;
    game.timeLeft = template.timeLimit;
    game.elapsedTime = 0;
    game.platformsPainted = 0;
    game.paintedPlatforms = [];
    game.particles = [];
    game.floatingTexts = [];
    game.paintRipples = [];
    game.confetti = [];
    game.tutorialStepDone = { move: false, jump: false, paint: false };

    // Deep clone moving platforms
    game.movingPlatforms = template.movingPlatforms.map((mp) => ({
      x: mp.x,
      y: mp.y,
      w: mp.w,
      h: mp.h,
      x1: mp.x1,
      y1: mp.y1,
      x2: mp.x2,
      y2: mp.y2,
      speed: mp.speed,
      t: 0,
      dir: 1,
      dx: 0,
      dy: 0
    }));

    // Deep clone hazards
    game.hazards = template.hazards.map((h) => {
      const clone = Object.assign({}, h);
      if (h.type === 'movingSpike') {
        clone.t = 0;
        clone.moveDir = 1;
      } else if (h.type === 'rotating') {
        clone.angle = 0;
      } else if (h.type === 'falling') {
        clone.initY = h.y;
        clone.vy = 0;
        clone.fallState = 'idle'; // idle | warning | falling | landed | rising
        clone.stateTimer = 0;
      } else if (h.type === 'timedZone') {
        clone.cycleTime = h.safeTime + h.warnTime + h.activeTime;
        clone.timer = h.phase || 0;
        clone.zoneState = 'safe';
        clone.warnSounded = false;
      }
      return clone;
    });

    // Deep clone collectibles
    game.collectibles = template.collectibles.map((c, idx) => ({
      id: idx,
      type: c.type,
      x: c.x,
      y: c.y,
      amount: c.amount || 25,
      collected: false,
      bobOffset: idx * 0.9
    }));

    // Reset player
    player.x = template.spawn.x;
    player.y = template.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.grounded = false;
    player.standingPlatform = null;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.animState = 'idle';
    player.animTime = 0;
    player.squashX = 1;
    player.squashY = 1;

    input.isDragging = false;
    input.left = false;
    input.right = false;
    input.jumpHeld = false;

    showScreen(null);
    updateHUD();
  }

  function restartCurrentRound() {
    if (!game.level) return;
    startRound(game.currentRoundIndex, false);
  }

  function updateHUD() {
    if (!game.level) return;
    hudRoundNum.textContent = `R${game.level.id}`;
    hudRoundName.textContent = game.level.name;

    const inkRounded = Math.max(0, Math.round(game.ink));
    hudInkPct.textContent = `${inkRounded}%`;
    hudInkFill.style.width = `${Math.min(100, inkRounded)}%`;
    hudInkFill.classList.remove('ink-high', 'ink-med', 'ink-low');
    if (inkRounded > 50) {
      hudInkFill.classList.add('ink-high');
    } else if (inkRounded >= 20) {
      hudInkFill.classList.add('ink-med');
    } else {
      hudInkFill.classList.add('ink-low');
    }

    hudScore.textContent = game.score.toLocaleString();

    const secs = Math.max(0, Math.ceil(game.timeLeft));
    hudTimer.textContent = `${secs}s`;
    hudTimerBox.classList.toggle('timer-urgent', secs <= 15);

    const totalStars = game.collectibles.filter((c) => c.type === 'star').length;
    const gotStars = game.collectibles.filter((c) => c.type === 'star' && c.collected).length;
    const totalDrops = game.collectibles.filter((c) => c.type === 'drop').length;
    const gotDrops = game.collectibles.filter((c) => c.type === 'drop' && c.collected).length;

    hudStars.textContent = `${gotStars}/${totalStars}`;
    hudDrops.textContent = `${gotDrops}/${totalDrops}`;
  }

  // ===========================================================================
  // GEOMETRY & COLLISION HELPERS
  // ===========================================================================
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function rectContainedIn(inner, outer) {
    return (
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      inner.x + inner.w <= outer.x + outer.w &&
      inner.y + inner.h <= outer.y + outer.h
    );
  }

  function overlapArea(a, b) {
    const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return ox * oy;
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const nearX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const nearY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nearX;
    const dy = cy - nearY;
    return dx * dx + dy * dy < r * r;
  }

  function getAllSolidPlatforms() {
    return [
      ...game.level.platforms,
      ...game.movingPlatforms,
      ...game.paintedPlatforms
    ];
  }

  // ===========================================================================
  // PLATFORM PAINTING SYSTEM
  // ===========================================================================
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H
    };
  }

  /**
   * Returns true if a painted platform rectangle overlaps any spike, falling block, or rotating blade.
   */
  function rectOverlapsAnyHazard(rect) {
    for (const h of game.hazards) {
      if (h.type === 'staticSpike' || h.type === 'movingSpike' || h.type === 'falling') {
        if (rectsOverlap(rect, h)) return true;
      } else if (h.type === 'rotating') {
        if (circleIntersectsRect(h.x, h.y, h.radius + 4, rect)) return true;
      }
    }
    return false;
  }

  /**
   * Validates a candidate painted platform and returns an error label, or '' if valid.
   */
  function getPaintInvalidReason(rect, length, cost) {
    if (length < MIN_PAINT_LEN) {
      return `TOO SHORT (MIN ${MIN_PAINT_LEN}px)`;
    }
    if (!game.level.paintZones.some((z) => rectContainedIn(rect, z))) {
      return 'OUTSIDE PAINT ZONE';
    }
    if (cost > game.ink) {
      return 'NOT ENOUGH INK';
    }

    const playerPad = {
      x: player.x - 4,
      y: player.y - 4,
      w: player.w + 8,
      h: player.h + 8
    };
    if (rectsOverlap(rect, playerPad)) {
      return 'OVER PLAYER';
    }
    if (rectOverlapsAnyHazard(rect)) {
      return 'OVER OBSTACLE';
    }
    if (rectsOverlap(rect, game.level.exit)) {
      return 'OVER EXIT DOOR';
    }

    const rectArea = rect.w * rect.h;
    for (const p of getAllSolidPlatforms()) {
      if (overlapArea(rect, p) > rectArea * 0.55) {
        return 'OVERLAPS PLATFORM';
      }
    }
    return '';
  }

  function computePaintPreview() {
    if (!input.isDragging || !game.level) return null;

    const sx = input.dragStartX;
    const sy = input.dragStartY;
    const cx = input.dragCurrX;
    const cy = input.dragCurrY;

    const dx = cx - sx;
    const dy = cy - sy;
    const isVertical = Math.abs(dy) > Math.abs(dx) * 1.25;

    let rect;
    if (isVertical) {
      const rawLen = Math.min(MAX_PAINT_LEN, Math.abs(dy));
      const yTop = dy >= 0 ? sy : sy - rawLen;
      rect = {
        x: Math.round(sx - PLATFORM_THICKNESS / 2),
        y: Math.round(yTop),
        w: PLATFORM_THICKNESS,
        h: Math.round(rawLen),
        orientation: 'vertical'
      };
    } else {
      const rawLen = Math.min(MAX_PAINT_LEN, Math.abs(dx));
      const xLeft = dx >= 0 ? sx : sx - rawLen;
      rect = {
        x: Math.round(xLeft),
        y: Math.round(sy - PLATFORM_THICKNESS / 2),
        w: Math.round(rawLen),
        h: PLATFORM_THICKNESS,
        orientation: 'horizontal'
      };
    }

    const length = Math.max(rect.w, rect.h);
    const cost = Math.ceil(length * INK_COST_PER_PX);
    const reason = getPaintInvalidReason(rect, length, cost);

    return { rect, length, cost, valid: reason === '', reason };
  }

  function confirmPaint() {
    const preview = computePaintPreview();
    input.isDragging = false;
    if (!preview) return;

    if (!preview.valid) {
      // Only show feedback toast & buzz if user actually dragged a visible stroke
      if (preview.length >= 12) {
        AudioMgr.playInvalid();
        addFloatingText(
          preview.rect.x + preview.rect.w / 2,
          preview.rect.y - 10,
          preview.reason,
          '#ef4444'
        );
        spawnSplashParticles(
          preview.rect.x + preview.rect.w / 2,
          preview.rect.y + preview.rect.h / 2,
          '#ef4444',
          8
        );
      }
      return;
    }

    const color =
      PAINT_PALETTE[game.platformsPainted % PAINT_PALETTE.length] || game.level.theme.paintColor;

    game.ink = Math.max(0, game.ink - preview.cost);
    game.platformsPainted += 1;
    game.tutorialStepDone.paint = true;

    game.paintedPlatforms.push({
      x: preview.rect.x,
      y: preview.rect.y,
      w: preview.rect.w,
      h: preview.rect.h,
      orientation: preview.rect.orientation,
      color,
      createdAt: game.globalTime
    });

    const cx = preview.rect.x + preview.rect.w / 2;
    const cy = preview.rect.y + preview.rect.h / 2;
    spawnSplashParticles(cx, cy, color, 18);
    game.paintRipples.push({ x: cx, y: cy, radius: 10, maxRadius: 56, color, alpha: 0.85 });
    addFloatingText(cx, preview.rect.y - 10, `-${preview.cost}% INK`, color);
    AudioMgr.playPaint();
    updateHUD();
  }

  // ===========================================================================
  // PARTICLES & FLOATING TEXT
  // ===========================================================================
  function spawnSplashParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 190;
      game.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 3 + Math.random() * 5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        gravity: 420
      });
    }
  }

  function addFloatingText(x, y, text, color = '#241e38') {
    game.floatingTexts.push({
      x: Math.max(70, Math.min(CANVAS_W - 70, x)),
      y: Math.max(30, y),
      text,
      color,
      life: 1.05,
      maxLife: 1.05
    });
  }

  // ===========================================================================
  // UPDATE LOOP (DELTA-TIME PHYSICS, HAZARDS, COLLECTIBLES)
  // ===========================================================================
  function updatePlaying(dt) {
    game.elapsedTime += dt;
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      triggerDeath('OUT OF INK!', 'Time ran out and your magical ink dried up!');
      return;
    }

    updateMovingPlatforms(dt);
    updatePlayer(dt);
    updateHazards(dt);
    updateCollectibles(dt);
    updateEffects(dt);
    updateHUD();
  }

  function updateMovingPlatforms(dt) {
    for (const mp of game.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;

      const dist = Math.hypot(mp.x2 - mp.x1, mp.y2 - mp.y1);
      if (dist > 0) {
        const step = (mp.speed / dist) * dt * mp.dir;
        mp.t += step;
        if (mp.t >= 1) {
          mp.t = 1;
          mp.dir = -1;
        } else if (mp.t <= 0) {
          mp.t = 0;
          mp.dir = 1;
        }
        // Smooth ease near endpoints
        const eased = mp.t * mp.t * (3 - 2 * mp.t);
        mp.x = mp.x1 + (mp.x2 - mp.x1) * eased;
        mp.y = mp.y1 + (mp.y2 - mp.y1) * eased;
      }

      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    }
  }

  function updatePlayer(dt) {
    // Carry player if standing on a moving platform
    if (player.grounded && player.standingPlatform && player.standingPlatform.dx !== undefined) {
      player.x += player.standingPlatform.dx;
      player.y += player.standingPlatform.dy;
    }

    // Horizontal movement
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) {
      game.tutorialStepDone.move = true;
      player.facing = moveDir;
      const accel = player.grounded ? GROUND_ACCEL : AIR_ACCEL;
      player.vx += moveDir * accel * dt;
      if (Math.abs(player.vx) > MOVE_SPEED) {
        player.vx = moveDir * MOVE_SPEED;
      }
    } else {
      const friction = player.grounded ? GROUND_FRICTION : AIR_FRICTION;
      if (Math.abs(player.vx) <= friction * dt) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * friction * dt;
      }
    }

    // Coyote time & jump buffer
    if (player.grounded) {
      player.coyoteTimer = COYOTE_TIME;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = JUMP_VEL;
      player.grounded = false;
      player.standingPlatform = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.squashX = 0.78;
      player.squashY = 1.24;
      game.tutorialStepDone.jump = true;
      spawnSplashParticles(player.x + player.w / 2, player.y + player.h, '#ffffff', 6);
      AudioMgr.playJump();
    }

    // Gravity
    player.vy = Math.min(MAX_FALL_SPEED, player.vy + GRAVITY * dt);

    // Sub-stepped AABB resolution to prevent tunneling
    const maxStep = Math.max(Math.abs(player.vx * dt), Math.abs(player.vy * dt));
    const steps = Math.max(1, Math.ceil(maxStep / 8));
    const subDt = dt / steps;
    const solids = getAllSolidPlatforms();
    const wasGrounded = player.grounded;

    player.grounded = false;
    player.standingPlatform = null;

    for (let s = 0; s < steps; s++) {
      // X axis
      player.x += player.vx * subDt;
      if (player.x < 0) {
        player.x = 0;
        player.vx = 0;
      } else if (player.x + player.w > CANVAS_W) {
        player.x = CANVAS_W - player.w;
        player.vx = 0;
      }

      for (const p of solids) {
        if (rectsOverlap(player, p)) {
          if (player.vx > 0) {
            player.x = p.x - player.w;
          } else if (player.vx < 0) {
            player.x = p.x + p.w;
          }
          player.vx = 0;
        }
      }

      // Y axis
      player.y += player.vy * subDt;
      if (player.y < 0) {
        player.y = 0;
        if (player.vy < 0) player.vy = 0;
      }

      for (const p of solids) {
        if (rectsOverlap(player, p)) {
          if (player.vy >= 0) {
            player.y = p.y - player.h;
            player.vy = 0;
            player.grounded = true;
            player.standingPlatform = p;
          } else if (player.vy < 0) {
            player.y = p.y + p.h;
            player.vy = 0;
          }
        }
      }
    }

    // Landing feedback
    if (!wasGrounded && player.grounded) {
      player.squashX = 1.24;
      player.squashY = 0.78;
      spawnSplashParticles(player.x + player.w / 2, player.y + player.h, '#e2e8f0', 5);
      AudioMgr.playLand();
    }

    // Smooth squash/stretch recovery
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

    // Animation state
    player.animTime += dt;
    player.scarfWave += dt * (Math.abs(player.vx) > 20 ? 14 : 4);
    if (!player.grounded) {
      player.animState = player.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(player.vx) > 20) {
      player.animState = 'run';
    } else {
      player.animState = 'idle';
    }

    // Check fall out of bounds
    if (player.y > CANVAS_H + 40) {
      if (game.ink < MIN_PLATFORM_COST) {
        triggerDeath('OUT OF INK!', 'You ran out of ink before reaching the exit!');
      } else {
        triggerDeath('YOU FELL!', 'Paint a platform across the gap before jumping!');
      }
      return;
    }

    // Check Exit Door collision
    if (rectsOverlap(player, game.level.exit)) {
      triggerRoundVictory();
    }
  }

  function updateHazards(dt) {
    const pxCenter = player.x + player.w / 2;

    for (const h of game.hazards) {
      if (h.type === 'staticSpike') {
        const hit = { x: h.x + 4, y: h.y + 4, w: h.w - 8, h: h.h - 5 };
        if (rectsOverlap(player, hit)) {
          triggerDeath('HAZARD HIT!', 'Watch out for sharp static spikes!');
          return;
        }
      } else if (h.type === 'movingSpike') {
        const dist = Math.hypot(h.x2 - h.x1, h.y2 - h.y1);
        if (dist > 0) {
          h.t += (h.speed / dist) * dt * h.moveDir;
          if (h.t >= 1) {
            h.t = 1;
            h.moveDir = -1;
          } else if (h.t <= 0) {
            h.t = 0;
            h.moveDir = 1;
          }
          h.x = h.x1 + (h.x2 - h.x1) * h.t;
          h.y = h.y1 + (h.y2 - h.y1) * h.t;
        }
        const hit = { x: h.x + 4, y: h.y + 4, w: h.w - 8, h: h.h - 5 };
        if (rectsOverlap(player, hit)) {
          triggerDeath('HAZARD HIT!', 'A moving spike trap caught you!');
          return;
        }
      } else if (h.type === 'rotating') {
        h.angle += h.speed * dt;
        if (circleIntersectsRect(h.x, h.y, h.radius - 3, player)) {
          triggerDeath('HAZARD HIT!', 'Sliced by a spinning paint-blade!');
          return;
        }
      } else if (h.type === 'falling') {
        if (h.fallState === 'idle') {
          if (pxCenter >= h.triggerXMin && pxCenter <= h.triggerXMax && player.y > h.y) {
            h.fallState = 'warning';
            h.stateTimer = 0.48;
            AudioMgr.playWarning();
          }
        } else if (h.fallState === 'warning') {
          h.stateTimer -= dt;
          if (h.stateTimer <= 0) {
            h.fallState = 'falling';
            h.vy = 0;
          }
        } else if (h.fallState === 'falling') {
          h.vy += 1350 * dt;
          h.y += h.vy * dt;
          if (h.y + h.h >= h.floorY) {
            h.y = h.floorY - h.h;
            h.vy = 0;
            h.fallState = 'landed';
            h.stateTimer = 0.85;
            spawnSplashParticles(h.x + h.w / 2, h.floorY, '#f43f5e', 10);
          }
        } else if (h.fallState === 'landed') {
          h.stateTimer -= dt;
          if (h.stateTimer <= 0) {
            h.fallState = 'rising';
          }
        } else if (h.fallState === 'rising') {
          h.y -= 140 * dt;
          if (h.y <= h.initY) {
            h.y = h.initY;
            h.fallState = 'idle';
          }
        }

        const hit = { x: h.x + 3, y: h.y + 3, w: h.w - 6, h: h.h - 4 };
        if (rectsOverlap(player, hit)) {
          triggerDeath('HAZARD HIT!', 'Crushed by a falling spike block!');
          return;
        }
      } else if (h.type === 'timedZone') {
        h.timer = (h.timer + dt) % h.cycleTime;
        if (h.timer < h.safeTime) {
          h.zoneState = 'safe';
          h.warnSounded = false;
        } else if (h.timer < h.safeTime + h.warnTime) {
          h.zoneState = 'warning';
          if (!h.warnSounded) {
            h.warnSounded = true;
            AudioMgr.playWarning();
          }
        } else {
          h.zoneState = 'active';
        }

        if (h.zoneState === 'active' && rectsOverlap(player, h)) {
          triggerDeath('HAZARD HIT!', 'Caught inside an active danger zone!');
          return;
        }
      }
    }
  }

  function updateCollectibles(dt) {
    for (const c of game.collectibles) {
      if (c.collected) continue;
      const radius = c.type === 'drop' ? 14 : 17;
      if (circleIntersectsRect(c.x, c.y, radius, player)) {
        c.collected = true;
        if (c.type === 'ink') {
          const before = game.ink;
          game.ink = Math.min(100, game.ink + c.amount);
          const gained = Math.round(game.ink - before);
          spawnSplashParticles(c.x, c.y, '#06b6d4', 14);
          addFloatingText(c.x, c.y - 12, `+${gained || c.amount}% INK`, '#0284c7');
          AudioMgr.playInkRefill();
        } else if (c.type === 'drop') {
          game.score += 150;
          spawnSplashParticles(c.x, c.y, '#facc15', 12);
          addFloatingText(c.x, c.y - 12, '+150', '#d97706');
          AudioMgr.playDrop();
        } else if (c.type === 'star') {
          game.score += 300;
          spawnSplashParticles(c.x, c.y, '#fbbf24', 18);
          addFloatingText(c.x, c.y - 14, '★ +300', '#b45309');
          AudioMgr.playStar();
        }
      }
    }
  }

  function updateEffects(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }

    for (let i = game.floatingTexts.length - 1; i >= 0; i--) {
      const ft = game.floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) game.floatingTexts.splice(i, 1);
    }

    for (let i = game.paintRipples.length - 1; i >= 0; i--) {
      const r = game.paintRipples[i];
      r.radius += 140 * dt;
      r.alpha -= 1.8 * dt;
      if (r.alpha <= 0) game.paintRipples.splice(i, 1);
    }

    for (let i = game.confetti.length - 1; i >= 0; i--) {
      const cf = game.confetti[i];
      cf.y += cf.vy * dt;
      cf.x += Math.sin(game.globalTime * 4 + cf.phase) * 45 * dt;
      cf.rot += cf.rotSpeed * dt;
      if (cf.y > CANVAS_H + 30) {
        cf.y = -20;
        cf.x = Math.random() * CANVAS_W;
      }
    }
  }

  // ===========================================================================
  // DEATH & VICTORY TRANSITIONS
  // ===========================================================================
  function triggerDeath(reason, detail) {
    if (game.state !== 'playing') return;
    game.state = 'dying';
    game.deathTimer = 0.55;
    game.deathReason = reason;
    game.deathDetail = detail;
    game.roundFailures += 1;
    input.isDragging = false;
    spawnSplashParticles(player.x + player.w / 2, player.y + player.h / 2, '#f43f5e', 26);
    spawnSplashParticles(player.x + player.w / 2, player.y + player.h / 2, '#a855f7', 16);
    AudioMgr.playDeath();
  }

  function finishDeath() {
    game.state = 'gameover';
    document.getElementById('gameover-reason').textContent = game.deathReason;
    document.getElementById('gameover-detail').textContent = game.deathDetail;
    showScreen('gameover');
  }

  function spawnConfetti(count = 70) {
    const colors = ['#38bdf8', '#fb7185', '#fbbf24', '#34d399', '#a855f7'];
    game.confetti = Array.from({ length: count }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H - CANVAS_H,
      w: 8 + Math.random() * 8,
      h: 6 + Math.random() * 6,
      vy: 90 + Math.random() * 140,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
  }

  function triggerRoundVictory() {
    if (game.state !== 'playing') return;
    input.isDragging = false;

    const lvl = game.level;
    const baseBonuses = [0, 1000, 1200, 1500, 1800, 2500];
    const baseBonus = baseBonuses[lvl.id] || 1000;
    const gotStars = game.collectibles.filter((c) => c.type === 'star' && c.collected).length;
    const totalStars = game.collectibles.filter((c) => c.type === 'star').length;
    const gotDrops = game.collectibles.filter((c) => c.type === 'drop' && c.collected).length;
    const totalDrops = game.collectibles.filter((c) => c.type === 'drop').length;

    const inkRemaining = Math.max(0, Math.round(game.ink));
    const inkBonus = inkRemaining * 10;
    const timeBonus = Math.ceil(game.timeLeft) * 8;
    const cleanBonus = game.roundFailures === 0 ? 250 : 0;
    const extraPlatforms = Math.max(0, game.platformsPainted - lvl.parPlatforms);
    const paintPenalty = extraPlatforms * 75;
    const failPenalty = Math.min(300, game.roundFailures * 50);

    const finalScore = Math.max(
      100,
      baseBonus + game.score + inkBonus + timeBonus + cleanBonus - paintPenalty - failPenalty
    );
    game.score = finalScore;

    // Save progress & unlock next round
    if (lvl.id < 5) {
      save.unlockedRound = Math.max(save.unlockedRound, lvl.id + 1);
    }
    save.bestScores[lvl.id] = Math.max(save.bestScores[lvl.id] || 0, finalScore);
    save.bestStars[lvl.id] = Math.max(save.bestStars[lvl.id] || 0, gotStars);
    persistSave();

    // Session tracking
    game.sessionScores[lvl.id] = finalScore;
    game.sessionTimes[lvl.id] = game.elapsedTime;
    game.sessionStars[lvl.id] = gotStars;

    // Reset failures for next round
    game.roundFailures = 0;

    spawnConfetti(75);

    if (lvl.id === 5) {
      AudioMgr.playMasterpiece();
      game.state = 'final';

      let totalScore = 0;
      let totalTime = 0;
      let totalEarnedStars = 0;
      for (let i = 1; i <= 5; i++) {
        totalScore += game.sessionScores[i] || save.bestScores[i] || 0;
        totalTime += game.sessionTimes[i] || 0;
        totalEarnedStars += game.sessionStars[i] !== undefined
          ? game.sessionStars[i]
          : (save.bestStars[i] || 0);
      }
      const maxAllStars = LEVELS.reduce(
        (acc, l) => acc + l.collectibles.filter((c) => c.type === 'star').length,
        0
      );

      document.getElementById('final-total-score').textContent = totalScore.toLocaleString();
      document.getElementById('final-total-time').textContent = `${totalTime.toFixed(1)}s`;
      document.getElementById('final-rounds').textContent = '5 / 5';
      document.getElementById('final-stars').textContent = `★ ${totalEarnedStars} / ${maxAllStars}`;
      showScreen('final');
    } else {
      AudioMgr.playVictory();
      game.state = 'victory';
      document.getElementById('victory-round-name').textContent = `Round ${lvl.id} — ${lvl.name}`;
      document.getElementById('vic-score').textContent = finalScore.toLocaleString();
      document.getElementById('vic-ink').textContent = `${inkRemaining}%`;
      document.getElementById('vic-time').textContent = `${game.elapsedTime.toFixed(1)}s`;
      document.getElementById('vic-collectibles').textContent =
        `★ ${gotStars}/${totalStars} • 💧 ${gotDrops}/${totalDrops}`;

      const breakdown = document.getElementById('vic-breakdown');
      const items = [
        `Clear: +${baseBonus}`,
        `Collectibles: +${gotStars * 300 + gotDrops * 150}`,
        `Ink Bonus: +${inkBonus}`,
        `Speed Bonus: +${timeBonus}`
      ];
      if (cleanBonus > 0) items.push(`No-Death: +${cleanBonus}`);
      if (paintPenalty > 0) items.push(`Extra Paint: -${paintPenalty}`);
      if (failPenalty > 0) items.push(`Retries: -${failPenalty}`);
      breakdown.innerHTML = items.map((t) => `<span>${t}</span>`).join('');

      showScreen('victory');
    }
    updateHUD();
  }

  // ===========================================================================
  // RENDERING (HAND-PAINTED PASTEL CARTOON WORLD)
  // ===========================================================================
  function drawBackground(theme) {
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Optional starlight sparkles for Round 5
    if (theme.starlit) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let i = 0; i < 28; i++) {
        const sx = (i * 197 + 43) % CANVAS_W;
        const sy = (i * 89 + 29) % (CANVAS_H * 0.55);
        const pulse = 1.5 + Math.sin(game.globalTime * 2.5 + i) * 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.6, pulse), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Drifting cartoon clouds
    for (const c of game.bgClouds) {
      drawCloud(c.x, c.y, c.s);
    }

    // Hand-painted rolling hills
    ctx.fillStyle = theme.hillBack;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H);
    for (let x = 0; x <= CANVAS_W; x += 40) {
      const y = 520 + Math.sin(x * 0.0055 + 0.5) * 48;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.hillFront;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H);
    for (let x = 0; x <= CANVAS_W; x += 40) {
      const y = 585 + Math.cos(x * 0.0075) * 36;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.closePath();
    ctx.fill();
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.strokeStyle = 'rgba(36, 30, 56, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(28, -8, 32, 0, Math.PI * 2);
    ctx.arc(60, 0, 24, 0, Math.PI * 2);
    ctx.arc(28, 8, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPaintZones() {
    for (const z of game.level.paintZones) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.roundRect(z.x, z.y, z.w, z.h, 12);
      ctx.fill();

      // Animated dashed border
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -game.globalTime * 28;
      ctx.strokeStyle = 'rgba(36, 30, 56, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Label tag
      ctx.fillStyle = 'rgba(36, 30, 56, 0.55)';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🖌 ${z.label || 'PAINT ZONE'}`, z.x + 10, z.y + 18);
      ctx.restore();
    }
  }

  function drawSolidPlatforms(theme) {
    for (const p of game.level.platforms) {
      ctx.save();
      ctx.fillStyle = theme.platformFill;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 9);
      ctx.fill();

      // Colorful top grassy/paint cap
      ctx.fillStyle = theme.platformTop;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, Math.min(11, p.h * 0.4), [9, 9, 3, 3]);
      ctx.fill();

      ctx.strokeStyle = OUTLINE;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 9);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMovingPlatforms() {
    for (const mp of game.movingPlatforms) {
      // Track guide line
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(36, 30, 56, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mp.x1 + mp.w / 2, mp.y1 + mp.h / 2);
      ctx.lineTo(mp.x2 + mp.w / 2, mp.y2 + mp.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Platform body
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(mp.x, mp.y, mp.w, mp.h, 8);
      ctx.fill();
      ctx.stroke();

      // Chevron indicator
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(mp.x + 14, mp.y + mp.h / 2, 4, 0, Math.PI * 2);
      ctx.arc(mp.x + mp.w - 14, mp.y + mp.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPaintedPlatforms() {
    for (const p of game.paintedPlatforms) {
      const age = Math.min(1, (game.globalTime - p.createdAt) * 8);
      const scale = 0.7 + 0.3 * age;

      ctx.save();
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);

      // Brush stroke main fill
      ctx.fillStyle = p.color;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 9);
      ctx.fill();
      ctx.stroke();

      // Gloss highlight stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      if (p.w >= p.h) {
        ctx.roundRect(p.x + 6, p.y + 3, Math.max(6, p.w - 12), 4, 3);
      } else {
        ctx.roundRect(p.x + 3, p.y + 6, 4, Math.max(6, p.h - 12), 3);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPaintPreview() {
    const preview = computePaintPreview();
    if (!preview) return;
    const { rect, cost, valid, reason } = preview;

    ctx.save();
    ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.38)';
    ctx.strokeStyle = valid ? '#0284c7' : '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    // Cost / Invalid badge near cursor
    const badgeX = Math.min(CANVAS_W - 110, Math.max(70, input.dragCurrX));
    const badgeY = Math.max(28, input.dragCurrY - 24);
    const label = valid ? `-${cost}% INK` : `✕ ${reason}`;

    ctx.font = 'bold 12px Segoe UI, sans-serif';
    const textW = ctx.measureText(label).width + 16;
    ctx.fillStyle = valid ? '#0f172a' : '#991b1b';
    ctx.beginPath();
    ctx.roundRect(badgeX - textW / 2, badgeY - 12, textW, 22, 8);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, badgeX, badgeY - 1);
    ctx.restore();
  }

  function drawSpikeStrip(x, y, w, h, dir = 'up', color = '#f43f5e') {
    const count = Math.max(2, Math.floor(w / 14));
    const sw = w / count;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;

    for (let i = 0; i < count; i++) {
      const sx = x + i * sw;
      ctx.beginPath();
      if (dir === 'down') {
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + sw, y);
        ctx.lineTo(sx + sw / 2, y + h);
      } else {
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + sw / 2, y);
        ctx.lineTo(sx + sw, y + h);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHazards() {
    for (const h of game.hazards) {
      if (h.type === 'staticSpike') {
        drawSpikeStrip(h.x, h.y, h.w, h.h, h.dir, '#f43f5e');
      } else if (h.type === 'movingSpike') {
        // Track line
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(h.x1 + h.w / 2, h.y1 + h.h);
        ctx.lineTo(h.x2 + h.w / 2, h.y2 + h.h);
        ctx.stroke();
        ctx.restore();
        drawSpikeStrip(h.x, h.y, h.w, h.h, h.dir, '#e11d48');
      } else if (h.type === 'rotating') {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);

        const teeth = 8;
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const r = i % 2 === 0 ? h.radius : h.radius * 0.58;
          const a = (i / (teeth * 2)) * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (h.type === 'falling') {
        ctx.save();
        const shakeX = h.fallState === 'warning' ? Math.sin(game.globalTime * 60) * 3 : 0;
        const bx = h.x + shakeX;

        // Vertical drop guide
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(h.x + h.w / 2, h.initY + h.h);
        ctx.lineTo(h.x + h.w / 2, h.floorY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Spiked block body
        ctx.fillStyle = h.fallState === 'warning' ? '#fb7185' : '#9333ea';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx, h.y, h.w, h.h - 10, 7);
        ctx.fill();
        ctx.stroke();

        // Bottom spikes
        drawSpikeStrip(bx + 2, h.y + h.h - 12, h.w - 4, 12, 'down', '#f43f5e');

        // Warning badge
        if (h.fallState === 'warning') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx + h.w / 2, h.y - 14, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = OUTLINE;
          ctx.font = 'bold 14px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', bx + h.w / 2, h.y - 13);
        }
        ctx.restore();
      } else if (h.type === 'timedZone') {
        ctx.save();
        if (h.zoneState === 'safe') {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.08)';
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
          ctx.setLineDash([5, 5]);
        } else if (h.zoneState === 'warning') {
          const flash = 0.2 + 0.15 * Math.sin(game.globalTime * 22);
          ctx.fillStyle = `rgba(250, 204, 21, ${flash})`;
          ctx.strokeStyle = '#eab308';
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.48)';
          ctx.strokeStyle = '#e11d48';
          ctx.setLineDash([]);
        }

        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        if (h.zoneState === 'active') {
          // Energy slashes
          ctx.strokeStyle = '#fecdd3';
          ctx.lineWidth = 2.5;
          for (let y = h.y + 18; y < h.y + h.h - 10; y += 26) {
            const offset = Math.sin(game.globalTime * 18 + y) * 6;
            ctx.beginPath();
            ctx.moveTo(h.x + 8, y + offset);
            ctx.lineTo(h.x + h.w - 8, y - offset);
            ctx.stroke();
          }
        } else if (h.zoneState === 'warning') {
          ctx.fillStyle = '#713f12';
          ctx.font = 'bold 13px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ DANGER SOON', h.x + h.w / 2, h.y + h.h / 2);
        }
        ctx.restore();
      }
    }
  }

  function drawCollectibles() {
    for (const c of game.collectibles) {
      if (c.collected) continue;
      const bob = Math.sin(game.globalTime * 3.4 + c.bobOffset) * 5;
      const cx = c.x;
      const cy = c.y + bob;

      ctx.save();
      if (c.type === 'ink') {
        // Glow halo
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, 19, 0, Math.PI * 2);
        ctx.fill();

        // Bottle glass
        ctx.fillStyle = '#06b6d4';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - 10, cy - 6, 20, 20, 6);
        ctx.fill();
        ctx.stroke();

        // Neck & cork
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(cx - 5, cy - 12, 10, 6);
        ctx.strokeRect(cx - 5, cy - 12, 10, 6);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(cx - 4, cy - 16, 8, 4);
        ctx.strokeRect(cx - 4, cy - 16, 8, 4);

        // Shine
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(cx - 6, cy - 2, 4, 10);
      } else if (c.type === 'drop') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 13);
        ctx.bezierCurveTo(cx + 12, cy, cx + 10, cy + 12, cx, cy + 12);
        ctx.bezierCurveTo(cx - 10, cy + 12, cx - 12, cy, cx, cy - 13);
        ctx.fill();
        ctx.stroke();
      } else if (c.type === 'star') {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(game.globalTime * 2 + c.bobOffset) * 0.18);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 15 : 6.8;
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawExitDoor() {
    const e = game.level.exit;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;

    ctx.save();
    // Radiant aura
    const pulse = 1 + Math.sin(game.globalTime * 4) * 0.08;
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 52 * pulse);
    glow.addColorStop(0, e.golden ? 'rgba(250, 204, 21, 0.7)' : 'rgba(52, 211, 153, 0.65)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 52 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Door frame
    ctx.fillStyle = e.golden ? '#f59e0b' : '#10b981';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(e.x, e.y, e.w, e.h, [24, 24, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Swirling portal interior
    ctx.fillStyle = e.golden ? '#fef08a' : '#a7f3d0';
    ctx.beginPath();
    ctx.roundRect(e.x + 7, e.y + 8, e.w - 14, e.h - 12, [18, 18, 2, 2]);
    ctx.fill();

    // Label
    ctx.fillStyle = OUTLINE;
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, e.y - 8);
    ctx.restore();
  }

  function drawPlayer() {
    if (game.state === 'dying') {
      const progress = 1 - game.deathTimer / 0.55;
      ctx.save();
      ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
      ctx.rotate(progress * Math.PI * 3);
      ctx.scale(1 - progress * 0.7, 1 - progress * 0.7);
      ctx.globalAlpha = Math.max(0, 1 - progress);
      drawPlayerSprite(0, 0);
      ctx.restore();
      return;
    }

    const cx = player.x + player.w / 2;
    const bottomY = player.y + player.h;

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(player.squashX, player.squashY);
    drawPlayerSprite(0, -player.h / 2);
    ctx.restore();
  }

  function drawPlayerSprite(ox, oy) {
    const bob =
      player.animState === 'idle'
        ? Math.sin(player.animTime * 4) * 1.5
        : player.animState === 'run'
        ? Math.abs(Math.sin(player.animTime * 14)) * -3
        : 0;

    ctx.save();
    ctx.translate(ox, oy + bob);

    // Flowing painter scarf
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-player.facing * 4, 0);
    ctx.quadraticCurveTo(
      -player.facing * 16,
      2 + Math.sin(player.scarfWave) * 4,
      -player.facing * 22,
      7 + Math.cos(player.scarfWave) * 4
    );
    ctx.stroke();

    // Legs (animated stride)
    const stride = player.animState === 'run' ? Math.sin(player.animTime * 16) * 6 : 0;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-5, 11);
    ctx.lineTo(-5 - stride, 18);
    ctx.moveTo(5, 11);
    ctx.lineTo(5 + stride, 18);
    ctx.stroke();

    // Body (overalls)
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-11, -3, 22, 16, 6);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -9, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Painter beret cap
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.ellipse(-player.facing * 2, -18, 12, 5.5, -player.facing * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Expressive eyes
    const eyeX = player.facing * 4;
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(eyeX - 2.5, -9, 2, 0, Math.PI * 2);
    ctx.arc(eyeX + 3.5, -9, 2, 0, Math.PI * 2);
    ctx.fill();

    // Magical paintbrush held in hand
    ctx.save();
    ctx.translate(player.facing * 10, 3);
    ctx.rotate(player.facing * (player.animState === 'run' ? 0.35 : 0.15));
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.fillRect(-2, -10, 4, 16);
    ctx.strokeRect(-2, -10, 4, 16);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, -12, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawTutorialHints() {
    if (!game.level.tutorialHints || game.level.tutorialHints.length === 0) return;

    for (let i = 0; i < game.level.tutorialHints.length; i++) {
      const hint = game.level.tutorialHints[i];
      const done =
        (i === 0 && game.tutorialStepDone.move) ||
        (i === 1 && game.tutorialStepDone.jump) ||
        (i === 2 && game.tutorialStepDone.paint);

      ctx.save();
      ctx.globalAlpha = done ? 0.45 : 0.94;
      const bw = 176;
      const bh = 48;
      const bx = Math.max(12, Math.min(CANVAS_W - bw - 12, hint.x - bw / 2));
      const by = hint.y - bh / 2;

      ctx.fillStyle = done ? '#dcfce7' : '#fffbeb';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = OUTLINE;
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(done ? `✓ ${hint.title}` : hint.title, bx + bw / 2, by + 18);
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.fillText(hint.text, bx + bw / 2, by + 35);
      ctx.restore();
    }
  }

  function drawEffects() {
    // Paint ripples
    for (const r of game.paintRipples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score / ink popups
    for (const ft of game.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '900 15px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Confetti on victory / final screen
    for (const cf of game.confetti) {
      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.fillStyle = cf.color;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
      ctx.strokeRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
      ctx.restore();
    }
  }

  function drawBrushCursor() {
    if (game.state !== 'playing') return;
    const x = input.mouseX;
    const y = input.mouseY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.55);

    // Brush handle
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(4, -3, 18, 6, 3);
    ctx.fill();
    ctx.stroke();

    // Paint tip
    ctx.fillStyle = game.ink >= MIN_PLATFORM_COST ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.lineTo(-6, 0);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    const theme = (game.level && game.level.theme) || LEVELS[0].theme;
    drawBackground(theme);

    if (game.level && ['playing', 'paused', 'dying', 'victory', 'gameover', 'final'].includes(game.state)) {
      drawPaintZones();
      drawSolidPlatforms(theme);
      drawMovingPlatforms();
      drawPaintedPlatforms();
      drawExitDoor();
      drawCollectibles();
      drawHazards();
      drawTutorialHints();
      if (game.state === 'playing') {
        drawPaintPreview();
      }
      drawPlayer();
      drawEffects();
      drawBrushCursor();
    } else {
      // Animated decorative showcase platforms on menu backdrop
      drawSolidPlatforms(theme);
    }
  }

  // ===========================================================================
  // MAIN GAME LOOP (requestAnimationFrame)
  // ===========================================================================
  let lastTimestamp = 0;

  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.033, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    game.globalTime += dt;

    // Drift background clouds always
    for (const c of game.bgClouds) {
      c.x += c.speed * dt;
      if (c.x > CANVAS_W + 90) c.x = -90;
    }

    if (game.state === 'playing') {
      updatePlaying(dt);
    } else if (game.state === 'dying') {
      updateEffects(dt);
      game.deathTimer -= dt;
      if (game.deathTimer <= 0) {
        finishDeath();
      }
    } else if (game.state === 'victory' || game.state === 'final') {
      updateEffects(dt);
    }

    render();
    global.requestAnimationFrame(gameLoop);
  }

  // ===========================================================================
  // INPUT LISTENERS (KEYBOARD + MOUSE + BUTTONS)
  // ===========================================================================
  global.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      input.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      input.right = true;
    } else if (e.code === 'Space' || e.code === 'ArrowUp') {
      if (game.state === 'playing') e.preventDefault();
      if (!input.jumpHeld && game.state === 'playing') {
        player.jumpBufferTimer = JUMP_BUFFER_TIME;
      }
      input.jumpHeld = true;
    } else if (e.code === 'KeyR' && !e.repeat) {
      if (['playing', 'paused', 'gameover'].includes(game.state)) {
        restartCurrentRound();
      }
    } else if (e.code === 'KeyM' && !e.repeat) {
      save.soundEnabled = !save.soundEnabled;
      persistSave();
      syncSoundUI();
    } else if (e.code === 'Escape' && !e.repeat) {
      if (input.isDragging) {
        input.isDragging = false;
        activePointerId = null;
      } else if (game.state === 'playing' || game.state === 'paused') {
        togglePause();
      }
    } else if (e.code === 'Enter' && !e.repeat) {
      if (e.target && e.target.tagName === 'BUTTON') return;
      if (game.state === 'victory' && game.currentRoundIndex + 1 < LEVELS.length) {
        e.preventDefault();
        startRound(game.currentRoundIndex + 1, true);
      } else if (game.state === 'gameover') {
        e.preventDefault();
        restartCurrentRound();
      }
    }
  });

  global.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      input.left = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      input.right = false;
    } else if (e.code === 'Space' || e.code === 'ArrowUp') {
      input.jumpHeld = false;
      // Variable jump height cut
      if (game.state === 'playing' && player.vy < -180) {
        player.vy *= 0.62;
      }
    }
  });

  let activePointerId = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 2 && input.isDragging) {
      input.isDragging = false;
      activePointerId = null;
      return;
    }
    if ((e.pointerType === 'mouse' && e.button !== 0) || game.state !== 'playing') return;
    if (input.isDragging && activePointerId !== null) return;
    AudioMgr.ensureContext();
    const pos = getCanvasCoords(e.clientX, e.clientY);
    activePointerId = e.pointerId;
    input.isDragging = true;
    input.mouseX = Math.max(0, Math.min(CANVAS_W, pos.x));
    input.mouseY = Math.max(0, Math.min(CANVAS_H, pos.y));
    input.dragStartX = input.mouseX;
    input.dragStartY = input.mouseY;
    input.dragCurrX = input.mouseX;
    input.dragCurrY = input.mouseY;
  });

  canvas.addEventListener('contextmenu', (e) => {
    if (game.state === 'playing') {
      e.preventDefault();
      input.isDragging = false;
      activePointerId = null;
    }
  });

  global.addEventListener('blur', () => {
    input.left = false;
    input.right = false;
    input.jumpHeld = false;
    input.isDragging = false;
    activePointerId = null;
  });

  global.addEventListener('pointermove', (e) => {
    if (input.isDragging && activePointerId !== null && e.pointerId !== activePointerId) return;
    const pos = getCanvasCoords(e.clientX, e.clientY);
    input.mouseX = Math.max(0, Math.min(CANVAS_W, pos.x));
    input.mouseY = Math.max(0, Math.min(CANVAS_H, pos.y));
    if (input.isDragging) {
      input.dragCurrX = input.mouseX;
      input.dragCurrY = input.mouseY;
    }
  });

  global.addEventListener('pointerup', (e) => {
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    activePointerId = null;
    if ((e.pointerType !== 'mouse' || e.button === 0) && input.isDragging && game.state === 'playing') {
      const pos = getCanvasCoords(e.clientX, e.clientY);
      input.dragCurrX = Math.max(0, Math.min(CANVAS_W, pos.x));
      input.dragCurrY = Math.max(0, Math.min(CANVAS_H, pos.y));
      confirmPaint();
    } else {
      input.isDragging = false;
    }
  });

  global.addEventListener('pointercancel', (e) => {
    if (activePointerId === null || e.pointerId === activePointerId) {
      input.isDragging = false;
      activePointerId = null;
    }
  });

  // UI Button Bindings
  document.getElementById('btn-play').addEventListener('click', () => {
    AudioMgr.ensureContext();
    startRound(0, true);
  });
  document.getElementById('btn-round-select').addEventListener('click', openRoundSelect);
  document.getElementById('btn-how-to-play').addEventListener('click', openHowToPlay);
  document.getElementById('btn-rounds-back').addEventListener('click', openMenu);
  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    const btn = document.getElementById('btn-reset-progress');
    if (!resetProgressArmed) {
      resetProgressArmed = true;
      btn.textContent = '⚠ Click Again to Confirm';
      resetProgressTimer = global.setTimeout(disarmProgressReset, 3500);
      return;
    }
    save.unlockedRound = 1;
    save.bestScores = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    save.bestStars = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    game.sessionScores = {};
    game.sessionTimes = {};
    game.sessionStars = {};
    persistSave();
    disarmProgressReset();
    renderRoundSelect();
  });
  document.getElementById('btn-howto-back').addEventListener('click', openMenu);
  document.getElementById('btn-howto-play').addEventListener('click', () => {
    AudioMgr.ensureContext();
    startRound(0, true);
  });

  document.getElementById('btn-hud-pause').addEventListener('click', togglePause);
  document.getElementById('btn-hud-restart').addEventListener('click', restartCurrentRound);
  btnHudSound.addEventListener('click', () => {
    save.soundEnabled = !save.soundEnabled;
    persistSave();
    syncSoundUI();
  });

  document.getElementById('chk-sound-enabled').addEventListener('change', (e) => {
    save.soundEnabled = e.target.checked;
    persistSave();
    syncSoundUI();
  });

  document.getElementById('rng-volume').addEventListener('input', (e) => {
    save.volume = Number(e.target.value) / 100;
    persistSave();
    syncSoundUI();
  });

  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause-restart').addEventListener('click', restartCurrentRound);
  document.getElementById('btn-pause-rounds').addEventListener('click', openRoundSelect);
  document.getElementById('btn-pause-menu').addEventListener('click', openMenu);

  document.getElementById('btn-next-round').addEventListener('click', () => {
    startRound(game.currentRoundIndex + 1, true);
  });
  document.getElementById('btn-vic-replay').addEventListener('click', () => {
    startRound(game.currentRoundIndex, true);
  });
  document.getElementById('btn-vic-menu').addEventListener('click', openMenu);

  document.getElementById('btn-retry').addEventListener('click', restartCurrentRound);
  document.getElementById('btn-go-menu').addEventListener('click', openMenu);

  document.getElementById('btn-play-again').addEventListener('click', () => {
    game.sessionScores = {};
    game.sessionTimes = {};
    game.sessionStars = {};
    startRound(0, true);
  });
  document.getElementById('btn-final-menu').addEventListener('click', openMenu);

  // Initialize
  game.level = LEVELS[0];
  syncSoundUI();
  openMenu();
  global.requestAnimationFrame(gameLoop);
})(window);
