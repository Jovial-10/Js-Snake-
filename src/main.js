// Browser glue: game loop, input, mode toggle, overlay, best scores.
import { createGame, step, queueTurn } from './engine.js';
import { MODES, getMode } from './modes/index.js';
import { createRenderer } from './render.js';

const BOARD_SIZE = 20;
const TICK_MS = 125; // 8 moves/sec, so Echo's 80-tick interval is 10 seconds

const $ = (id) => document.getElementById(id);
const els = {
  modes: $('modes'),
  tagline: $('tagline'),
  score: $('score'),
  best: $('best'),
  echoMeter: $('echo-meter'),
  stage: $('stage'),
  board: $('board'),
  canvas: $('canvas'),
  overlay: $('overlay'),
  overlayTitle: $('overlay-title'),
  overlayText: $('overlay-text'),
  overlayHint: $('overlay-hint'),
};

const renderer = createRenderer(els.canvas);
let mode = getMode(loadSetting('mode'));
let game;
let phase; // 'ready' | 'playing' | 'paused' | 'over'
let lastTick = 0;
let accumulator = 0;

// ---------- Mode toggle ----------
MODES.forEach((m, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = m.name;
  btn.dataset.mode = m.id;
  btn.title = `${m.name} (${i + 1})`;
  btn.addEventListener('click', () => {
    selectMode(m.id);
    btn.blur(); // keep Space from re-clicking the button
  });
  els.modes.appendChild(btn);
});

function selectMode(id) {
  mode = getMode(id);
  saveSetting('mode', mode.id);
  document.body.dataset.mode = mode.id;
  els.tagline.textContent = mode.tagline;
  for (const btn of els.modes.children) {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode.id));
  }
  reset();
}

// ---------- Game lifecycle ----------
function reset() {
  game = createGame({ size: BOARD_SIZE, seed: Date.now(), mode });
  phase = 'ready';
  setRotation(0, false);
  showOverlay(mode.name, mode.tagline, 'Press <kbd>Space</kbd> or tap to start');
  updateHud();
}

function start() {
  phase = 'playing';
  accumulator = 0;
  lastTick = performance.now();
  hideOverlay();
}

function pause() {
  if (phase !== 'playing') return;
  phase = 'paused';
  showOverlay('Paused', '', 'Press <kbd>Space</kbd> or tap to resume');
}

function gameOver() {
  phase = 'over';
  const best = Math.max(game.score, getBest());
  const isNewBest = game.score > getBest();
  setBest(best);
  const title = game.won ? 'You filled the board!' : deathMessage(game.deathCause);
  const text = `Score ${game.score}${isNewBest ? ' — new best!' : ''}`;
  showOverlay(title, text, 'Press <kbd>Space</kbd> or tap to play again', !game.won);
  updateHud();
}

function deathMessage(cause) {
  return (
    {
      wall: 'You hit the wall',
      self: 'You bit yourself',
      echo: 'Your past caught up',
    }[cause] ?? 'Game over'
  );
}

function primaryAction() {
  if (phase === 'ready' || phase === 'paused') start();
  else if (phase === 'playing') pause();
  else if (phase === 'over') {
    reset();
    start();
  }
}

// ---------- Loop ----------
function frame(now) {
  if (phase === 'playing') {
    accumulator += now - lastTick;
    lastTick = now;
    // Cap catch-up so a background tab doesn't fast-forward the game.
    accumulator = Math.min(accumulator, TICK_MS * 3);
    while (accumulator >= TICK_MS && phase === 'playing') {
      accumulator -= TICK_MS;
      const ev = step(game);
      if (ev.ate) {
        updateHud();
        if (mode.id === 'shift') setRotation(game.modeState.turns, true);
      }
      if (game.over) gameOver();
    }
    updateEchoMeter();
  }
  renderer.draw(game, now);
  requestAnimationFrame(frame);
}

// ---------- HUD / overlay ----------
function updateHud() {
  els.score.textContent = game.score;
  els.best.textContent = getBest();
  updateEchoMeter();
}

function updateEchoMeter() {
  if (mode.id !== 'echo') return;
  const { interval } = mode.config;
  els.echoMeter.style.width = `${((game.tick % interval) / interval) * 100}%`;
}

function setRotation(turns, animate) {
  els.board.style.transition = animate ? '' : 'none';
  els.board.style.transform = `rotate(${turns * 90}deg)`;
}

function showOverlay(title, text, hint, dead = false) {
  els.overlayTitle.textContent = title;
  els.overlayText.textContent = text;
  els.overlayText.hidden = !text;
  els.overlayHint.innerHTML = hint;
  els.overlay.classList.toggle('dead', dead);
  els.overlay.hidden = false;
}

function hideOverlay() {
  els.overlay.hidden = true;
}

// ---------- Input ----------
const KEY_DIRS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const dir = KEY_DIRS[e.key];
  if (dir) {
    e.preventDefault();
    if (phase === 'ready') start();
    if (phase === 'playing') queueTurn(game, dir);
    return;
  }
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    primaryAction();
    return;
  }
  if (e.key === 'Escape' || e.key === 'p') {
    pause();
    return;
  }
  const n = Number(e.key);
  if (n >= 1 && n <= MODES.length) selectMode(MODES[n - 1].id);
});

// Swipe on the board to turn; tap to start/pause.
let touchStart = null;
els.stage.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
els.stage.addEventListener('touchend', (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
    e.preventDefault(); // suppress the synthetic click
    primaryAction();
    return;
  }
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  if (phase === 'ready') start();
  if (phase === 'playing') queueTurn(game, dir);
});
els.overlay.addEventListener('click', primaryAction);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// ---------- Canvas sizing ----------
function fitCanvas() {
  renderer.resize(els.stage.clientWidth);
}
new ResizeObserver(fitCanvas).observe(els.stage);

// ---------- Storage ----------
function getBest() {
  return Number(loadSetting(`best:${mode.id}`)) || 0;
}
function setBest(v) {
  saveSetting(`best:${mode.id}`, String(v));
}
function loadSetting(key) {
  try {
    return localStorage.getItem(`echo-snake:${key}`);
  } catch {
    return null;
  }
}
function saveSetting(key, value) {
  try {
    localStorage.setItem(`echo-snake:${key}`, value);
  } catch {
    /* storage unavailable (private mode); scores just won't persist */
  }
}

// ---------- Boot ----------
// ?debug exposes the live game for console poking and automated browser checks.
if (new URLSearchParams(location.search).has('debug')) window.snake = { get game() { return game; } };
selectMode(mode.id);
fitCanvas();
requestAnimationFrame(frame);
