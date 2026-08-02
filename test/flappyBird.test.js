const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const GAME_PATH = path.join(__dirname, '..', 'flappyBird.js');

const GAME_WIDTH = 288;
const GAME_HEIGHT = 512;
const GROUND_Y = GAME_HEIGHT - 118;
const PIPE_WIDTH = 52;
const PIPE_HEIGHT = 242;
const GAP = 85;
const BIRD_X = 10;
const BIRD_HEIGHT = 26;
const BIRD_START_Y = 150;

const IMAGE_SIZES = {
  'images/bird.png': [38, 26],
  'images/bg.png': [288, 512],
  'images/fg.png': [306, 118],
  'images/pipeNorth.png': [52, 242],
  'images/pipeSouth.png': [52, 378],
};

const savedGlobals = {
  document: global.document,
  Image: global.Image,
  Audio: global.Audio,
  requestAnimationFrame: global.requestAnimationFrame,
  location: global.location,
  random: Math.random,
};

const GAME_GLOBALS = [
  'cvs', 'ctx', 'bird', 'bg', 'fg', 'pipeNorth', 'pipeSouth',
  'gap', 'constant', 'bX', 'bY', 'gravity', 'speed', 'lastTime',
  'score', 'gameOver', 'loopPending', 'fly', 'scor',
  'moveUp', 'pipe', 'endGame', 'restart', 'draw',
];

after(() => {
  GAME_GLOBALS.forEach((k) => { delete global[k]; });
  Object.assign(global, savedGlobals);
});

