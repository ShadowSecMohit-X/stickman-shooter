const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const killsEl = document.getElementById("kills");
const shieldEl = document.getElementById("shieldStat");
const crankEl = document.getElementById("crank");

const TRACK_Y = Math.floor(canvas.height * 0.68);
const TRACK_LEFT = 60;
const TRACK_RIGHT = canvas.width - 60;
// Thoda door target zone line (enemies is line ko cross karne ke baad shoot honge)
const SPAWN_SHIELD_X = TRACK_LEFT + 340;

const player = {
  x: 115,
  radius: 14,
  speed: 7,
  facing: 1,
  walkPhase: 0,
  shootCooldown: 0,
  shieldEnergy: 100,
  shieldActive: false,
  shieldBrokenCooldown: 0
};

let crankLevel = 1;
let score = 0;
let kills = 0;
let bestScore = 0;
let gameOver = false;
let enemies = [];
let playerBullets = [];
let enemyBullets = [];
let spawnTimer = 0;
let shakeTime = 0;
let frameCount = 0;
let audioCtx = null;
const keys = {};

function syncHud() {
  if (scoreEl) scoreEl.textContent = Math.floor(score / 10);
  if (killsEl) killsEl.textContent = kills;
  if (shieldEl) shieldEl.textContent = `${Math.max(0, Math.floor(player.shieldEnergy))}%`;
  if (crankEl) crankEl.textContent = crankLevel;
}

function playTone(freq, duration, type = "sine", volume = 0.07) {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_err) {
    // Ignore audio errors before user gesture
  }
}

function resetGame() {
  player.x = 115;
  player.facing = 1;
  player.walkPhase = 0;
  player.shootCooldown = 0;
  player.shieldEnergy = 100;
  player.shieldActive = false;
  player.shieldBrokenCooldown = 0;
  crankLevel = 1;
  score = 0;
  kills = 0;
  gameOver = false;
  enemies = [];
  playerBullets = [];
  enemyBullets = [];
  spawnTimer = 0;
  shakeTime = 0;
  frameCount = 0;
  syncHud();
}

