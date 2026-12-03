// Talks to the leaderboard API (/api/scores).
const URL = '/api/scores';
const TIMEOUT_MS = 8000;

async function request(options) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(URL, { ...options, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `Leaderboard error (${res.status})`), { field: data.field, status: res.status });
    return data;
  } catch (err) {
    if (err.name === 'AbortError' || err instanceof TypeError) throw new Error('Can’t reach the leaderboard right now.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const fetchBoards = () => request({ method: 'GET' }).then((d) => d.boards);

export const submitRun = (run, name) =>
  request({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...run, name }),
  });

// Whether a score would make a board of up to `size` entries.
export function qualifies(board, score, size = 10) {
  if (score < 1) return false;
  return board.length < size || score >= board[board.length - 1].score; // ties can win on fewer moves
}
