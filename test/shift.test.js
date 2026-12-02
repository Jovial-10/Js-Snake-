import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/game/engine.js';
import { shift } from '../src/game/modes/shift.js';
import { MODES, getMode } from '../src/game/modes/index.js';

const at = (x, y) => ({ x, y });

test('shift starts unrotated', () => {
  const g = createGame({ size: 20, seed: 3, mode: shift });
  assert.equal(g.modeState.turns, 0);
});

test('shift rotates the board a quarter turn each time you eat', () => {
  const g = createGame({ size: 20, seed: 3, mode: shift });
  const h = g.snake[0];
  g.food = at(h.x + 1, h.y);
  step(g);
  assert.equal(g.modeState.turns, 1);
  const h2 = g.snake[0];
  g.food = at(h2.x + 1, h2.y);
  step(g);
  assert.equal(g.modeState.turns, 2);
});

test('shift does not rotate when you just move', () => {
  const g = createGame({ size: 20, seed: 3, mode: shift });
  g.food = at(0, 0);
  step(g);
  step(g);
  assert.equal(g.modeState.turns, 0);
});

test('keys stay tied to the board: "up" moves toward row 0 even when rotated', () => {
  const g = createGame({ size: 20, seed: 3, mode: shift });
  g.modeState.turns = 1;
  g.food = at(0, 0);
  g.queue = ['up'];
  const h = { ...g.snake[0] };
  step(g);
  assert.deepEqual(g.snake[0], at(h.x, h.y - 1));
});

test('mode registry lists classic, echo, shift and finds them by id', () => {
  assert.deepEqual(
    MODES.map((m) => m.id),
    ['classic', 'echo', 'shift'],
  );
  assert.equal(getMode('echo').id, 'echo');
  assert.equal(getMode('nope').id, 'classic');
});

test('every mode can play a full game without crashing', () => {
  for (const mode of MODES) {
    const g = createGame({ size: 12, seed: 99, mode });
    const dirs = ['up', 'right', 'down', 'left'];
    let i = 0;
    while (!g.over && g.tick < 5000) {
      // Steer toward food when possible, otherwise turn occasionally.
      const h = g.snake[0];
      const want = g.food.x > h.x ? 'right' : g.food.x < h.x ? 'left' : g.food.y > h.y ? 'down' : 'up';
      g.queue = [];
      if (g.tick % 7 === 0) g.queue.push(dirs[i++ % 4]);
      else if (want !== g.dir) g.queue.push(want);
      step(g);
    }
    assert.ok(g.over || g.tick === 5000, `${mode.id} ended`);
  }
});
