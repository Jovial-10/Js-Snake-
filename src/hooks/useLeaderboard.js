// Online leaderboard state: the top-10 boards per mode, plus submitting runs.
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBoards, submitRun } from '../game/api.js';
import { load, save } from '../game/storage.js';

export function useLeaderboard() {
  const [boards, setBoards] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [error, setError] = useState('');
  const [mine, setMine] = useState(() => load('myEntries', []));
  const inflight = useRef(null);

  const refresh = useCallback(() => {
    if (inflight.current) return inflight.current;
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    inflight.current = fetchBoards()
      .then((b) => {
        setBoards(b);
        setStatus('ready');
        setError('');
      })
      .catch((err) => {
        setStatus('error');
        setError(err.message);
      })
      .finally(() => {
        inflight.current = null;
      });
    return inflight.current;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const submit = useCallback(async (run, name) => {
    const res = await submitRun(run, name);
    setBoards((b) => ({ ...(b ?? {}), [run.mode]: { ...(b?.[run.mode] ?? {}), [run.speed]: res.entries } }));
    if (res.rank) {
      setMine((m) => {
        const next = [...m, res.id].slice(-50);
        save('myEntries', next);
        return next;
      });
    }
    return res;
  }, []);

  return { boards, status, error, mine, refresh, submit };
}
