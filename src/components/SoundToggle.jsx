export default function SoundToggle({ on, onToggle }) {
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={(e) => {
        onToggle();
        e.currentTarget.blur();
      }}
      aria-label={on ? 'Mute sound' : 'Unmute sound'}
      title={on ? 'Mute' : 'Unmute'}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {on ? (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}
