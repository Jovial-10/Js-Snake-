import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, queueTurn } from '../src/game/engine.js';
import { getMode } from '../src/game/modes/index.js';
import { replayRun, recordTurn, BOARD_SIZE } from '../src/game/replay.js';
import { handleScores, createMemoryStore, cleanName, TOP_N } from '../server/leaderboard.js';

// Play a real game with a simple bot, recording turns the same way the client does.
// The bot heads for the food but never steps straight into a wall or itself.
const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
function botMove(game) {
  const h = game.snake[0];
  const body = new Set(game.snake.slice(0, -1).map((c) => `${c.x},${c.y}`));
  const safe = (d) => {
    const x = h.x + DELTA[d][0];
    const y = h.y + DELTA[d][1];
    return x >= 0 && y >= 0 && x < game.size && y < game.size && !body.has(`${x},${y}`);
  };
  const prefs = [];
  if (game.food.x > h.x) prefs.push('right');
  if (game.food.x < h.x) prefs.push('left');
  if (game.food.y > h.y) prefs.push('down');
  if (game.food.y < h.y) prefs.push('up');
  return [...prefs, game.dir, 'up', 'down', 'left', 'right'].find((d) => d !== OPP[game.dir] && safe(d)) ?? game.dir;
}

function playRun(modeId, seed, { maxTicks = 3000 } = {}) {
  const game = createGame({ size: BOARD_SIZE, seed, mode: getMode(modeId) });
  const turns = [];
  while (!game.over) {
    // After maxTicks, stop steering so the snake runs into a wall.
    if (game.tick < maxTicks) {
      const d = botMove(game);
      if (d !== game.dir) queueTurn(game, d);
    }
    const prev = game.dir;
    step(game);
    recordTurn(turns, game, prev);
  }
  return { mode: modeId, speed: 'medium', seed, turns, ticks: game.tick, score: game.score };
}

const post = (body) =>
  new Request('http://x/api/scores', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const get = () => new Request('http://x/api/scores');

let idCounter = 0;
const opts = { now: () => new Date('2026-12-02T12:00:00Z'), makeId: () => `id${++idCounter}` };

test('replaying a recorded run reproduces the exact score, in every mode', () => {
  for (const mode of ['classic', 'echo', 'shift']) {
    for (const seed of [1, 42, 1764700000000]) {
      const run = playRun(mode, seed);
      const r = replayRun(run);
      assert.equal(r.ok, true, `${mode}/${seed}: ${r.error}`);
      assert.equal(r.score, run.score);
      assert.equal(r.ticks, run.ticks);
    }
  }
});

test('replay rejects tampered runs', () => {
  const run = playRun('classic', 7);
  assert.equal(replayRun({ ...run, ticks: run.ticks + 5 }).ok, false, 'claims to last longer');
  assert.equal(replayRun({ ...run, ticks: run.ticks - 1 }).ok, false, 'ends before the crash');
  assert.equal(replayRun({ ...run, mode: 'nope' }).ok, false);
  assert.equal(replayRun({ ...run, seed: 'abc' }).ok, false);
  // A 180-degree turn is illegal.
  const g = createGame({ size: BOARD_SIZE, seed: 7, mode: getMode('classic') });
  assert.equal(g.dir, 'right');
  assert.equal(replayRun({ mode: 'classic', seed: 7, turns: [[1, 'left']], ticks: 15 }).ok, false);
});

test('cleanName trims, limits length and characters, and blocks slurs', () => {
  assert.deepEqual(cleanName('  Ada   L  '), { ok: true, name: 'Ada L' });
  assert.equal(cleanName('a').ok, false);
  assert.equal(cleanName('x'.repeat(17)).ok, false);
  assert.equal(cleanName('<script>').ok, false);
  assert.equal(cleanName('sh1t head').ok, false);
  assert.equal(cleanName('José_99').ok, true);
  assert.equal(cleanName(42).ok, false);
});

test('GET returns an empty board for every mode at first', async () => {
  const res = await handleScores(get(), createMemoryStore(), opts);
  assert.equal(res.status, 200);
  const body = await res.json();
  const empty = { slow: [], medium: [], fast: [] };
  assert.deepEqual(body.boards, { classic: empty, echo: empty, shift: empty });
});

test('POST a verified run puts it on the board', async () => {
  const store = createMemoryStore();
  const run = playRun('echo', 99);
  assert.ok(run.score > 0);
  const res = await handleScores(post({ ...run, name: 'Ada' }), store, opts);
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.rank, 1);
  assert.equal(body.entries[0].name, 'Ada');
  assert.equal(body.entries[0].score, run.score);
  assert.equal(body.entries[0].seed, undefined, 'seed is not exposed');

  const boards = (await (await handleScores(get(), store, opts)).json()).boards;
  assert.equal(boards.echo.medium.length, 1);
  assert.equal(boards.echo.fast.length, 0);
  assert.equal(boards.classic.medium.length, 0);
});

