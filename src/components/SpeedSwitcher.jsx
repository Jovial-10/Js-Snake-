// Slow / Medium / Fast. Same sliding-pill control as the mode switcher, but quieter.
export default function SpeedSwitcher({ speeds, value, onChange, locked }) {
  const index = Math.max(0, speeds.findIndex((s) => s.id === value));
  return (
    <nav
      className={`modes speeds${locked ? ' is-locked' : ''}`}
      aria-label="Game speed"
      style={{ '--count': speeds.length, '--index': index }}
      title={locked ? 'Pause to change speed' : undefined}
    >
      <span className="modes-pill" aria-hidden="true" />
      {speeds.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={s.id === value}
          disabled={locked}
          onClick={(e) => {
            onChange(s.id);
            e.currentTarget.blur();
          }}
        >
          <SpeedBars level={speeds.indexOf(s) + 1} />
          {s.name}
        </button>
      ))}
    </nav>
  );
}

// 1-3 little pixel bars, like a signal meter.
function SpeedBars({ level }) {
  return (
    <svg className="speed-bars" viewBox="0 0 11 9" width="11" height="9" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <rect key={i} x={i * 4} y={6 - i * 3} width="3" height={3 + i * 3} opacity={i < level ? 1 : 0.25} fill="currentColor" />
      ))}
    </svg>
  );
}
