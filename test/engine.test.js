import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, queueTurn } from '../src/game/engine.js';
import { createRng } from '../src/game/rng.js';

const at = (x, y) => ({ x, y });

test('rng is deterministic for a seed', () => {
  const a = createRng(42);
  const b = createRng(42);
  const seqA = Array.from({ length: 5 }, () => a());
  const seqB = Array.from({ length: 5 }, () => b());
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((n) => n >= 0 && n < 1));
});

test('new game: snake of length 3 heading right, food not on snake', () => {
  const g = createGame({ size: 20, seed: 1 });
  assert.equal(g.snake.length, 3);
  assert.equal(g.dir, 'right');
  assert.equal(g.score, 0);
  assert.ok(g.food);
  assert.ok(!g.snake.some((c) => c.x === g.food.x && c.y === g.food.y));
});

test('step moves the snake one cell and keeps its length', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.food = at(0, 0);
  const head = { ...g.snake[0] };
  step(g);
  assert.deepEqual(g.snake[0], at(head.x + 1, head.y));
  assert.equal(g.snake.length, 3);
  assert.equal(g.tick, 1);
});

test('eating food grows the snake, scores, and respawns food', () => {
  const g = createGame({ size: 20, seed: 1 });
  const h = g.snake[0];
  g.food = at(h.x + 1, h.y);
  const ev = step(g);
  assert.equal(g.snake.length, 4);
  assert.equal(g.score, 1);
  assert.ok(ev.ate);
  assert.ok(!g.snake.some((c) => c.x === g.food.x && c.y === g.food.y));
});

test('hitting a wall ends the game', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.food = at(0, 0);
  for (let i = 0; i < 30 && !g.over; i++) step(g);
  assert.equal(g.over, true);
  assert.equal(g.deathCause, 'wall');
});

test('running into yourself ends the game', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.food = at(0, 0);
  g.snake = [at(5, 5), at(4, 5), at(4, 6), at(5, 6), at(6, 6)];
  g.dir = 'right';
  queueTurn(g, 'down'); // into (5,6), which is body
  step(g);
  assert.equal(g.over, true);
  assert.equal(g.deathCause, 'self');
});

test('moving into the cell the tail is leaving is allowed', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.food = at(0, 0);
  g.snake = [at(5, 5), at(5, 6), at(6, 6), at(6, 5)];
  g.dir = 'up';
  queueTurn(g, 'right'); // (6,5) is the tail, which moves away this tick
  step(g);
  assert.equal(g.over, false);
});

test('cannot reverse directly into yourself', () => {
  const g = createGame({ size: 20, seed: 1 });
  assert.equal(queueTurn(g, 'left'), false);
  assert.equal(g.queue.length, 0);
});

test('turn buffer: quick up-then-left is applied over two ticks', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.food = at(0, 0);
  assert.equal(queueTurn(g, 'up'), true);
  assert.equal(queueTurn(g, 'left'), true); // valid relative to queued 'up'
  step(g);
  assert.equal(g.dir, 'up');
  step(g);
  assert.equal(g.dir, 'left');
});

test('turn buffer holds at most two turns', () => {
  const g = createGame({ size: 20, seed: 1 });
  queueTurn(g, 'up');
  queueTurn(g, 'left');
  assert.equal(queueTurn(g, 'down'), false);
});

test('steps after game over do nothing', () => {
  const g = createGame({ size: 20, seed: 1 });
  g.over = true;
  const before = JSON.stringify(g.snake);
  step(g);
  assert.equal(JSON.stringify(g.snake), before);
});

test('filling the board is a win', () => {
  const g = createGame({ size: 2, seed: 1 });
  g.snake = [at(0, 0), at(0, 1), at(1, 1)];
  g.dir = 'up';
  g.queue = [];
  g.food = at(1, 0);
  queueTurn(g, 'right');
  step(g);
  assert.equal(g.over, true);
  assert.equal(g.won, true);
});