test('POST with a faked score is rejected', async () => {
  const run = playRun('classic', 5);
  const res = await handleScores(post({ ...run, score: run.score + 50, name: 'Cheater' }), createMemoryStore(), opts);
  assert.equal(res.status, 422);
});

test('the same run cannot be submitted twice', async () => {
  const store = createMemoryStore();
  const run = playRun('classic', 11);
  assert.equal((await handleScores(post({ ...run, name: 'Ada' }), store, opts)).status, 201);
  assert.equal((await handleScores(post({ ...run, name: 'Bob' }), store, opts)).status, 409);
});

test('only the top 10 are kept, best first', async () => {
  const store = createMemoryStore();
  const runs = [];
  for (let seed = 1; runs.length < TOP_N + 3 && seed < 200; seed++) {
    const run = playRun('classic', seed, { maxTicks: 400 });
    if (run.score > 0) runs.push(run);
  }
  for (const run of runs) await handleScores(post({ ...run, name: `P${run.seed}` }), store, opts);
  const board = (await (await handleScores(get(), store, opts)).json()).boards.classic.medium;
  assert.equal(board.length, TOP_N);
  for (let i = 1; i < board.length; i++) assert.ok(board[i - 1].score >= board[i].score);
  const expectedLowest = runs.map((r) => r.score).sort((a, b) => b - a)[TOP_N - 1];
  assert.equal(board.at(-1).score, expectedLowest);
});

test('bad requests get clear errors', async () => {
  const store = createMemoryStore();
  assert.equal((await handleScores(new Request('http://x', { method: 'DELETE' }), store)).status, 405);
  assert.equal((await handleScores(new Request('http://x', { method: 'POST', body: '{nope' }), store)).status, 400);
  const run = playRun('classic', 3);
  const res = await handleScores(post({ ...run, name: '!' }), store);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).field, 'name');
});

test('concurrent writes do not lose entries (compare-and-set retry)', async () => {
  const store = createMemoryStore();
  const runs = [];
  for (let seed = 300; runs.length < 4; seed++) {
    const run = playRun('shift', seed, { maxTicks: 300 });
    if (run.score > 0) runs.push(run);
  }
  await Promise.all(runs.map((run, i) => handleScores(post({ ...run, name: `Racer ${i}` }), store, opts)));
  const board = (await (await handleScores(get(), store, opts)).json()).boards.shift.medium;
  assert.equal(board.length, 4);
});

test('each speed has its own board', async () => {
  const store = createMemoryStore();
  const fast = playRun('classic', 21);
  const slow = playRun('classic', 22);
  await handleScores(post({ ...fast, speed: 'fast', name: 'Quick' }), store, opts);
  await handleScores(post({ ...slow, speed: 'slow', name: 'Steady' }), store, opts);
  const { classic } = (await (await handleScores(get(), store, opts)).json()).boards;
  assert.deepEqual(classic.fast.map((e) => e.name), ['Quick']);
  assert.deepEqual(classic.slow.map((e) => e.name), ['Steady']);
  assert.equal(classic.medium.length, 0);
});

test('a run cannot be sent again under a different speed', async () => {
  const store = createMemoryStore();
  const run = playRun('echo', 31);
  assert.equal((await handleScores(post({ ...run, speed: 'slow', name: 'Ada' }), store, opts)).status, 201);
  assert.equal((await handleScores(post({ ...run, speed: 'fast', name: 'Ada' }), store, opts)).status, 409);
});

test('an unknown speed is rejected', async () => {
  const run = playRun('classic', 41);
  assert.equal((await handleScores(post({ ...run, speed: 'warp', name: 'Ada' }), createMemoryStore(), opts)).status, 400);
});
