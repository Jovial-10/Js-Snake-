import { useState } from 'react';
import { qualifies } from '../game/api.js';
import { load, save } from '../game/storage.js';

// Shown on the game-over card: put your run on the online leaderboard.
export default function ScoreSubmit({ score, mode, speed, leaderboard, getRun, onShowBoard }) {
  const [name, setName] = useState(() => load('name', ''));
  const [state, setState] = useState('idle'); // idle | sending | done
  const [message, setMessage] = useState('');
  const [nameError, setNameError] = useState('');

  const board = leaderboard.boards?.[mode.id]?.[speed.id];
  if (score < 1) return null;

  if (state === 'done') {
    return (
      <div className="submit-result">
        <p>{message}</p>
        <button type="button" className="link-btn" onClick={onShowBoard}>
          View leaderboard
        </button>
      </div>
    );
  }

  if (board && !qualifies(board, score)) {
    return (
      <p className="submit-note">
        Top 10 starts at <strong>{board.at(-1).score}</strong>.{' '}
        <button type="button" className="link-btn" onClick={onShowBoard}>
          See leaderboard
        </button>
      </p>
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    const run = getRun();
    if (!run) return;
    setState('sending');
    setMessage('');
    setNameError('');
    try {
      const res = await leaderboard.submit(run, name);
      save('name', name.trim());
      setMessage(res.rank ? `You’re #${res.rank} on the ${mode.name} · ${speed.name} leaderboard!` : 'So close! Someone beat that score first.');
      setState('done');
      document.activeElement?.blur(); // hand Space back to the game
    } catch (err) {
      setState('idle');
      if (err.field === 'name') setNameError(err.message);
      else setMessage(err.message);
    }
  }

  return (
    <form className="submit-form" onSubmit={onSubmit}>
      <label className="submit-label" htmlFor="lb-name">
        {board ? 'You made the top 10! Add your name' : 'Add your score to the leaderboard'}
      </label>
      <div className="submit-row">
        <input
          id="lb-name"
          className={`text-input${nameError ? ' has-error' : ''}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={16}
          autoComplete="nickname"
          enterKeyHint="send"
          aria-invalid={!!nameError}
          aria-describedby="lb-msg"
        />
        <button type="submit" className="ghost-btn" disabled={state === 'sending' || name.trim().length < 2}>
          {state === 'sending' ? 'Sending…' : 'Submit'}
        </button>
      </div>
      <p id="lb-msg" className="submit-msg" role="status">
        {nameError || message}
      </p>
    </form>
  );
}