function shootPlayerGun() {
  if (gameOver || player.shootCooldown > 0 || player.shieldActive) return;

  player.facing = 1;
  playerBullets.push({
    x: player.x + 22,
    vx: 13 + crankLevel * 0.6
  });

  player.shootCooldown = Math.max(6, 15 - crankLevel);
  playTone(520 + crankLevel * 25, 0.06, "square", 0.06);
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;

  if (e.code === "Space" && !gameOver) {
    e.preventDefault();
    crankLevel = crankLevel < 11 ? crankLevel + 1 : 1;
    syncHud();
    playTone(220 + crankLevel * 55, 0.08, "triangle", 0.08);
    if (crankLevel === 11) {
      shakeTime = 12;
    }
  }

  if ((e.code === "KeyF" || e.code === "Enter") && !gameOver) {
    e.preventDefault();
    shootPlayerGun();
  }

  if (e.code === "KeyR" && gameOver) {
    resetGame();
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

function spawnEnemyStickMan() {
  const difficulty = crankLevel + Math.floor(frameCount / 320);
  const speed = 1.9 + Math.min(difficulty * 0.38, 6.8);

  enemies.push({
    x: TRACK_RIGHT,
    vx: -speed,
    phase: Math.random() * Math.PI * 2,
    fireTimer: 95 + Math.floor(Math.random() * 80),
    hp: crankLevel >= 8 ? 2 : 1
  });
}

function update() {
  if (shakeTime > 0) {
    shakeTime -= 1;
  }

  if (gameOver) return;

  frameCount += 1;
  if (player.shootCooldown > 0) {
    player.shootCooldown -= 1;
  }
  if (player.shieldBrokenCooldown > 0) {
    player.shieldBrokenCooldown -= 1;
  }

  const wantsShield = Boolean(keys["KeyS"] || keys["ShiftLeft"] || keys["ShiftRight"]);
  if (wantsShield && player.shieldEnergy > 1 && player.shieldBrokenCooldown === 0) {
    player.shieldActive = true;
    player.shieldEnergy = Math.max(0, player.shieldEnergy - 0.85);
    if (player.shieldEnergy <= 0) {
      player.shieldActive = false;
      player.shieldBrokenCooldown = 90;
    }
  } else {
    player.shieldActive = false;
    if (player.shieldBrokenCooldown === 0) {
      player.shieldEnergy = Math.min(100, player.shieldEnergy + 0.35);
    }
  }

  if (keys["KeyF"] || keys["Enter"]) {
    shootPlayerGun();
  }

  const speedBoost = 1 + (crankLevel - 1) * 0.12;
  let moving = false;

  if (keys["ArrowLeft"] || keys["KeyA"]) {
    player.x -= player.speed * speedBoost;
    player.facing = -1;
    moving = true;
  }
  if (keys["ArrowRight"] || keys["KeyD"]) {
    player.x += player.speed * speedBoost;
    player.facing = 1;
    moving = true;
  }

  if (player.x < TRACK_LEFT) player.x = TRACK_LEFT;
  if (player.x > SPAWN_SHIELD_X - 30) player.x = SPAWN_SHIELD_X - 30;

  if (moving) {
    player.walkPhase += 0.28 + crankLevel * 0.03;
  } else {
    player.walkPhase *= 0.8;
  }

  const timeRamp = Math.min(frameCount / 360, 4.0);
  spawnTimer += 0.65 + crankLevel * 0.26 + timeRamp * 0.28;
  if (spawnTimer >= 48) {
    spawnTimer = 0;
    spawnEnemyStickMan();
  }

  // Player bullets hit enemies only past SPAWN_SHIELD_X
  for (let i = playerBullets.length - 1; i >= 0; i--) {
    const b = playerBullets[i];
    b.x += b.vx;

    let hit = false;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const en = enemies[j];
      const inCloseZone = en.x <= SPAWN_SHIELD_X;
      if (inCloseZone && Math.abs(b.x - en.x) < 15) {
        en.hp -= 1;
        hit = true;
        if (en.hp <= 0) {
          enemies.splice(j, 1);
          kills += 1;
          score += 120 * crankLevel;
          shakeTime = Math.max(shakeTime, 4);
          playTone(300 + crankLevel * 30, 0.08, "sawtooth", 0.07);
        } else {
          playTone(440, 0.05, "triangle", 0.06);
        }
        break;
      }
    }

    if (hit || b.x > TRACK_RIGHT + 20) {
      playerBullets.splice(i, 1);
    }
  }

  // Enemy bullets: defended if player shield is active, otherwise Game Over
  const shieldX = player.x + 28;
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.x += eb.vx;

    if (player.shieldActive && Math.abs(eb.x - shieldX) < 12) {
      player.shieldEnergy = Math.max(0, player.shieldEnergy - 12);
      playTone(780, 0.07, "sine", 0.07);
      enemyBullets.splice(i, 1);
      if (player.shieldEnergy <= 0) {
        player.shieldActive = false;
        player.shieldBrokenCooldown = 90;
      }
      continue;
    }

    if (Math.abs(eb.x - player.x) < 12) {
      triggerGameOver();
      return;
    }

    if (eb.x < TRACK_LEFT - 20) {
      enemyBullets.splice(i, 1);
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const en = enemies[i];
    en.x += en.vx;
    en.phase += 0.24 + crankLevel * 0.03;

    if (en.x < TRACK_RIGHT - 50 && en.x > player.x + 120) {
      en.fireTimer -= 1;
      if (en.fireTimer <= 0) {
        en.fireTimer = Math.max(150, 240 - crankLevel * 7);
        enemyBullets.push({
          x: en.x - 20,
          vx: -(4.2 + crankLevel * 0.3)
        });
        playTone(180, 0.06, "sawtooth", 0.05);
      }
    }

    if (Math.abs(en.x - player.x) < 18) {
      triggerGameOver();
      return;
    }

    if (en.x < TRACK_LEFT - 20) {
      enemies.splice(i, 1);
    }
  }

  score += crankLevel;
  syncHud();
}

function triggerGameOver() {
  gameOver = true;
  shakeTime = 18;
  const finalPts = Math.floor(score / 10);
  if (finalPts > bestScore) {
    bestScore = finalPts;
  }
  playTone(115, 0.34, "sawtooth", 0.12);
  syncHud();
}

function drawStickFighter(x, trackY, phase, facing, isEnemy, level) {
  ctx.save();

  const bodyColor = isEnemy
    ? "#ff4d6d"
    : level === 11
      ? "#fde047"
      : "#f8fafc";
  const eyeColor = isEnemy ? "#facc15" : "#38bdf8";

  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const footY = trackY;
  const hipY = footY - 18;
  const shoulderY = hipY - 19;
  const headRadius = 10;
  const headY = shoulderY - headRadius - 2;

  const stride = Math.sin(phase) * 8;

  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(x - stride, footY);
  ctx.moveTo(x, hipY);
  ctx.lineTo(x + stride, footY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, shoulderY);
  ctx.lineTo(x, hipY);
  ctx.stroke();

  const gunHandX = x + facing * 11;
  const gunHandY = shoulderY + 7;
  ctx.beginPath();
  ctx.moveTo(x, shoulderY + 4);
  ctx.lineTo(gunHandX, gunHandY);
  ctx.moveTo(x, shoulderY + 6);
  ctx.lineTo(x + facing * 7, gunHandY + 2);
  ctx.stroke();

  ctx.strokeStyle = isEnemy ? "#fda4af" : "#38bdf8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gunHandX, gunHandY);
  ctx.lineTo(gunHandX + facing * 13, gunHandY);
  ctx.moveTo(gunHandX + facing * 2, gunHandY);
  ctx.lineTo(gunHandX + facing * 1, gunHandY + 5);
  ctx.stroke();

  ctx.fillStyle = "#141923";
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, headY, headRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const faceX = x + facing * 2.2;
  const eyeY = headY - 1.5;

  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(faceX - 3, eyeY, 1.5, 0, Math.PI * 2);
  ctx.arc(faceX + 3, eyeY, 1.5, 0, Math.PI * 2);
  ctx.fill();

  const tilt = isEnemy || level >= 8 ? 1.6 : 0.4;
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(faceX - 4.8, eyeY - 3.2 - tilt);
  ctx.lineTo(faceX - 1.2, eyeY - 3.2 + tilt);
  ctx.moveTo(faceX + 1.2, eyeY - 3.2 + tilt);
  ctx.lineTo(faceX + 4.8, eyeY - 3.2 - tilt);
  ctx.stroke();

  ctx.beginPath();
  if (isEnemy || level >= 9) {
    ctx.arc(faceX, headY + 4, 2.4, 0, Math.PI * 2);
  } else {
    ctx.arc(faceX, headY + 2.5, 3, 0.15 * Math.PI, 0.85 * Math.PI);
  }
  ctx.stroke();

  ctx.restore();
}

function drawPlayerShield(x, trackY) {
  ctx.save();
  const sx = x + 28;
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x + 8, trackY - 24, 24, -0.42 * Math.PI, 0.42 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
  ctx.fillRect(sx - 3, trackY - 48, 6, 48);
  ctx.restore();
}

function draw() {
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (shakeTime > 0) {
    const intensity = crankLevel === 11 ? 6 : 2.5;
    const dx = (Math.random() - 0.5) * 2 * intensity;
    const dy = (Math.random() - 0.5) * 2 * intensity;
    ctx.translate(dx, dy);
  }

  // Faint target-zone boundary farther from player
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 8]);
  ctx.beginPath();
  ctx.moveTo(SPAWN_SHIELD_X, TRACK_Y - 75);
  ctx.lineTo(SPAWN_SHIELD_X, TRACK_Y + 25);
  ctx.stroke();
  ctx.restore();

  // 1D Horizontal Track
  ctx.strokeStyle = crankLevel === 11 ? "#f43f5e" : "#4b5d88";
  ctx.lineWidth = crankLevel === 11 ? 8 : 5;
  ctx.beginPath();
  ctx.moveTo(TRACK_LEFT, TRACK_Y);
  ctx.lineTo(TRACK_RIGHT, TRACK_Y);
  ctx.stroke();

  // Player Bullets
  const gunLineY = TRACK_Y - 30;
  ctx.fillStyle = "#38bdf8";
  for (const b of playerBullets) {
    ctx.fillRect(b.x - 6, gunLineY - 2, 12, 4);
  }

  // Enemy Bullets
  ctx.fillStyle = "#fb7185";
  for (const eb of enemyBullets) {
    ctx.fillRect(eb.x - 6, gunLineY - 2, 12, 4);
  }

  // Enemy Stick-Men with Guns
  for (const en of enemies) {
    drawStickFighter(en.x, TRACK_Y, en.phase, -1, true, crankLevel);
  }

  // Player Stick-Man with Gun & Active Defend Shield
  drawStickFighter(player.x, TRACK_Y, player.walkPhase, 1, false, crankLevel);
  if (player.shieldActive) {
    drawPlayerShield(player.x, TRACK_Y);
  }

  if (gameOver) {
    ctx.fillStyle = "rgba(10, 13, 20, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px monospace";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 28);

    ctx.fillStyle = "#facc15";
    ctx.font = "18px monospace";
    ctx.fillText(
      `Score: ${Math.floor(score / 10)}  |  Kills: ${kills}  |  Best: ${bestScore}`,
      canvas.width / 2,
      canvas.height / 2 + 6
    );

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "16px monospace";
    ctx.fillText("Press R to Play Again", canvas.width / 2, canvas.height / 2 + 38);
  }

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

syncHud();
loop();