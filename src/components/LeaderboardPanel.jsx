import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { MODES } from '../game/modes/index.js';
import { SPEEDS } from '../game/speeds.js';

export default function LeaderboardPanel({ leaderboard, initialMode, initialSpeed, onClose }) {
  const [tab, setTab] = useState(initialMode);
  const [speed, setSpeed] = useState(initialSpeed);
  const { boards, status, error, mine, refresh } = leaderboard;
  const mode = MODES.find((m) => m.id === tab);
  const entries = boards?.[tab]?.[speed] ?? [];
  const speedName = SPEEDS.find((s) => s.id === speed)?.name;

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <Modal title="Leaderboard" onClose={onClose} wide accent={mode.accent}>
      <div className="tabs" role="tablist" style={{ '--count': MODES.length, '--index': MODES.indexOf(mode) }}>
        <span className="tabs-pill" aria-hidden="true" />
        {MODES.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={m.id === tab} onClick={() => setTab(m.id)}>
            {m.name}
          </button>
        ))}
      </div>

      <div className="chips chips-sm" role="radiogroup" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button key={s.id} type="button" className="chip" role="radio" aria-checked={s.id === speed} aria-pressed={s.id === speed} onClick={() => setSpeed(s.id)}>
            {s.name}
          </button>
        ))}
      </div>

      {status === 'loading' && !boards ? (
        <ol className="lb-list" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="lb-row lb-skeleton" />
          ))}
        </ol>
      ) : status === 'error' && !boards ? (
        <div className="lb-empty">
          <p>{error}</p>
          <button type="button" className="ghost-btn" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="lb-empty">
          <p className="lb-empty-title">No scores yet</p>
          <p>
            Be the first on the {mode.name} · {speedName} board.
          </p>
        </div>
      ) : (
        <ol className="lb-list">
          {entries.map((e, i) => (
            <li key={e.id} className={`lb-row${mine.includes(e.id) ? ' is-mine' : ''}`} data-rank={i + 1}>
              <span className="lb-rank">{i + 1}</span>
              <span className="lb-name">
                {e.name}
                {mine.includes(e.id) && <span className="lb-you">You</span>}
              </span>
              <span className="lb-date">{formatDate(e.date)}</span>
              <span className="lb-score">{e.score}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="lb-foot">Every run is replayed on the server to check the score.</p>
    </Modal>
  );
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
