import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEEDS, getSpeed, isSpeed, DEFAULT_SPEED } from '../src/game/speeds.js';

test('three speeds, each faster than the last', () => {
  assert.deepEqual(SPEEDS.map((s) => s.id), ['slow', 'medium', 'fast']);
  assert.ok(SPEEDS[0].tickMs > SPEEDS[1].tickMs && SPEEDS[1].tickMs > SPEEDS[2].tickMs);
});

test('medium keeps the original pace of 8 moves a second', () => {
  assert.equal(getSpeed('medium').tickMs, 125);
  assert.equal(DEFAULT_SPEED, 'medium');
});

test('unknown speeds fall back to medium', () => {
  assert.equal(getSpeed('warp').id, 'medium');
  assert.equal(getSpeed(undefined).id, 'medium');
  assert.equal(isSpeed('fast'), true);
  assert.equal(isSpeed('warp'), false);
});
