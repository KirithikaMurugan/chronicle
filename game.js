(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const overlay = document.getElementById("overlay");
  const overlaySubtitle = document.getElementById("overlay-subtitle");
  const finalStats = document.getElementById("final-stats");
  const finalScoreEl = document.getElementById("final-score");
  const bestScoreEl = document.getElementById("best-score");
  const startBtn = document.getElementById("start-btn");
  const menuButtons = document.getElementById("menu-buttons");
  const playBtn = document.getElementById("play-btn");
  const levelsBtn = document.getElementById("levels-btn");
  const instructionsBtn = document.getElementById("instructions-btn");
  const soundBtn = document.getElementById("sound-btn");
  const levelPanel = document.getElementById("level-panel");
  const instructionsPanel = document.getElementById("instructions-panel");
  const levelBackBtn = document.getElementById("level-back-btn");
  const instructionsBackBtn = document.getElementById("instructions-back-btn");
  const endButtons = document.getElementById("end-buttons");
  const retryBtn = document.getElementById("retry-btn");
  const mainMenuBtn = document.getElementById("main-menu-btn");
  const levelOpts = document.querySelectorAll(".level-opt");

  const levelVal = document.getElementById("level-val");
  const scoreVal = document.getElementById("score-val");
  const ionsVal = document.getElementById("ions-val");
  const waveVal = document.getElementById("wave-val");
  const attemptsVal = document.getElementById("attempts-val");
  const inkStatus = document.getElementById("ink-status");
  const hpBar = document.getElementById("hp-bar");
  const pulseBar = document.getElementById("pulse-bar");

  const STORAGE_KEY = "chronicle_quadrupole_best";

  let width = 0;
  let height = 0;
  let dpr = 1;

  const keys = new Set();
  const pointer = { x: 0, y: 0, active: false };

  let state = "menu"; // "menu" | "playing" | "paused" | "gameover" | "levelcomplete"
  let selectedLevel = 1;
  let guidedIons = 0;
  const LEVEL1_GOAL = 5;
  let soundEnabled = true;
  let audioCtx = null;
  let musicTimer = null;
  let musicStep = 0;
  const MAX_PARTICLES = 120;
  let lastTime = 0;
  let score = 0;
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let wave = 1;
  let waveTimer = 0;
  let spawnTimer = 0;
  let shardTimer = 0;

  const runes = [];
  const particles = [];
  const shards = [];
  const ions = [];
  const enemies = [];
  const pulses = [];
  const mirrors = [];
  const switches = [];
  const inkObstacles = [];
  const floatingTexts = [];
  let tubePoints = [];
  const tubeRadius = 22;
  const tubeQuadrupole = {
    x: 0,
    y: 0,
    radius: 130,
    angle: 0,
    poleRadius: 15,
    fieldTime: 0,
    fieldFreq: 1.6,
    phase: 1,
    strength: 1
  };

  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 16,
    poleAngle: 0,
    poleDist: 38,
    poleRadius: 8,
    hp: 100,
    maxHp: 100,
    pulseCharge: 100,
    maxPulse: 100,
    invuln: 0
  };

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state === "menu") {
      player.x = width / 2;
      player.y = height / 2;
    } else {
      player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
      player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));
    }

    initRunes();
    initArenaLayout();
  }

  function initArenaLayout() {
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.min(width * 0.34, 340);
    const ry = Math.min(height * 0.28, 220);

    tubeQuadrupole.x = cx;
    tubeQuadrupole.y = cy;
    tubeQuadrupole.radius = Math.min(rx, ry) * 0.72;

    // Winding multi-turn tube path (more sections in Level 2+ finale)
    if (selectedLevel >= 2) {
      tubePoints = [
        { x: cx - rx * 1.08, y: cy - ry * 0.8 },
        { x: cx - rx * 0.72, y: cy - ry * 1.05 },
        { x: cx - rx * 0.45, y: cy + ry * 0.45 },
        { x: cx - rx * 0.12, y: cy - ry * 0.8 },
        { x: cx + rx * 0.18, y: cy + ry * 0.75 },
        { x: cx + rx * 0.48, y: cy - ry * 0.55 },
        { x: cx + rx * 0.78, y: cy + ry * 0.8 },
        { x: cx + rx * 1.05, y: cy - ry * 0.1 }
      ];
    } else {
      tubePoints = [
        { x: cx - rx * 1.05, y: cy - ry * 0.7 },
        { x: cx - rx * 0.55, y: cy - ry * 0.95 },
        { x: cx - rx * 0.25, y: cy + ry * 0.15 },
        { x: cx + rx * 0.15, y: cy - ry * 0.55 },
        { x: cx + rx * 0.48, y: cy + ry * 0.8 },
        { x: cx + rx * 1.02, y: cy + ry * 0.3 }
      ];
    }

    // Angled interactive mirror panels (click to rotate exactly 45 degrees)
    mirrors.length = 0;
    mirrors.push(
      { x: cx - rx * 0.72, y: cy + ry * 0.45, len: 64, angle: -Math.PI / 4, targetAngle: -Math.PI / 4 },
      { x: cx + rx * 0.72, y: cy - ry * 0.45, len: 64, angle: Math.PI / 4, targetAngle: Math.PI / 4 }
    );

    // Interactive brass switches (click or press 1 / 2)
    switches.length = 0;
    switches.push(
      { x: cx - rx * 0.55, y: cy - ry * 0.75, r: 16, active: false, type: "field", keyLabel: "1" },
      { x: cx + rx * 0.55, y: cy + ry * 0.75, r: 16, active: false, type: "mirror", keyLabel: "2" }
    );

    // Facing illuminated manuscript marginalia ink obstacles (fade in & out; move in Level 2+)
    inkObstacles.length = 0;
    inkObstacles.push(
      { x: cx - rx * 0.92, y: cy + ry * 0.85, baseX: cx - rx * 0.92, baseY: cy + ry * 0.85, r: 22, facing: 1, phase: 0, speed: selectedLevel >= 2 ? 1.5 : 1.1, alpha: 1 },
      { x: cx + rx * 0.92, y: cy - ry * 0.85, baseX: cx + rx * 0.92, baseY: cy - ry * 0.85, r: 22, facing: -1, phase: Math.PI, speed: selectedLevel >= 2 ? 1.5 : 1.1, alpha: 1 }
    );
  }

  function initRunes() {
    runes.length = 0;
    const glyphs = ["⊕", "⊖", "∇", "Φ", "⚛", "✶", "⚝", "☤", "⚡"];
    const count = Math.floor((width * height) / 26000);
    for (let i = 0; i < count; i++) {
      runes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        glyph: glyphs[i % glyphs.length],
        size: 12 + Math.random() * 10,
        alpha: 0.08 + Math.random() * 0.1
      });
    }
  }

  function playTone(freq, duration = 0.12, type = "sine", vol = 0.08) {
    if (!soundEnabled) return;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function resetGame() {
    score = 0;
    wave = selectedLevel;
    guidedIons = 0;
    waveTimer = 0;
    spawnTimer = 0.8;
    shardTimer = 0.4;

    player.x = width / 2;
    player.y = height / 2;
    player.vx = 0;
    player.vy = 0;
    player.hp = player.maxHp;
    player.pulseCharge = player.maxPulse;
    player.invuln = 0;

    particles.length = 0;
    shards.length = 0;
    ions.length = 0;
    enemies.length = 0;
    pulses.length = 0;
    floatingTexts.length = 0;
    tubeQuadrupole.fieldTime = 0;
    tubeQuadrupole.angle = 0;
    tubeQuadrupole.phase = 1;
    initArenaLayout();

    for (let i = 0; i < 4; i++) {
      spawnShard();
    }

    updateHud();
  }

  function getLevelGoal() {
    if (selectedLevel === 1) return LEVEL1_GOAL;
    if (selectedLevel === 2) return 8;
    return 12;
  }

  function showMainMenu() {
    menuButtons.classList.remove("hidden");
    levelPanel.classList.add("hidden");
    instructionsPanel.classList.add("hidden");
    endButtons.classList.add("hidden");
    startBtn.classList.add("hidden");
    finalStats.classList.add("hidden");
    playBtn.textContent = "PLAY";
    overlaySubtitle.textContent = "Attune the brass quadrupole apparatus. Gather alchemical shards, repel rogue anomalies, and unleash harmonic pulses.";
  }

  function startMusic() {
    if (musicTimer || !soundEnabled) return;
    const notes = [220, 261.63, 293.66, 329.63, 293.66, 261.63];
    musicTimer = setInterval(() => {
      if (!soundEnabled || state !== "playing") return;
      playTone(notes[musicStep % notes.length], 0.45, "sine", 0.022);
      musicStep += 1;
    }, 650);
  }

  function startGame() {
    playTone(523.25, 0.15, "triangle", 0.1);
    startMusic();
    resetGame();
    initArenaLayout();
    state = "playing";
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      overlaySubtitle.textContent = "Core suspended. Press P or click Resume to continue.";
      finalStats.classList.add("hidden");
      menuButtons.classList.add("hidden");
      levelPanel.classList.add("hidden");
      instructionsPanel.classList.add("hidden");
      startBtn.textContent = "RESUME";
      startBtn.classList.remove("hidden");
      overlay.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      overlay.classList.add("hidden");
    }
  }

  function levelComplete() {
    state = "levelcomplete";
    const goal = getLevelGoal();
    playTone(523.25, 0.14, "triangle", 0.1);
    setTimeout(() => playTone(659.25, 0.16, "triangle", 0.1), 110);
    setTimeout(() => playTone(783.99, 0.25, "triangle", 0.1), 230);
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    finalScoreEl.textContent = String(score);
    bestScoreEl.textContent = String(bestScore);
    overlaySubtitle.textContent = `VICTORY! Level ${selectedLevel} completed — guided ${guidedIons}/${goal} ions to the destination.`;
    finalStats.classList.remove("hidden");
    menuButtons.classList.add("hidden");
    levelPanel.classList.add("hidden");
    instructionsPanel.classList.add("hidden");
    startBtn.classList.add("hidden");
    endButtons.classList.remove("hidden");
    overlay.classList.remove("hidden");
    hud.classList.add("hidden");
  }

  function gameOver() {
    state = "gameover";
    playTone(140, 0.35, "sawtooth", 0.1);
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    finalScoreEl.textContent = String(score);
    bestScoreEl.textContent = String(bestScore);
    overlaySubtitle.textContent = "GAME OVER — You ran out of attempts as the quadrupole core destabilized.";
    finalStats.classList.remove("hidden");
    menuButtons.classList.add("hidden");
    levelPanel.classList.add("hidden");
    instructionsPanel.classList.add("hidden");
    startBtn.classList.add("hidden");
    endButtons.classList.remove("hidden");
    overlay.classList.remove("hidden");
    hud.classList.add("hidden");
  }

  function updateHud() {
    levelVal.textContent = String(selectedLevel);
    scoreVal.textContent = String(score);
    ionsVal.textContent = `${guidedIons}/${getLevelGoal()}`;
    waveVal.textContent = String(wave);
    const attempts = Math.max(0, Math.ceil(player.hp / 34));
    attemptsVal.textContent = String(attempts);
    const danger = inkObstacles.some((obs) => obs.alpha > 0.55);
    inkStatus.textContent = danger ? "DANGER" : "SAFE";
    inkStatus.classList.toggle("ink-danger", danger);
    inkStatus.classList.toggle("ink-safe", !danger);
    hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    pulseBar.style.width = `${Math.max(0, (player.pulseCharge / player.maxPulse) * 100)}%`;
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        r: 1.5 + Math.random() * 2.5,
        color
      });
    }
  }

  function getTubePoint(t) {
    if (tubePoints.length < 2) return { x: width / 2, y: height / 2 };
    const clamped = Math.max(0, Math.min(1, t));
    const segs = tubePoints.length - 1;
    const scaled = clamped * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const localT = scaled - idx;
    const a = tubePoints[idx];
    const b = tubePoints[idx + 1];
    return {
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT
    };
  }

  function addFloatingText(x, y, text, color = "#9e2a2b") {
    floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function spawnIon() {
    const start = getTubePoint(0);
    ions.push({
      x: start.x,
      y: start.y,
      vx: 30,
      vy: 0,
      t: 0,
      inTube: true,
      charge: Math.random() < 0.5 ? 1 : -1,
      r: 7
    });
  }

  function spawnShard() {
    const margin = 40;
    shards.push({
      x: margin + Math.random() * Math.max(20, width - margin * 2),
      y: margin + Math.random() * Math.max(20, height - margin * 2),
      r: 8,
      phase: Math.random() * Math.PI * 2
    });
  }

  function spawnEnemy() {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    const pad = 30;
    if (edge === 0) {
      x = Math.random() * width;
      y = -pad;
    } else if (edge === 1) {
      x = width + pad;
      y = Math.random() * height;
    } else if (edge === 2) {
      x = Math.random() * width;
      y = height + pad;
    } else {
      x = -pad;
      y = Math.random() * height;
    }

    const speed = 75 + wave * 12 + Math.random() * 35;
    enemies.push({
      x,
      y,
      r: 12 + Math.random() * 6,
      speed,
      hp: 1 + Math.floor(wave / 3)
    });
  }

  function triggerPulse() {
    if (state !== "playing" || player.pulseCharge < 35) return;
    playTone(330, 0.18, "sine", 0.1);
    player.pulseCharge -= 35;
    pulses.push({
      x: player.x,
      y: player.y,
      r: player.poleDist,
      maxR: 190,
      alpha: 1
    });
    spawnParticles(player.x, player.y, "#c89b3c", 18);
  }

  function activateSwitch(sw) {
    sw.active = !sw.active;
    score += 40;
    if (sw.type === "field") {
      tubeQuadrupole.phase *= -1;
      tubeQuadrupole.fieldTime += Math.PI / tubeQuadrupole.fieldFreq;
      if (selectedLevel >= 2) {
        for (const m of mirrors) m.targetAngle += Math.PI / 4;
      }
      playTone(sw.active ? 587.33 : 440, 0.14, "triangle", 0.09);
      spawnParticles(sw.x, sw.y, "#c89b3c", 14);
    } else if (sw.type === "mirror") {
      for (const m of mirrors) {
        m.targetAngle += Math.PI / 4;
      }
      playTone(sw.active ? 659.25 : 493.88, 0.14, "sine", 0.09);
      spawnParticles(sw.x, sw.y, "#2d6a4f", 14);
    }
  }

  function getTubePoles() {
    const tPoles = [];
    for (let i = 0; i < 4; i++) {
      const a = tubeQuadrupole.angle + (i * Math.PI) / 2;
      const baseSign = i % 2 === 0 ? 1 : -1;
      tPoles.push({
        x: tubeQuadrupole.x + Math.cos(a) * tubeQuadrupole.radius,
        y: tubeQuadrupole.y + Math.sin(a) * tubeQuadrupole.radius,
        positive: baseSign * tubeQuadrupole.phase > 0
      });
    }
    return tPoles;
  }

  function getPolePositions() {
    const poles = [];
    for (let i = 0; i < 4; i++) {
      const a = player.poleAngle + (i * Math.PI) / 2;
      poles.push({
        x: player.x + Math.cos(a) * player.poleDist,
        y: player.y + Math.sin(a) * player.poleDist,
        positive: i % 2 === 0
      });
    }
    return poles;
  }

  function update(dt) {
    if (state !== "playing") return;

    // Movement input
    let mx = 0;
    let my = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
    }

    const accel = 1100;
    const damping = 0.88;
    player.vx = (player.vx + mx * accel * dt) * Math.pow(damping, dt * 60);
    player.vy = (player.vy + my * accel * dt) * Math.pow(damping, dt * 60);

    player.x = Math.max(player.radius + 8, Math.min(width - player.radius - 8, player.x + player.vx * dt));
    player.y = Math.max(player.radius + 8, Math.min(height - player.radius - 8, player.y + player.vy * dt));

    if (pointer.active) {
      player.poleAngle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    } else {
      player.poleAngle += dt * 1.8;
    }

    // Player controls tube quadrupole field alignment with Q / E
    if (keys.has("KeyQ")) tubeQuadrupole.angle -= dt * 2.2;
    if (keys.has("KeyE")) tubeQuadrupole.angle += dt * 2.2;

    // Dynamic alternating electric field frequency (tighter timing in Level 2+, capped for fairness)
    const activeFreq = selectedLevel >= 2
      ? Math.min(3.2, tubeQuadrupole.fieldFreq + (wave - 2) * 0.28)
      : tubeQuadrupole.fieldFreq;
    tubeQuadrupole.fieldTime += dt;
    const waveVal = Math.sin(tubeQuadrupole.fieldTime * activeFreq);
    tubeQuadrupole.phase = waveVal >= 0 ? 1 : -1;
    tubeQuadrupole.strength = Math.abs(waveVal);

    // Smoothly animate interactive mirror panels toward their target 45-degree angle
    for (const m of mirrors) {
      const diff = m.targetAngle - m.angle;
      if (Math.abs(diff) > 0.001) {
        m.angle += diff * Math.min(1, dt * 12);
      } else {
        m.angle = m.targetAngle;
      }
    }

    if (player.invuln > 0) player.invuln -= dt;
    player.pulseCharge = Math.min(player.maxPulse, player.pulseCharge + dt * 14);

    // Wave progression
    waveTimer += dt;
    if (waveTimer >= 18) {
      waveTimer = 0;
      wave += 1;
    }

    // Spawning (beginner-friendly controlled tutorial in Level 1)
    spawnTimer -= dt;
    if (selectedLevel === 1) {
      if (spawnTimer <= 0 && enemies.length < 1) {
        spawnEnemy();
        spawnTimer = 6.0;
      }
    } else if (spawnTimer <= 0) {
      spawnEnemy();
      spawnTimer = Math.max(0.35, 1.5 - wave * 0.1);
    }

    shardTimer -= dt;
    if (shardTimer <= 0 && shards.length < 7) {
      spawnShard();
      shardTimer = 2.2;
    }

    if (ions.length < 6 && Math.random() < dt * 1.4) {
      spawnIon();
    }

    const poles = getPolePositions();
    const tubePoles = getTubePoles();

    // Update pulses
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.r += 420 * dt;
      p.alpha = 1 - p.r / p.maxR;
      for (const sw of switches) {
        const sd = Math.hypot(sw.x - p.x, sw.y - p.y);
        if (Math.abs(sd - p.r) < sw.r + 14 && !sw.active) {
          sw.active = true;
          score += 40;
          playTone(587.33, 0.14, "triangle", 0.09);
          spawnParticles(sw.x, sw.y, "#c89b3c", 12);
        }
      }
      if (p.r >= p.maxR) {
        pulses.splice(i, 1);
      }
    }

    // Check switches by core touch
    for (const sw of switches) {
      if (!sw.active && Math.hypot(sw.x - player.x, sw.y - player.y) < player.radius + sw.r) {
        sw.active = true;
        score += 40;
        playTone(587.33, 0.14, "triangle", 0.09);
        spawnParticles(sw.x, sw.y, "#c89b3c", 12);
      }
    }

    // Update facing marginalia ink obstacles (gradual fade in/out + dynamic movement in Level 2+)
    const diffScale = selectedLevel >= 2 ? Math.min(1.8, 1 + (wave - 2) * 0.14) : 1;
    for (const obs of inkObstacles) {
      obs.phase += dt * obs.speed * diffScale;
      obs.alpha = 0.15 + 0.85 * ((Math.sin(obs.phase) + 1) / 2);
      if (selectedLevel >= 2) {
        const ampX = 90 + Math.min(50, (wave - 2) * 12);
        const ampY = 35 + Math.min(25, (wave - 2) * 6);
        obs.x = obs.baseX + Math.sin(obs.phase * 0.9) * ampX;
        obs.y = obs.baseY + Math.cos(obs.phase * 0.7) * ampY;
      }
    }

    // Check marginalia ink obstacles (only dangerous when visible)
    for (const obs of inkObstacles) {
      if (obs.alpha > 0.35 && Math.hypot(obs.x - player.x, obs.y - player.y) < player.radius + obs.r && player.invuln <= 0) {
        player.hp -= 15;
        score = Math.max(0, score - 20);
        player.invuln = 0.7;
        playTone(180, 0.18, "sawtooth", 0.08);
        spawnParticles(player.x, player.y, "#2b1d10", 12);
        addFloatingText(player.x, player.y - 18, "INK PENALTY -20", "#9e2a2b");
        if (player.hp <= 0) {
          player.hp = 0;
          updateHud();
          gameOver();
          return;
        }
      }
    }

    // Update drifting ions
    for (let i = ions.length - 1; i >= 0; i--) {
      const ion = ions[i];
      if (ion.inTube) {
        // Simplified alternating-field guidance force (tighter alignment penalty in Level 2+)
        const speedMult = selectedLevel >= 2 ? Math.min(2.1, 1.55 + (wave - 2) * 0.1) : 1;
        const alignFactor = ion.charge * tubeQuadrupole.phase > 0 ? 1.3 : (selectedLevel >= 2 ? 0.55 : 0.75);
        const fieldBoost = speedMult * (0.2 + 0.14 * tubeQuadrupole.strength * alignFactor);
        ion.t += dt * fieldBoost;
        const nextPos = getTubePoint(Math.min(1, ion.t));
        const tx = nextPos.x - ion.x;
        const ty = nextPos.y - ion.y;
        ion.vx = tx / Math.max(dt, 0.001);
        ion.vy = ty / Math.max(dt, 0.001);
        ion.x = nextPos.x;
        ion.y = nextPos.y;
        if (ion.t >= 1) {
          ion.inTube = false;
          const goal = getLevelGoal();
          guidedIons += 1;
          score += 50;
          playTone(783.99, 0.1, "triangle", 0.08);
          addFloatingText(ion.x, ion.y - 16, `ION ${guidedIons}/${goal}`, "#2d6a4f");
          if (guidedIons >= goal) {
            updateHud();
            levelComplete();
            return;
          }
        }
      } else {
        // Respond to 4-pole quadrupole mechanism (player + alternating tube quadrupole)
        for (const pole of [...poles, ...tubePoles]) {
          const dx = pole.x - ion.x;
          const dy = pole.y - ion.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < 175) {
            const poleSign = pole.positive ? 1 : -1;
            const amp = 0.65 + 0.55 * tubeQuadrupole.strength;
            const force = (poleSign * ion.charge * -1) * amp * (4600 / (dist * dist + 120));
            ion.vx += (dx / dist) * force * dt * 60;
            ion.vy += (dy / dist) * force * dt * 60;
          }
        }
        ion.x += ion.vx * dt;
        ion.y += ion.vy * dt;

        // Bounce off mirror panels
        for (const m of mirrors) {
          if (Math.hypot(ion.x - m.x, ion.y - m.y) < m.len * 0.55) {
            const nx = -Math.sin(m.angle);
            const ny = Math.cos(m.angle);
            const dot = ion.vx * nx + ion.vy * ny;
            ion.vx -= 2 * dot * nx;
            ion.vy -= 2 * dot * ny;
            playTone(698.46, 0.06, "sine", 0.04);
            spawnParticles(ion.x, ion.y, "#e7c66b", 4);
          }
        }
      }

      // Subtle performance-capped ion trail effect
      if (Math.random() < 0.25 && particles.length < MAX_PARTICLES) {
        spawnParticles(ion.x, ion.y, ion.charge > 0 ? "#e7c66b" : "#1d4e89", 1);
      }

      // Activate switches on ion collision
      for (const sw of switches) {
        if (!sw.active && Math.hypot(ion.x - sw.x, ion.y - sw.y) < ion.r + sw.r) {
          sw.active = true;
          score += 40;
          playTone(587.33, 0.14, "triangle", 0.09);
          spawnParticles(sw.x, sw.y, "#c89b3c", 10);
        }
      }

      // Collect ion with player core
      if (Math.hypot(ion.x - player.x, ion.y - player.y) < player.radius + ion.r + 6) {
        score += 30;
        player.pulseCharge = Math.min(player.maxPulse, player.pulseCharge + 10);
        playTone(ion.charge > 0 ? 740 : 620, 0.09, "sine", 0.07);
        spawnParticles(ion.x, ion.y, ion.charge > 0 ? "#c89b3c" : "#1d4e89", 8);
        ions.splice(i, 1);
        continue;
      }

      // Keep free ions inside playable bounds & handle marginalia obstacle collisions
      let lostPath = false;
      for (const obs of inkObstacles) {
        if (obs.alpha > 0.35 && Math.hypot(ion.x - obs.x, ion.y - obs.y) < ion.r + obs.r) {
          lostPath = true;
          break;
        }
      }

      if (ion.x < 18 || ion.x > width - 18 || ion.y < 18 || ion.y > height - 18) {
        // Softly bounce back inside playable screen boundary
        if (ion.x < 18 || ion.x > width - 18) ion.vx *= -0.8;
        if (ion.y < 18 || ion.y > height - 18) ion.vy *= -0.8;
        ion.x = Math.max(18, Math.min(width - 18, ion.x));
        ion.y = Math.max(18, Math.min(height - 18, ion.y));
        addFloatingText(ion.x, ion.y - 12, "BOUNDARY", "#8c651b");
      }

      if (lostPath) {
        playTone(170, 0.16, "sawtooth", 0.08);
        spawnParticles(ion.x, ion.y, "#9e2a2b", 12);
        addFloatingText(ion.x, ion.y - 14, "PATH LOST!", "#9e2a2b");
        ions.splice(i, 1);
      }
    }

    // Update floating feedback texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Update shards
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.phase += dt * 4;
      const dist = Math.hypot(s.x - player.x, s.y - player.y);
      if (dist < player.radius + s.r + 18) {
        score += 25;
        playTone(660, 0.1, "triangle", 0.08);
        player.pulseCharge = Math.min(player.maxPulse, player.pulseCharge + 15);
        spawnParticles(s.x, s.y, "#2d6a4f", 10);
        shards.splice(i, 1);
      }
    }

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;

      let destroyed = false;

      // Check pulse wave hit
      for (const p of pulses) {
        const pd = Math.hypot(e.x - p.x, e.y - p.y);
        if (Math.abs(pd - p.r) < e.r + 14) {
          e.hp -= 2;
          if (e.hp <= 0) {
            destroyed = true;
            break;
          }
        }
      }

      // Check quadrupole node hit
      if (!destroyed) {
        for (const pole of poles) {
          const pd = Math.hypot(e.x - pole.x, e.y - pole.y);
          if (pd < e.r + player.poleRadius) {
            e.hp -= 1;
            const nx = (e.x - pole.x) / (pd || 1);
            const ny = (e.y - pole.y) / (pd || 1);
            e.x += nx * 28;
            e.y += ny * 28;
            if (e.hp <= 0) {
              destroyed = true;
            }
            break;
          }
        }
      }

      if (destroyed) {
        score += 50;
        spawnParticles(e.x, e.y, "#9e2a2b", 14);
        enemies.splice(i, 1);
        continue;
      }

      // Check player core collision
      if (dist < player.radius + e.r && player.invuln <= 0) {
        player.hp -= 20;
        player.invuln = 0.7;
        spawnParticles(player.x, player.y, "#9e2a2b", 16);
        enemies.splice(i, 1);
        if (player.hp <= 0) {
          player.hp = 0;
          updateHud();
          gameOver();
          return;
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
      }
    }

    updateHud();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // Faint manuscript laboratory calibration grid & compass rings
    ctx.save();
    ctx.strokeStyle = "rgba(140, 101, 27, 0.11)";
    ctx.lineWidth = 1;
    const cx = width / 2;
    const cy = height / 2;
    for (const r of [120, 240, 360]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();

    // Handwritten alchemical & physics symbols
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const rn of runes) {
      ctx.fillStyle = `rgba(94, 68, 41, ${rn.alpha})`;
      ctx.font = `${rn.size}px Georgia, serif`;
      ctx.fillText(rn.glyph, rn.x, rn.y);
    }
    ctx.restore();

    // Winding multi-turn brass-and-glass vacuum tube
    if (tubePoints.length >= 2) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(140, 101, 27, 0.34)";
      ctx.lineWidth = tubeRadius * 1.65;
      ctx.beginPath();
      ctx.moveTo(tubePoints[0].x, tubePoints[0].y);
      for (let i = 1; i < tubePoints.length; i++) {
        ctx.lineTo(tubePoints[i].x, tubePoints[i].y);
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(246, 235, 209, 0.62)";
      ctx.lineWidth = tubeRadius * 0.95;
      ctx.stroke();
      ctx.restore();
    }

    // Four-pole quadrupole system around the tube
    const tubePoles = getTubePoles();
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = tubeQuadrupole.phase > 0
      ? `rgba(200, 155, 60, ${0.28 + 0.3 * tubeQuadrupole.strength})`
      : `rgba(29, 78, 137, ${0.28 + 0.3 * tubeQuadrupole.strength})`;
    ctx.lineWidth = 1.5 + tubeQuadrupole.strength * 1.2;
    ctx.beginPath();
    ctx.arc(tubeQuadrupole.x, tubeQuadrupole.y, tubeQuadrupole.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (const tp of tubePoles) {
      ctx.fillStyle = tp.positive ? "#c89b3c" : "#1d4e89";
      ctx.strokeStyle = tp.positive ? "#9e2a2b" : "#f6ebd1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tubeQuadrupole.poleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tp.positive ? "#2b1d10" : "#f6ebd1";
      ctx.font = "bold 14px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tp.positive ? "+" : "−", tp.x, tp.y + 0.5);
    }

    // Mirror panels
    for (const m of mirrors) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = "#d8e2dc";
      ctx.strokeStyle = "#8c651b";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-m.len / 2, -5, m.len, 10);
      ctx.strokeRect(-m.len / 2, -5, m.len, 10);
      ctx.restore();
    }

    // Interactive brass switches with clear active/inactive visual states
    for (const sw of switches) {
      if (sw.active) {
        ctx.save();
        ctx.strokeStyle = "rgba(45, 106, 79, 0.55)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = sw.active ? "#2d6a4f" : "#d5ba82";
      ctx.strokeStyle = sw.active ? "#e7c66b" : "#8c651b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sw.active ? "#f6ebd1" : "#2b1d10";
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.active ? "ON" : "OFF", sw.x, sw.y - 3);
      ctx.font = "9px Georgia, serif";
      ctx.fillText(sw.keyLabel ? `[${sw.keyLabel}]` : "", sw.x, sw.y + 7);
    }

    // Facing marginalia ink obstacles (gradually fade in/out)
    for (const obs of inkObstacles) {
      ctx.save();
      ctx.globalAlpha = obs.alpha;
      ctx.translate(obs.x, obs.y);
      ctx.scale(obs.facing, 1);
      ctx.fillStyle = "rgba(43, 29, 16, 0.9)";
      ctx.strokeStyle = obs.alpha > 0.35 ? "#9e2a2b" : "#8c651b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ead7ad";
      ctx.font = "15px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("❦", 0, 0);
      ctx.restore();
    }

    // Pulses (Golden harmonic waves)
    for (const p of pulses) {
      ctx.strokeStyle = `rgba(200, 155, 60, ${Math.max(0, p.alpha)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Drifting ions
    for (const ion of ions) {
      ctx.fillStyle = ion.charge > 0 ? "#e7c66b" : "#1d4e89";
      ctx.strokeStyle = "#2b1d10";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ion.x, ion.y, ion.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ion.charge > 0 ? "#2b1d10" : "#f6ebd1";
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ion.charge > 0 ? "+" : "−", ion.x, ion.y + 0.5);
    }

    // Shards (Alchemical emerald crystals)
    for (const s of shards) {
      const pulse = Math.sin(s.phase) * 2;
      const r = s.r + pulse * 0.4;
      ctx.fillStyle = "#2d6a4f";
      ctx.strokeStyle = "#c89b3c";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x + r, s.y);
      ctx.lineTo(s.x, s.y + r);
      ctx.lineTo(s.x - r, s.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Enemies (Vermilion & ink anomaly sigils)
    for (const e of enemies) {
      ctx.fillStyle = "#9e2a2b";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b1d10";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Player & Brass Quadrupole Nodes
    const poles = getPolePositions();
    ctx.strokeStyle = "rgba(140, 101, 27, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.poleDist, 0, Math.PI * 2);
    ctx.stroke();

    for (const pole of poles) {
      ctx.fillStyle = pole.positive ? "#c89b3c" : "#1d4e89";
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, player.poleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b1d10";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    if (player.invuln <= 0 || Math.floor(player.invuln * 16) % 2 === 0) {
      ctx.fillStyle = "#f6ebd1";
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8c651b";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Level 1 controlled tutorial instructions plaque
    if (state === "playing" && selectedLevel === 1) {
      const boxW = Math.min(width - 40, 560);
      const bx = (width - boxW) / 2;
      const by = height - 66;
      ctx.save();
      ctx.fillStyle = "rgba(246, 235, 209, 0.9)";
      ctx.strokeStyle = "#c89b3c";
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, boxW, 44);
      ctx.strokeRect(bx, by, boxW, 44);
      ctx.fillStyle = "#2b1d10";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `Tutorial: [Q/E] Align  ·  [1/2] Switches  ·  Click Mirror 45°  ·  Objective: Guide Ions ${guidedIons}/${LEVEL1_GOAL}`,
        width / 2,
        by + 22
      );
      ctx.restore();
    }

    // Floating feedback texts ("PATH LOST!", "BOUNDARY")
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      triggerPulse();
    } else if (e.code === "KeyP") {
      togglePause();
    } else if (e.code === "KeyR" && state !== "menu") {
      startGame();
    } else if (state === "playing" && e.code === "Digit1" && switches[0]) {
      activateSwitch(switches[0]);
    } else if (state === "playing" && e.code === "Digit2" && switches[1]) {
      activateSwitch(switches[1]);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  });

  canvas.addEventListener("pointerdown", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;

    // Toggle clicked switch or mirror panel by exactly 45 degrees (PI / 4)
    if (state === "playing") {
      for (const sw of switches) {
        if (Math.hypot(e.clientX - sw.x, e.clientY - sw.y) <= sw.r + 6) {
          activateSwitch(sw);
          return;
        }
      }
      for (const m of mirrors) {
        if (Math.hypot(e.clientX - m.x, e.clientY - m.y) <= m.len * 0.65) {
          m.targetAngle += Math.PI / 4;
          playTone(554.37, 0.09, "triangle", 0.08);
          spawnParticles(m.x, m.y, "#e7c66b", 8);
          return;
        }
      }
    }

    triggerPulse();
  });

  startBtn.addEventListener("click", () => {
    if (state === "paused") {
      togglePause();
    } else {
      startGame();
    }
  });

  playBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);
  mainMenuBtn.addEventListener("click", () => {
    playTone(392, 0.08, "triangle", 0.06);
    state = "menu";
    showMainMenu();
  });

  levelsBtn.addEventListener("click", () => {
    playTone(440, 0.08, "triangle", 0.06);
    menuButtons.classList.add("hidden");
    levelPanel.classList.remove("hidden");
  });

  instructionsBtn.addEventListener("click", () => {
    playTone(440, 0.08, "triangle", 0.06);
    menuButtons.classList.add("hidden");
    instructionsPanel.classList.remove("hidden");
  });

  levelBackBtn.addEventListener("click", () => {
    playTone(392, 0.08, "triangle", 0.06);
    showMainMenu();
  });

  instructionsBackBtn.addEventListener("click", () => {
    playTone(392, 0.08, "triangle", 0.06);
    showMainMenu();
  });

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = `SOUND: ${soundEnabled ? "ON" : "OFF"}`;
    if (soundEnabled) {
      playTone(523.25, 0.08, "triangle", 0.06);
      startMusic();
    }
  });

  levelOpts.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedLevel = Number(btn.dataset.level || 1);
      levelOpts.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      playTone(493.88, 0.08, "triangle", 0.06);
    });
  });

  resizeCanvas();
  requestAnimationFrame(loop);
})();
