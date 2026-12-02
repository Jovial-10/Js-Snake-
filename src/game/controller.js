// Runs one game on a canvas: the fixed-step loop, effects, sound, best scores.
// It knows nothing about React; it reports a small `ui` snapshot through
// onChange whenever something the HUD shows has changed.
import { createGame, step, queueTurn } from './engine.js';
import { ghostBodies } from './modes/echo.js';
import { createRenderer, PALETTE } from './render.js';
import { sound } from './sound.js';
import { load, save } from './storage.js';

export const BOARD_SIZE = 20;
export const TICK_MS = 125; // 8 moves a second, so Echo's 80-tick gap is 10s

export function createController(canvas, { onChange }) {
  const renderer = createRenderer(canvas);
  let mode = null;
  let game = null;
  let phase = 'ready'; // 'ready' | 'playing' | 'paused' | 'over'
  let prevSnake = null;
  let acc = 0;
  let last = 0;
  let deathAt = 0;
  let isNewBest = false;
  let raf = 0;

  const bestKey = () => `best:${mode.id}`;

  function ui() {
    const ghosts = mode.id === 'echo' ? ghostBodies(game) : [];
    return {
      phase,
      modeId: mode.id,
      score: game.score,
      best: load(bestKey(), 0),
      isNewBest,
      length: game.snake.length,
      won: game.won,
      deathCause: game.deathCause,
      // Echo
      echoProgress: mode.id === 'echo' ? (game.tick % mode.config.interval) / mode.config.interval : 0,
      ghosts: ghosts.length,
      activeGhosts: ghosts.filter((g) => g.active).length,
      // Shift
      turns: mode.id === 'shift' ? game.modeState.turns : 0,
    };
  }

  const emit = () => onChange(ui());

  function setMode(next) {
    mode = next;
    reset();
  }

  function reset() {
    game = createGame({ size: BOARD_SIZE, seed: Date.now(), mode });
    phase = 'ready';
    prevSnake = null;
    deathAt = 0;
    isNewBest = false;
    renderer.clearEffects();
    emit();
  }

  function start() {
    if (phase === 'over') reset();
    if (phase === 'ready') sound.start();
    if (phase !== 'paused') acc = 0; // resuming keeps the half-finished step
    phase = 'playing';
    last = performance.now();
    emit();
  }

  function pause() {
    if (phase !== 'playing') return;
    phase = 'paused';
    emit();
  }

  // Space / tap / button: start, pause, resume or restart, whichever fits.
  function primary() {
    if (phase === 'playing') pause();
    else start();
  }

  // Arrows start or resume a game, but never restart one: right after a crash
  // you are probably still mashing keys, and that shouldn't skip the score.
  function turn(dir) {
    if (phase === 'over') return;
    if (phase !== 'playing') start();
    queueTurn(game, dir);
  }

  function tick() {
    prevSnake = game.snake.map((c) => ({ ...c }));
    const head = game.snake[0];
    const ateAt = game.food;
    const ev = step(game);

    if (ev.ate) {
      renderer.burst(ateAt, PALETTE.food);
      sound.eat(game.score);
      if (mode.id === 'shift') sound.shift();
    }
    if (mode.id === 'echo' && !ev.died && game.tick % mode.config.interval === 0) {
      // A ghost was just born at the starting cell.
      const color = PALETTE.ghosts[(game.tick / mode.config.interval) % PALETTE.ghosts.length];
      renderer.ripple(game.modeState.history[0][0], color);
      sound.echo();
    }
    if (ev.died) {
      phase = 'over';
      deathAt = performance.now();
      prevSnake = null;
      renderer.burst(head, PALETTE.danger, 22);
      sound.die();
      const best = load(bestKey(), 0);
      isNewBest = game.score > best;
      if (isNewBest) save(bestKey(), game.score);
    } else if (game.over && game.won) {
      phase = 'over';
      isNewBest = game.score > load(bestKey(), 0);
      if (isNewBest) save(bestKey(), game.score);
    }
    emit();
  }

  function frame(now) {
    // Schedule first, so one bad frame can never stop the loop.
    raf = requestAnimationFrame(frame);
    if (phase === 'playing') {
      acc += now - last;
      last = now;
      acc = Math.min(acc, TICK_MS * 3); // don't fast-forward after a hitch
      while (acc >= TICK_MS && phase === 'playing') {
        acc -= TICK_MS;
        tick();
      }
    }
    const alpha = phase === 'playing' || phase === 'paused' ? acc / TICK_MS : 1;
    renderer.draw(game, { alpha, prevSnake: phase === 'over' ? null : prevSnake, now, deathAt });
  }

  function run() {
    raf = requestAnimationFrame(frame);
  }

  function destroy() {
    cancelAnimationFrame(raf);
  }

  return {
    setMode,
    start,
    pause,
    primary,
    turn,
    resize: renderer.resize,
    run,
    destroy,
    get game() {
      return game;
    },
  };
}
