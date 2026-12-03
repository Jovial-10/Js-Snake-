import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SKIN, PATTERNS, SNAKE_COLORS, normalizeSkin, segmentStyle, headColor, mix } from '../src/game/skins.js';

test('normalizeSkin keeps valid skins and repairs bad ones', () => {
  assert.deepEqual(normalizeSkin({ color: 'sky', pattern: 'stripes' }), { color: 'sky', pattern: 'stripes' });
  assert.deepEqual(normalizeSkin({ color: 'nope', pattern: 'stripes' }), { color: DEFAULT_SKIN.color, pattern: 'stripes' });
  assert.deepEqual(normalizeSkin(null), DEFAULT_SKIN);
  assert.deepEqual(normalizeSkin('garbage'), DEFAULT_SKIN);
});

test('every color + pattern gives a drawable color for every segment', () => {
  for (const c of SNAKE_COLORS) {
    for (const p of PATTERNS) {
      const skin = { color: c.id, pattern: p.id };
      assert.match(headColor(skin), /^#[0-9a-f]{6}$/);
      for (let i = 1; i < 40; i++) {
        const { fill, accent } = segmentStyle(skin, i, 40);
        assert.ok(/^#[0-9a-f]{6}$/.test(fill) || /^hsl\(/.test(fill), `${c.id}/${p.id} #${i}: ${fill}`);
        assert.ok(accent === null || /^#[0-9a-f]{6}$/.test(accent));
      }
    }
  }
});

test('stripes alternate every two segments', () => {
  const skin = { color: 'mint', pattern: 'stripes' };
  const fills = [1, 2, 3, 4, 5, 6].map((i) => segmentStyle(skin, i, 10).fill);
  assert.equal(fills[0], fills[1]);
  assert.notEqual(fills[1], fills[2]);
  assert.equal(fills[2], fills[3]);
  assert.equal(fills[0], fills[4]);
});

test('fade gets darker toward the tail', () => {
  const skin = { color: 'mint', pattern: 'fade' };
  const brightness = (hex) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
  assert.ok(brightness(segmentStyle(skin, 1, 10).fill) > brightness(segmentStyle(skin, 9, 10).fill));
});

test('mix blends hex colors', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#ff0000', '#0000ff', 0), '#ff0000');
});
