import Modal from './Modal.jsx';
import SkinPreview from './SkinPreview.jsx';
import { SNAKE_COLORS, PATTERNS, baseHex } from '../game/skins.js';

export default function CustomizePanel({ skin, onChange, onClose }) {
  return (
    <Modal title="Customize your snake" onClose={onClose} accent={baseHex(skin)}>
      <SkinPreview skin={skin} />

      <fieldset className="field">
        <legend>Color</legend>
        <div className="swatches">
          {SNAKE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="swatch"
              style={{ '--swatch': c.hex }}
              aria-pressed={skin.color === c.id}
              aria-label={c.name}
              data-tip={c.name}
              onClick={() => onChange({ ...skin, color: c.id })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Pattern</legend>
        <div className="chips">
          {PATTERNS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="chip"
              aria-pressed={skin.pattern === p.id}
              onClick={() => onChange({ ...skin, pattern: p.id })}
            >
              {p.name}
            </button>
          ))}
        </div>
      </fieldset>

      <button type="button" className="play-btn" onClick={onClose} data-autofocus>
        Done
      </button>
    </Modal>
  );
}
