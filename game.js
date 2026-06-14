const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const startButton = document.getElementById("startButton");
const soundButton = document.getElementById("soundButton");

const jumpSoundPaths = [
  "assets/sounds/jump1.m4a",
  "assets/sounds/jump2.m4a",
  "assets/sounds/jump3.ogg",
  "assets/sounds/jump4.ogg",
  "assets/sounds/jump5.ogg",
  "assets/sounds/jump6.ogg",
];

const soundPaths = {
  death: "assets/sounds/death.ogg",
};

const sounds = {};
const jumpSounds = jumpSoundPaths.map((path) => {
  const audio = new Audio(path);
  audio.preload = "auto";
  return audio;
});
let soundOn = true;
const headImage = new Image();
headImage.src = "assets/images/head.png";
let customHeadReady = false;

for (const [name, path] of Object.entries(soundPaths)) {
  const audio = new Audio(path);
  audio.preload = "auto";
  sounds[name] = audio;
}

headImage.addEventListener("load", () => {
  customHeadReady = true;
});

const world = {
  width: 960,
  height: 360,
  groundY: 282,
  speed: 385,
  gravity: 2400,
  mobile: false,
};

const player = {
  x: 92,
  y: world.groundY - 76,
  width: 92,
  height: 76,
  scale: 1,
  vy: 0,
  grounded: true,
  blink: 0,
};

let obstacles = [];
let dust = [];
let clouds = [];
let score = 0;
let best = Number(localStorage.getItem("dash-dino-best") || 0);
let running = false;
let gameOver = false;
let lastTime = 0;
let spawnTimer = 0;
let nextSpawn = 1.35;
let spawnPauseTimer = 0;
let animationId = 0;

bestEl.textContent = formatScore(best);

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.round(rect.width));
  const height = Math.max(120, Math.round(rect.height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  world.width = width;
  world.height = height;
  world.mobile = width <= 680;
  world.groundY = Math.max(96, height - 78);
  player.scale = world.mobile ? 0.72 : 1;
  player.width = 92 * player.scale;
  player.height = 76 * player.scale;
  player.x = Math.max(54, Math.min(92, width * 0.14));
  if (player.grounded) {
    player.y = world.groundY - player.height;
  }
}

function formatScore(value) {
  return Math.floor(value).toString().padStart(5, "0");
}

function playSound(name) {
  if (!soundOn || !sounds[name]) return;
  sounds[name].currentTime = 0;
  sounds[name].play().catch(() => {});
}

function playRandomJumpSound() {
  if (!soundOn || jumpSounds.length === 0) return 0;

  const audio = jumpSounds[Math.floor(Math.random() * jumpSounds.length)];
  audio.currentTime = 0;
  audio.play().catch(() => {});

  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    return audio.duration;
  }

  return world.mobile ? 1.2 : 1;
}

function resetGame() {
  resizeCanvas();
  obstacles = [];
  dust = [];
  clouds = [
    { x: 160, y: 72, w: 62, speed: 18 },
    { x: 500, y: 48, w: 84, speed: 14 },
    { x: 790, y: 92, w: 48, speed: 21 },
  ];
  score = 0;
  spawnTimer = 0;
  spawnPauseTimer = 0;
  nextSpawn = world.mobile ? 1.65 : 1.35;
  player.y = world.groundY - player.height;
  player.vy = 0;
  player.grounded = true;
  player.blink = 0;
  world.speed = world.mobile ? 250 : 385;
  gameOver = false;
  running = true;
  startButton.textContent = "Restart";
  lastTime = performance.now();
}

function jump() {
  if (!running || gameOver) {
    resetGame();
    return;
  }

  if (player.grounded) {
    player.vy = world.mobile ? -740 : -870;
    player.grounded = false;
    player.blink = 0.08;
    dust.push({ x: player.x + 10, y: world.groundY - 8, life: 0.36 });
    spawnPauseTimer = Math.max(spawnPauseTimer, playRandomJumpSound());
  }
}

function endGame() {
  running = false;
  gameOver = true;
  playSound("death");
  if (score > best) {
    best = score;
    localStorage.setItem("dash-dino-best", String(Math.floor(best)));
    bestEl.textContent = formatScore(best);
  }
  startButton.textContent = "Try Again";
}

function spawnObstacle() {
  const tall = Math.random() > 0.58;
  const wide = Math.random() > 0.72;
  const scale = world.mobile ? 0.72 : 1;
  const height = (tall ? 68 : 44) * scale;
  obstacles.push({
    x: world.width + 18,
    y: world.groundY - height,
    width: (wide ? 58 : 34) * scale,
    height,
    kind: tall ? "tower" : "spike",
  });
}