function loadGame() {
  const ctx = {
    drawImage() {},
    fillText() {},
    measureText(s) { return { width: String(s).length * 12 }; },
  };
  const canvas = { width: GAME_WIDTH, height: GAME_HEIGHT, getContext: () => ctx };
  const listeners = {};
  let rafQueue = [];

  global.document = {
    getElementById: () => canvas,
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  global.Image = class {
    constructor() { this.width = 0; this.height = 0; }
    set src(v) { const s = IMAGE_SIZES[v]; this.width = s[0]; this.height = s[1]; }
  };
  global.Audio = class { play() {} };
  global.requestAnimationFrame = (cb) => { rafQueue.push(cb); };
  global.location = { reload() { throw new Error('location.reload must never be called'); } };
  Math.random = () => 0.5;

  vm.runInThisContext(fs.readFileSync(GAME_PATH, 'utf8'), { filename: 'flappyBird.js' });

  return {
    frame(k) {
      const cbs = rafQueue;
      rafQueue = [];
      cbs.forEach((cb) => cb(k * (1000 / 60)));
      return cbs.length;
    },
    pendingFrames() { return rafQueue.length; },
    keydown(e = {}) { listeners.keydown(Object.assign({ repeat: false }, e)); },
  };
}

test('game boots with a running loop and an initial pipe', () => {
  loadGame();
  assert.strictEqual(loopPending, true);
  assert.strictEqual(pipe.length, 1);
  assert.strictEqual(pipe[0].x, GAME_WIDTH);
  assert.strictEqual(pipe[0].y, 0);
  assert.strictEqual(score, 0);
  assert.strictEqual(gameOver, false);
});

test('pipes scroll left and a new pipe spawns every 163px', () => {
  const g = loadGame();
  const autopilot = () => {
    if (gameOver) return;
    const next = pipe.find((p) => p.x + PIPE_WIDTH > BIRD_X);
    const target = next ? next.y + PIPE_HEIGHT + GAP / 2 : 250;
    if (bY > target) g.keydown();
  };
  for (let k = 1; k <= 164; k++) {
    autopilot();
    assert.ok(g.frame(k) > 0, `loop died at frame ${k}`);
  }
  assert.ok(pipe.length >= 2, 'second pipe should have spawned');
  assert.ok(pipe[0].x <= GAME_WIDTH - 163, `pipe[0] should be at x=125, got ${pipe[0].x}`);
});

test('pipes pass, score increments once per pipe, and off-screen pipes are removed', () => {
  const g = loadGame();
  const autopilot = () => {
    if (gameOver) return;
    const next = pipe.find((p) => p.x + PIPE_WIDTH > BIRD_X);
    const target = next ? next.y + PIPE_HEIGHT + GAP / 2 : 250;
    if (bY > target) g.keydown();
  };
  for (let k = 1; k <= 1500; k++) {
    autopilot();
    assert.ok(g.frame(k) > 0, `loop died at frame ${k}`);
  }
  assert.ok(score >= 7, `expected ~8 scored pipes in 1500 frames, got ${score}`);
  assert.ok(pipe.filter((p) => p.scored).length <= score, 'scored flags must never exceed score');
  assert.ok(pipe.length <= 4, `pipe array must stay bounded, got ${pipe.length}`);
  assert.strictEqual(gameOver, false);
});

test('hitting the ground ends the game and stops the loop', () => {
  const g = loadGame();
  let deadFrame = null;
  for (let k = 1; k <= 600; k++) {
    if (g.frame(k) === 0) { deadFrame = k; break; }
  }
  assert.ok(deadFrame !== null, 'loop should stop after death');
  assert.ok(deadFrame <= 150, `bird with no input should die by frame ~147, got ${deadFrame}`);
  assert.strictEqual(gameOver, true);
  assert.strictEqual(g.pendingFrames(), 0);
});

test('keydown after game over restarts the round', () => {
  const g = loadGame();
  for (let k = 1; k <= 600; k++) {
    if (g.frame(k) === 0) break;
  }
  assert.strictEqual(gameOver, true);
  assert.strictEqual(g.pendingFrames(), 0);
  g.keydown();
  assert.strictEqual(gameOver, false);
  assert.strictEqual(score, 0);
  assert.strictEqual(bY, BIRD_START_Y);
  assert.strictEqual(pipe.length, 1);
  assert.strictEqual(pipe[0].x, GAME_WIDTH);
  assert.strictEqual(g.pendingFrames(), 1);
});

test('restarting during the fall does not double-schedule the loop', () => {
  const g = loadGame();
  const autopilot = () => {
    if (gameOver) return;
    const next = pipe.find((p) => p.x + PIPE_WIDTH > BIRD_X);
    const target = next ? next.y + PIPE_HEIGHT + GAP / 2 + 80 : 250;
    if (bY > target) g.keydown();
  };
  let deathFrame = null;
  for (let k = 1; k <= 600; k++) {
    autopilot();
    g.frame(k);
    if (gameOver) { deathFrame = k; break; }
  }
  assert.ok(deathFrame !== null, 'hovering below the gap should hit a pipe');
  assert.ok(g.pendingFrames() === 1, 'fall animation should have scheduled one frame');
  g.keydown();
  assert.strictEqual(gameOver, false);
  assert.strictEqual(g.pendingFrames(), 1, 'restart must not add a second pending frame');
  const x0 = pipe[0].x;
  for (let k = 1; k <= 10; k++) {
    assert.strictEqual(g.frame(deathFrame + k), 1, 'exactly one draw per frame');
  }
  const moved = x0 - pipe[0].x;
  assert.ok(moved >= 8 && moved <= 11, `pipes should move ~1px/frame after restart, moved ${moved}px`);
});

test('held keys do not repeat jumps or restarts', () => {
  const g = loadGame();
  const yBefore = bY;
  g.keydown({ repeat: true });
  assert.strictEqual(bY, yBefore, 'auto-repeat keydown must not jump');
  for (let k = 1; k <= 600; k++) {
    if (g.frame(k) === 0) break;
  }
  assert.strictEqual(gameOver, true);
  g.keydown({ repeat: true });
  assert.strictEqual(gameOver, true, 'auto-repeat keydown must not restart');
  assert.strictEqual(g.pendingFrames(), 0);
});

test('bird cannot fly above the top of the canvas', () => {
  const g = loadGame();
  for (let k = 1; k <= 60; k++) {
    g.keydown();
    g.frame(k);
  }
  assert.ok(bY >= 0, `bY must be clamped at 0, got ${bY}`);
});
