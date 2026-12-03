// Leaderboard API, independent of where it runs. `store` is anything with
// Netlify Blobs' getWithMetadata/setJSON shape: the real Blobs store on
// Netlify, or an in-memory one in dev and tests.
//
//   GET  /api/scores  -> { boards: { classic: { slow: [...], medium: [...], fast: [...] }, echo: {...}, shift: {...} } }
//   POST /api/scores  { mode, speed, name, seed, turns, ticks, score }
//                     -> { rank, id, entries }   (rank is null if not top 10)
//
// Each mode + speed pair is its own top-10 list, stored under "mode:speed".
import { replayRun } from '../src/game/replay.js';
import { MODES } from '../src/game/modes/index.js';
import { SPEEDS, isSpeed } from '../src/game/speeds.js';

const boardKey = (mode, speed) => `${mode}:${speed}`;

export const TOP_N = 10;
const MAX_BODY_BYTES = 256 * 1024;
const WRITE_RETRIES = 5;

// A short list is enough to stop the obvious stuff on a game leaderboard.
const BLOCKED = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'whore', 'slut', 'retard', 'kike', 'chink', 'spic'];

export function cleanName(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'Name is required.' };
  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 16) return { ok: false, error: 'Use 2 to 16 characters.' };
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(name)) return { ok: false, error: 'Letters, numbers, spaces, . _ - only.' };
  // Undo common disguises (sh1t, f.u.c.k) before checking.
  const squashed = name
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/[^a-z]/g, '');
  if (BLOCKED.some((w) => squashed.includes(w))) return { ok: false, error: 'Please pick another name.' };
  return { ok: true, name };
}

// Higher score first; on a tie, whoever got there in fewer moves; then earlier.
export function compareEntries(a, b) {
  return b.score - a.score || a.ticks - b.ticks || a.date.localeCompare(b.date);
}

const publicEntry = ({ id, name, score, ticks, date }) => ({ id, name, score, ticks, date });

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export async function handleScores(request, store, { now = () => new Date(), makeId = randomId } = {}) {
  if (request.method === 'GET') {
    const boards = Object.fromEntries(MODES.map((m) => [m.id, {}]));
    await Promise.all(
      MODES.flatMap((m) =>
        SPEEDS.map(async (s) => {
          const got = await store.getWithMetadata(boardKey(m.id, s.id), { type: 'json' });
          boards[m.id][s.id] = (got?.data ?? []).map(publicEntry);
        }),
      ),
    );
    return json(200, { boards });
  }

  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Run too large' });
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'Bad JSON' });
  }

  if (!isSpeed(body?.speed)) return json(400, { error: 'Unknown speed.' });
  const name = cleanName(body?.name);
  if (!name.ok) return json(400, { error: name.error, field: 'name' });

  const run = replayRun({ mode: body.mode, seed: body.seed, turns: body.turns, ticks: body.ticks });
  if (!run.ok) return json(422, { error: `Run could not be verified (${run.error}).` });
  if (run.score !== body.score) return json(422, { error: 'Score does not match the run.' });
  if (run.score < 1) return json(422, { error: 'You need at least 1 point to get on the board.' });

  const entry = {
    id: makeId(),
    name: name.name,
    score: run.score,
    ticks: run.ticks,
    date: now().toISOString(),
    seed: body.seed,
  };

  // A run counts once, whichever speed board it was sent to.
  const others = await Promise.all(
    SPEEDS.filter((s) => s.id !== body.speed).map((s) => store.getWithMetadata(boardKey(body.mode, s.id), { type: 'json' })),
  );
  if (others.some((got) => got?.data?.some((e) => e.seed === entry.seed))) {
    return json(409, { error: 'This run is already on the board.' });
  }

  const key = boardKey(body.mode, body.speed);
  // Read, insert, write only if nobody else wrote in between; retry if they did.
  for (let attempt = 0; attempt < WRITE_RETRIES; attempt++) {
    const got = await store.getWithMetadata(key, { type: 'json' });
    const entries = got?.data ?? [];
    if (entries.some((e) => e.seed === entry.seed)) return json(409, { error: 'This run is already on the board.' });

    const next = [...entries, entry].sort(compareEntries).slice(0, TOP_N);
    const rank = next.findIndex((e) => e.id === entry.id) + 1 || null;
    if (!rank) return json(200, { rank: null, id: entry.id, entries: entries.map(publicEntry) });

    const res = await store.setJSON(key, next, got ? { onlyIfMatch: got.etag } : { onlyIfNew: true });
    if (res?.modified !== false) return json(201, { rank, id: entry.id, entries: next.map(publicEntry) });
  }
  return json(503, { error: 'Leaderboard is busy, try again.' });
}

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}

// In-memory store with the same compare-and-set behavior as Netlify Blobs.
export function createMemoryStore() {
  const data = new Map();
  let version = 0;
  return {
    async getWithMetadata(key) {
      if (!data.has(key)) return null;
      const { value, etag } = data.get(key);
      return { data: structuredClone(value), etag, metadata: {} };
    },
    async setJSON(key, value, opts = {}) {
      const cur = data.get(key);
      if (opts.onlyIfNew && cur) return { modified: false };
      if (opts.onlyIfMatch && cur?.etag !== opts.onlyIfMatch) return { modified: false };
      data.set(key, { value: structuredClone(value), etag: `"${++version}"` });
      return { modified: true, etag: `"${version}"` };
    },
  };
}