function update(delta) {
  if (!running) return;

  score += delta * 10;
  const baseSpeed = world.mobile ? 250 : 385;
  const speedGain = world.mobile ? 1.25 : 2.1;
  const speedCap = world.mobile ? 125 : 245;
  world.speed = baseSpeed + Math.min(score * speedGain, speedCap);
  scoreEl.textContent = formatScore(score);

  player.vy += world.gravity * delta;
  player.y += player.vy * delta;
  player.blink = Math.max(0, player.blink - delta);

  if (player.y >= world.groundY - player.height) {
    player.y = world.groundY - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  spawnPauseTimer = Math.max(0, spawnPauseTimer - delta);
  if (spawnPauseTimer <= 0) {
    spawnTimer += delta;
  }

  if (spawnPauseTimer <= 0 && spawnTimer > nextSpawn) {
    spawnObstacle();
    spawnTimer = 0;
    nextSpawn = world.mobile ? 1.65 : 1.35;
  }

  obstacles = obstacles.filter((obstacle) => {
    obstacle.x -= world.speed * delta;
    return obstacle.x + obstacle.width > -24;
  });

  dust = dust.filter((puff) => {
    puff.x -= world.speed * 0.65 * delta;
    puff.life -= delta;
    return puff.life > 0;
  });

  clouds.forEach((cloud) => {
    cloud.x -= cloud.speed * delta;
    if (cloud.x < -cloud.w - 24) {
      cloud.x = world.width + Math.random() * 180;
      cloud.y = 42 + Math.random() * 72;
    }
  });

  for (const obstacle of obstacles) {
    if (collides(player, obstacle)) {
      endGame();
      break;
    }
  }
}

function collides(a, b) {
  const pad = 8;
  return (
    a.x + pad < b.x + b.width &&
    a.x + a.width - pad > b.x &&
    a.y + pad < b.y + b.height &&
    a.y + a.height - pad > b.y
  );
}

function draw() {
  ctx.clearRect(0, 0, world.width, world.height);
  drawSky();
  drawGround();
  clouds.forEach(drawCloud);
  dust.forEach(drawDust);
  obstacles.forEach(drawObstacle);
  drawPlayer();

  if (!running) {
    drawOverlay(gameOver ? "Game Over" : "Ready?", gameOver ? "Press Space or tap to run again" : "Press Space or tap to start");
  }
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, world.height);
  gradient.addColorStop(0, "#0c1f28");
  gradient.addColorStop(1, "#112027");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, world.width, world.height);

  ctx.fillStyle = "#f0c54f";
  ctx.fillRect(world.width - 170, 46, 28, 28);
  ctx.fillStyle = "rgba(240, 197, 79, 0.18)";
  ctx.fillRect(world.width - 178, 38, 44, 44);

  ctx.fillStyle = "rgba(246, 240, 223, 0.58)";
  for (let i = 0; i < 18; i += 1) {
    const x = (i * 83 + 41) % world.width;
    const y = 24 + ((i * 37) % 110);
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawGround() {
  ctx.fillStyle = "#22363b";
  ctx.fillRect(0, world.groundY, world.width, 4);
  ctx.fillStyle = "#16272b";
  ctx.fillRect(0, world.groundY + 4, world.width, world.height - world.groundY);

  ctx.fillStyle = "rgba(246, 240, 223, 0.2)";
  const offset = Math.floor((score * 17) % 44);
  for (let x = -offset; x < world.width; x += 44) {
    ctx.fillRect(x, world.groundY + 22, 18, 3);
  }
}

function drawCloud(cloud) {
  ctx.fillStyle = "rgba(184, 193, 186, 0.16)";
  ctx.fillRect(cloud.x, cloud.y + 12, cloud.w, 12);
  ctx.fillRect(cloud.x + 12, cloud.y, cloud.w * 0.42, 24);
  ctx.fillRect(cloud.x + cloud.w * 0.48, cloud.y + 6, cloud.w * 0.34, 18);
}

function drawDust(puff) {
  ctx.fillStyle = `rgba(246, 240, 223, ${puff.life * 1.6})`;
  ctx.fillRect(puff.x, puff.y, 20, 6);
  ctx.fillRect(puff.x - 18, puff.y + 3, 12, 4);
}

function drawObstacle(obstacle) {
  ctx.fillStyle = obstacle.kind === "tower" ? "#6bd0ba" : "#f06a5f";
  ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
  ctx.fillRect(obstacle.x + 7, obstacle.y + 9, 6, obstacle.height - 16);
  if (obstacle.kind === "tower") {
    ctx.fillRect(obstacle.x + obstacle.width - 14, obstacle.y + 14, 5, obstacle.height - 22);
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(player.scale, player.scale);

  const x = 0;
  const y = 0;
  const stride = player.grounded && Math.floor(score * 6) % 2 === 0 ? 1 : -1;
  const dino = player.blink > 0 ? "#f6f0df" : "#f0c54f";
  const shadow = "#d49b38";
  const dark = "#0b171d";

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.fillRect(x + 8, y + 72, 70, 5);

  ctx.fillStyle = dino;
  ctx.fillRect(x + 22, y + 30, 46, 28);
  ctx.fillRect(x + 52, y + 22, 20, 24);
  ctx.fillRect(x + 64, y + 8, 28, 28);
  ctx.fillRect(x + 86, y + 16, 14, 12);
  ctx.fillRect(x + 16, y + 36, 18, 16);
  ctx.fillRect(x + 6, y + 42, 18, 10);
  ctx.fillRect(x - 4, y + 48, 14, 8);

  ctx.fillStyle = shadow;
  ctx.fillRect(x + 22, y + 52, 46, 6);
  ctx.fillRect(x + 58, y + 38, 10, 5);
  ctx.fillRect(x + 8, y + 48, 18, 4);

  ctx.fillStyle = dino;
  ctx.fillRect(x + 46, y + 48, 11, 22 + stride * 3);
  ctx.fillRect(x + 60, y + 50, 10, 20 - stride * 3);
  ctx.fillRect(x + 38, y + 68 + stride * 3, 22, 8);
  ctx.fillRect(x + 58, y + 67 - stride * 3, 20, 8);

  ctx.fillStyle = shadow;
  ctx.fillRect(x + 50, y + 69 + stride * 3, 12, 4);
  ctx.fillRect(x + 68, y + 68 - stride * 3, 12, 4);

  ctx.fillStyle = dino;
  ctx.fillRect(x + 54, y + 42, 6, 14);
  ctx.fillRect(x + 58, y + 50, 12, 5);

  if (customHeadReady) {
    drawCustomHead(x + 50, y - 62, 76, 106);
    ctx.fillStyle = dino;
    ctx.fillRect(x + 58, y + 32, 18, 26);
    ctx.fillStyle = shadow;
    ctx.fillRect(x + 58, y + 52, 18, 6);
  } else {
    ctx.fillStyle = dino;
    ctx.fillRect(x + 64, y + 8, 28, 28);
    ctx.fillRect(x + 88, y + 18, 13, 10);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 84, y + 15, 5, 5);
    ctx.fillRect(x + 93, y + 27, 6, 3);
    ctx.fillStyle = "#f6f0df";
    ctx.fillRect(x + 90, y + 18, 3, 3);
  }

  ctx.restore();
}

function drawCustomHead(x, y, width, height) {
  const sourceWidth = headImage.naturalWidth || headImage.width;
  const sourceHeight = headImage.naturalHeight || headImage.height;
  const targetRatio = width / height;
  const cropWidth = Math.min(sourceWidth, sourceHeight * targetRatio);
  const sx = Math.max(0, (sourceWidth - cropWidth) / 2 + sourceWidth * 0.04);
  const sy = 0;
  const sw = cropWidth;
  const sh = sourceHeight * 0.9;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height - 28);
  ctx.quadraticCurveTo(x + width / 2, y + height + 10, x, y + height - 28);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(headImage, sx, sy, sw, sh, x, y, width, height);
  ctx.restore();
}

