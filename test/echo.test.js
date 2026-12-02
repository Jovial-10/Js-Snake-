import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, queueTurn, spawnFood } from '../src/game/engine.js';
import { createEcho, ghostBodies } from '../src/game/modes/echo.js';

const at = (x, y) => ({ x, y });

function newEchoGame(opts = {}) {
  const mode = createEcho({ interval: 4, grace: 2, maxGhosts: 2, ...opts });
  const g = createGame({ size: 20, seed: 7, mode });
  g.food = at(0, 0); // park food out of the way
  return g;
}

test('echo records a snapshot of the snake every tick', () => {
  const g = newEchoGame();
  step(g);
  step(g);
  assert.equal(g.modeState.history.length, 3); // initial + 2 ticks
  assert.deepEqual(g.modeState.history[2], g.snake);
  // snapshots are copies, not references to the live snake
  assert.notEqual(g.modeState.history[2], g.snake);
});

test('a ghost spawns every interval ticks', () => {
  const g = newEchoGame();
  for (let i = 0; i < 3; i++) step(g);
  assert.equal(ghostBodies(g).length, 0);
  step(g); // tick 4
  assert.equal(ghostBodies(g).length, 1);
});

test('a ghost replays your path from the start, delayed by its birth tick', () => {
  const g = newEchoGame();
  for (let i = 0; i < 4; i++) step(g);
  // At birth the ghost is where you started.
  assert.deepEqual(ghostBodies(g)[0].cells, g.modeState.history[0]);
  step(g);
  step(g);
  // Two ticks later it is where you were at tick 2.
  assert.deepEqual(ghostBodies(g)[0].cells, g.modeState.history[2]);
});

test('ghosts are harmless during their grace period', () => {
  const g = newEchoGame({ grace: 3 });
  for (let i = 0; i < 4; i++) step(g);
  const [ghost] = ghostBodies(g);
  assert.equal(ghost.active, false);
  step(g);
  step(g);
  step(g);
  assert.equal(ghostBodies(g)[0].active, true);
});

test('running into an active ghost ends the game', () => {
  const g = newEchoGame({ grace: 0 });
  // Go right 2, then turn around in a loop back onto the old path.
  step(g);
  step(g);
  queueTurn(g, 'down');
  step(g);
  queueTurn(g, 'left');
  step(g); // tick 4: ghost born at start position (head at mid,mid)
  assert.equal(ghostBodies(g).length, 1);
  // Our head is at (mid+1, mid+1). Ghost now replays history[0] which
  // occupies (mid..mid-2, mid). Moving up puts us at (mid+1, mid) - not ghost.
  // Ghost next tick = history[1] = head (mid+1, mid). Moving up hits it.
  queueTurn(g, 'up');
  step(g);
  assert.equal(g.over, true);
  assert.equal(g.deathCause, 'echo');
});

test('a ghost in its grace period can be passed through', () => {
  const g = newEchoGame({ grace: 5 });
  step(g);
  step(g);
  queueTurn(g, 'down');
  step(g);
  queueTurn(g, 'left');
  step(g);
  queueTurn(g, 'up');
  step(g);
  assert.equal(g.over, false);
});

test('only the newest maxGhosts ghosts are kept', () => {
  const g = newEchoGame({ interval: 2, maxGhosts: 2 });
  for (let i = 0; i < 6; i++) step(g); // ghosts born at 2, 4, 6
  const bodies = ghostBodies(g);
  assert.equal(bodies.length, 2);
  assert.deepEqual(
    g.modeState.ghosts.map((gh) => gh.born),
    [4, 6],
  );
});

test('food never spawns on a ghost', () => {
  const g = newEchoGame({ interval: 1, maxGhosts: 5 });
  for (let i = 0; i < 5; i++) step(g);
  const ghostKeys = new Set(ghostBodies(g).flatMap((b) => b.cells).map((c) => `${c.x},${c.y}`));
  assert.ok(ghostKeys.size > 0);
  for (let i = 0; i < 200; i++) {
    const f = spawnFood(g);
    assert.ok(!ghostKeys.has(`${f.x},${f.y}`));
  }
});

test('food is worth 1 plus the number of active ghosts', () => {
  const g = newEchoGame({ grace: 0 });
  for (let i = 0; i < 4; i++) step(g); // one active ghost
  const h = g.snake[0];
  g.food = at(h.x + 1, h.y);
  step(g);
  assert.equal(g.score, 2);
});
