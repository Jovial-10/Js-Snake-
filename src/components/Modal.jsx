import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons.jsx';

// Centered dialog. Closes on Escape or a click on the dim background, and
// gives focus back to whatever opened it.
export default function Modal({ title, onClose, children, wide = false, accent }) {
  const ref = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    // Focus the marked control, or else the dialog itself (no ring on the close button).
    (ref.current?.querySelector('[data-autofocus]') ?? ref.current)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      opener?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} style={accent ? { '--accent': accent } : undefined}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
