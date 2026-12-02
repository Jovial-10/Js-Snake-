// Segmented control with a pill that slides to the selected mode.
export default function ModeSwitcher({ modes, value, onChange, locked }) {
  const index = Math.max(0, modes.findIndex((m) => m.id === value));
  return (
    <nav
      className={`modes${locked ? ' is-locked' : ''}`}
      aria-label="Game mode"
      style={{ '--count': modes.length, '--index': index }}
      title={locked ? 'Pause to switch modes' : undefined}
    >
      <span className="modes-pill" aria-hidden="true" />
      {modes.map((m, i) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={m.id === value}
          disabled={locked}
          onClick={(e) => {
            onChange(m.id);
            e.currentTarget.blur();
          }}
        >
          {m.name}
          <span className="modes-key" aria-hidden="true">{i + 1}</span>
        </button>
      ))}
    </nav>
  );
}
