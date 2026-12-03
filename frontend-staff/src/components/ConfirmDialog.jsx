import { useEffect } from 'react';
import { Icon } from '../features/stage/Icon.jsx';

export function ConfirmDialog({
  title,
  description,
  details = null,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  icon = 'check',
  busy = false,
  onConfirm,
  onClose,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  const isDanger = tone === 'danger';

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
    <div className="account-modal status-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description">
      <div className="modal-heading">
        <div>
          <p className="eyebrow">Confirm action</p>
          <h2 id="confirm-dialog-title">{title}</h2>
          {description && <p id="confirm-dialog-description">{description}</p>}
        </div>
        <button className="close-button" type="button" onClick={onClose} disabled={busy} aria-label="Close"><Icon name="close" /></button>
      </div>

      {details && <div className={`status-confirm-summary ${isDanger ? 'is-warning' : 'is-safe'}`}>
        <div className="status-confirm-identity">{details}</div>
        <span className="status-confirm-icon"><Icon name={icon} size={18} /></span>
      </div>}

      <div className="form-actions">
        <button className="secondary-button" type="button" onClick={onClose} disabled={busy}>{cancelLabel}</button>
        <button className={isDanger ? 'danger-button' : 'primary-button'} type="button" onClick={onConfirm} disabled={busy}>
          <Icon name={icon} size={15} /> {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </div>
  </div>;
}
