// Score, best, and a small widget that is different for each mode.
export default function Hud({ ui, mode }) {
  if (!ui) return <section className="hud" />;
  return (
    <section className="hud" aria-live="polite">
      <Stat label="Score" value={ui.score} pop />
      <div className="hud-mode">{widgets[mode.id]?.(ui)}</div>
      <Stat label="Best" value={Math.max(ui.best, ui.score)} />
    </section>
  );
}

function Stat({ label, value, pop }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      {/* key forces a remount, which replays the pop animation */}
      <span key={pop ? value : undefined} className={`stat-value${pop && value ? ' pop' : ''}`}>
        {value}
      </span>
    </div>
  );
}

const widgets = {
  classic: (ui) => (
    <div className="widget">
      <span className="stat-label">Length</span>
      <span className="widget-value">{ui.length}</span>
    </div>
  ),

  echo: (ui) => {
    const r = 15;
    const c = 2 * Math.PI * r;
    return (
      <div className="widget widget-echo">
        <svg viewBox="0 0 36 36" className="ring" role="img" aria-label="Time until the next echo">
          <circle cx="18" cy="18" r={r} className="ring-track" />
          <circle
            cx="18"
            cy="18"
            r={r}
            className="ring-fill"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - ui.echoProgress)}
          />
        </svg>
        <div className="widget-text">
          <span className="stat-label">Orb value</span>
          <span className="widget-value">×{1 + ui.activeGhosts}</span>
        </div>
      </div>
    );
  },

  shift: (ui) => (
    <div className="widget widget-shift">
      <span className="compass" aria-hidden="true">
        <span className="compass-needle" style={{ transform: `rotate(${ui.turns * 90}deg)` }} />
      </span>
      <div className="widget-text">
        <span className="stat-label">Board top</span>
        <span className="widget-value">{['Up', 'Right', 'Down', 'Left'][ui.turns % 4]}</span>
      </div>
    </div>
  ),
};
