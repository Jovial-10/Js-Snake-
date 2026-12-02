import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyPath } from '../src/game/render.js';

const at = (x, y) => ({ x, y });
// Snake moved right one cell: prev [3,2,1] -> cur [4,3,2] on row 0.
const prev = [at(3, 0), at(2, 0), at(1, 0)];
const cur = [at(4, 0), at(3, 0), at(2, 0)];

test('halfway between ticks, the head and tail are half a cell along', () => {
  const p = bodyPath(cur, prev, 0.5);
  assert.deepEqual(p[0], at(3.5, 0));
  assert.deepEqual(p.at(-1), at(1.5, 0));
});

test('at the start of a tick the snake looks like it did last tick', () => {
  const p = bodyPath(cur, prev, 0);
  assert.deepEqual(p[0], prev[0]);
  assert.deepEqual(p.at(-1), prev.at(-1));
});

test('at the end of a tick (or with no previous frame) it is the current snake', () => {
  assert.deepEqual(bodyPath(cur, prev, 1), cur);
  assert.deepEqual(bodyPath(cur, null, 0.3), cur);
});

test('a turn keeps the corner cell in the path, so the body bends instead of cutting across', () => {
  const p2 = [at(3, 0), at(2, 0), at(1, 0)];
  const c2 = [at(3, 1), at(3, 0), at(2, 0)]; // turned down
  const p = bodyPath(c2, p2, 0.5);
  assert.deepEqual(p[0], at(3, 0.5));
  assert.deepEqual(p[1], at(3, 0)); // corner
});

test('right after growing, the tail stays put', () => {
  const grown = [at(4, 0), at(3, 0), at(2, 0), at(1, 0)];
  const p = bodyPath(grown, prev, 0.5);
  assert.deepEqual(p.at(-1), at(1, 0));
});

test('food pop-in never produces a negative size (regression: canvas threw IndexSizeError)', async () => {
  const { easeOutBack } = await import('../src/game/render.js');
  for (let t = 0; t <= 1; t += 0.001) assert.ok(easeOutBack(t) >= 0, `t=${t}`);
  assert.equal(easeOutBack(0), 0);
});
