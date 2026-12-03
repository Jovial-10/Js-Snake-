// Recording and replaying runs. The game is deterministic given its seed, so
// a run is fully described by { mode, seed, turns, ticks }. The server replays
// that to work out the real score, instead of trusting the number it is sent.
import { createGame, step, OPPOSITE, DIRS } from './engine.js';
import { getMode } from './modes/index.js';

export const BOARD_SIZE = 20;
export const MAX_TICKS = 8 * 60 * 45; // 45 minutes of play

// Call after each step. Records [tick, dir] whenever the heading changed.
export function recordTurn(turns, game, prevDir) {
  if (game.dir !== prevDir) turns.push([game.tick, game.dir]);
}

export function replayRun({ mode: modeId, seed, turns, ticks }) {
  const mode = getMode(modeId);
  if (mode.id !== modeId) return { ok: false, error: 'unknown mode' };
  if (!Number.isSafeInteger(seed)) return { ok: false, error: 'bad seed' };
  if (!Number.isInteger(ticks) || ticks < 1 || ticks > MAX_TICKS) return { ok: false, error: 'bad length' };
  if (!Array.isArray(turns) || turns.length > ticks) return { ok: false, error: 'bad turns' };

  const game = createGame({ size: BOARD_SIZE, seed, mode });
  let next = 0;
  let lastTurnTick = 0;
  while (!game.over && game.tick < ticks) {
    const t = game.tick + 1;
    const turn = turns[next];
    if (turn && turn[0] === t) {
      const [, dir] = turn;
      // Same rules as the keyboard: a real turn, never a 180.
      if (!DIRS[dir] || dir === game.dir || dir === OPPOSITE[game.dir]) return { ok: false, error: 'illegal turn' };
      game.queue = [dir];
      next++;
      lastTurnTick = t;
    } else if (turn && (!Array.isArray(turn) || !Number.isInteger(turn[0]) || turn[0] <= lastTurnTick)) {
      return { ok: false, error: 'bad turns' };
    }
    step(game);
  }

  if (next !== turns.length) return { ok: false, error: 'turns after the end' };
  if (!game.over || game.tick !== ticks) return { ok: false, error: 'run did not end there' };
  return { ok: true, score: game.score, ticks: game.tick, won: game.won, deathCause: game.deathCause };
}