function drawOverlay(title, subtitle) {
  ctx.fillStyle = "rgba(9, 17, 22, 0.62)";
  ctx.fillRect(0, 0, world.width, world.height);
  ctx.fillStyle = "#f6f0df";
  const titleSize = Math.max(28, Math.min(42, world.width * 0.09));
  ctx.font = `700 ${titleSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(title, world.width / 2, world.height * 0.43);
  ctx.fillStyle = "#b8c1ba";
  const subtitleSize = Math.max(14, Math.min(18, world.width * 0.04));
  ctx.font = `500 ${subtitleSize}px system-ui, sans-serif`;
  ctx.fillText(subtitle, world.width / 2, world.height * 0.54);
}

function loop(time) {
  const delta = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;
  update(delta);
  draw();
  animationId = requestAnimationFrame(loop);
}

function toggleSound() {
  soundOn = !soundOn;
  soundButton.textContent = soundOn ? "Sound On" : "Sound Off";
  soundButton.setAttribute("aria-pressed", String(soundOn));
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    jump();
  }
});

canvas.addEventListener("pointerdown", jump);
startButton.addEventListener("click", resetGame);
soundButton.addEventListener("click", toggleSound);
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
resetGame();
running = false;
startButton.textContent = "Start";
cancelAnimationFrame(animationId);
animationId = requestAnimationFrame(loop);
