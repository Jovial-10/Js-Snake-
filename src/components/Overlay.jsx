// The card over the board: start screen, pause screen, and game over.
const DEATH = {
  wall: 'You hit the wall',
  self: 'You bit your tail',
  echo: 'Your past caught up',
};

import ScoreSubmit from './ScoreSubmit.jsx';

export default function Overlay({ ui, mode, speed, onPrimary, leaderboard, getRun, onShowBoard }) {
  const phase = ui?.phase ?? 'ready';
  const visible = phase !== 'playing';

  return (
    <div className={`overlay${visible ? ' is-visible' : ''}`} aria-hidden={!visible}>
      <div className="card" key={`${phase}-${mode.id}-${speed.id}`}>
        {phase === 'ready' && <Ready mode={mode} speed={speed} best={ui?.best ?? 0} />}
        {phase === 'paused' && <Paused />}
        {phase === 'over' && <GameOver ui={ui} />}
        {phase === 'over' && leaderboard && (
          <ScoreSubmit score={ui.score} mode={mode} speed={speed} leaderboard={leaderboard} getRun={getRun} onShowBoard={onShowBoard} />
        )}

        <button
          type="button"
          className="play-btn"
          tabIndex={visible ? 0 : -1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPrimary();
          }}
        >
          {phase === 'ready' ? 'Play' : phase === 'paused' ? 'Resume' : 'Play again'}
        </button>
        <p className="card-hint">
          <span className="hide-touch">
            or press <kbd>Space</kbd>
            {phase === 'ready' && <> / any arrow</>}
          </span>
          <span className="touch-only">or tap the board</span>
        </p>
      </div>
    </div>
  );
}

function Ready({ mode, speed, best }) {
  return (
    <>
      <p className="eyebrow">
        {mode.name} mode · {speed.name}
      </p>
      <h2 className="card-title">{mode.tagline}</h2>
      <ul className="rules">
        {mode.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {best > 0 && (
        <p className="card-best">
          Your best on {speed.name}: {best}
        </p>
      )}
    </>
  );
}

function Paused() {
  return (
    <>
      <p className="eyebrow">Paused</p>
      <h2 className="card-title">Take a breath.</h2>
    </>
  );
}

function GameOver({ ui }) {
  return (
    <>
      <p className="eyebrow eyebrow-danger">{ui.won ? 'Perfect game' : DEATH[ui.deathCause] ?? 'Game over'}</p>
      <div className="final-score">{ui.score}</div>
      {ui.isNewBest ? (
        <p className="badge">New best!</p>
      ) : (
        <p className="card-best">Best: {ui.best}</p>
      )}
    </>
  );
}
