// Pure game logic: no DOM, no timers. The UI calls step() once per tick.
//
// A mode is a plain object that can hook into the game:
//   init(state)                  set up state.modeState
//   afterMove(state, events)     runs after the snake moves; return a death cause to end the game
//   blockedCells(state)          extra cells food must not spawn on
//   foodValue(state)             points for eating one food (default 1)
//   onEat(state)                 runs after food is eaten
import { createRng } from './rng.js';
import { classic } from './modes/classic.js';

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

const MAX_QUEUED_TURNS = 2;

export const sameCell = (a, b) => a.x === b.x && a.y === b.y;
export const cellKey = (c) => `${c.x},${c.y}`;

export function createGame({ size = 20, seed = Date.now(), mode = classic } = {}) {
  const mid = Math.floor(size / 2);
  const state = {
    size,
    seed,
    rng: createRng(seed),
    tick: 0,
    score: 0,
    over: false,
    won: false,
    deathCause: null,
    snake: [
      { x: mid, y: mid },
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
    ],
    dir: 'right',
    queue: [],
    food: null,
    mode,
    modeState: {},
  };
  mode.init?.(state);
  state.food = spawnFood(state);
  return state;
}

// Buffer a turn. Validated against the last queued direction so quick
// double-taps (e.g. up then left) work, but a 180° reversal never does.
export function queueTurn(state, dir) {
  if (!DIRS[dir] || state.over) return false;
  if (state.queue.length >= MAX_QUEUED_TURNS) return false;
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
  if (dir === last || dir === OPPOSITE[last]) return false;
  state.queue.push(dir);
  return true;
}

export function step(state) {
  const events = { ate: false, died: false };
  if (state.over) return events;

  if (state.queue.length) state.dir = state.queue.shift();
  const d = DIRS[state.dir];
  const head = state.snake[0];
  const next = { x: head.x + d.x, y: head.y + d.y };
  state.tick++;

  if (next.x < 0 || next.y < 0 || next.x >= state.size || next.y >= state.size) {
    return die(state, events, 'wall');
  }

  const eats = state.food && sameCell(next, state.food);
  // The tail moves out of the way this tick unless we are growing.
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (body.some((c) => sameCell(c, next))) return die(state, events, 'self');

  state.snake.unshift(next);
  if (!eats) state.snake.pop();

  if (eats) {
    events.ate = true;
    state.score += state.mode.foodValue?.(state) ?? 1;
    state.mode.onEat?.(state);
  }

  const cause = state.mode.afterMove?.(state, events);
  if (cause) return die(state, events, cause);

  if (eats) {
    state.food = spawnFood(state);
    if (!state.food) {
      state.over = true;
      state.won = true;
    }
  }
  return events;
}

export function spawnFood(state) {
  const taken = new Set(state.snake.map(cellKey));
  for (const c of state.mode.blockedCells?.(state) ?? []) taken.add(cellKey(c));
  const free = [];
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(state.rng() * free.length)];
}

function die(state, events, cause) {
  state.over = true;
  state.deathCause = cause;
  events.died = true;
  return events;
}
