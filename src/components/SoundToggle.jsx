import { SoundIcon } from './icons.jsx';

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
      data-tip={on ? 'Mute' : 'Unmute'}
    >
      <SoundIcon on={on} />
    </button>
  );
}
