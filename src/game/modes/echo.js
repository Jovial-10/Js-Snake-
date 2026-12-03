// Echo: every `interval` ticks a ghost appears at your starting position and
// replays your exact run from the beginning. Hitting an active ghost kills you.
// Each active ghost adds +1 to every food you eat, so surviving the crowd pays.
import { sameCell } from '../engine.js';

export function createEcho({ interval = 80, grace = 8, maxGhosts = 4 } = {}) {
  return {
    id: 'echo',
    name: 'Echo',
    tagline: 'Race your own past.',
    accent: '#9aa8ff',
    rules: [
      'Every 80 moves, a ghost replays your run from the start. The ring shows when.',
      'Touching a solid ghost ends the game.',
      'Each ghost on the board adds +1 to every orb.',
    ],
    config: { interval, grace, maxGhosts },

    init(state) {
      state.modeState = {
        history: [snapshot(state.snake)],
        ghosts: [],
      };
    },

    afterMove(state) {
      const ms = state.modeState;
      ms.history.push(snapshot(state.snake));

      if (state.tick % interval === 0) {
        ms.ghosts.push({ born: state.tick });
        if (ms.ghosts.length > maxGhosts) ms.ghosts.shift();
      }

      const head = state.snake[0];
      for (const ghost of ghostBodies(state)) {
        if (ghost.active && ghost.cells.some((c) => sameCell(c, head))) return 'echo';
      }
      return null;
    },

    blockedCells(state) {
      return ghostBodies(state).flatMap((g) => g.cells);
    },

    foodValue(state) {
      return 1 + ghostBodies(state).filter((g) => g.active).length;
    },
  };
}

export const echo = createEcho();

// Where each ghost is right now. `age` lets the renderer fade ghosts in.
export function ghostBodies(state) {
  const { history, ghosts } = state.modeState;
  if (!ghosts) return [];
  const { grace } = state.mode.config;
  return ghosts.map((g) => {
    const age = state.tick - g.born;
    return { born: g.born, age, active: age >= grace, cells: history[age] };
  });
}

const snapshot = (snake) => snake.map((c) => ({ x: c.x, y: c.y }));
