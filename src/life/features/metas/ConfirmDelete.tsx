import { useState } from 'react';
import { Button } from '../../components/ui';
import './confirm.css';

/**
 * Borrado en dos pasos dentro de la página (window.confirm no funciona en la app).
 * Lo usan Metas, Diario y Finanzas.
 */
export function ConfirmDelete({
  label,
  confirmLabel,
  message,
  onConfirm,
  compact,
  ariaLabel,
}: {
  label: string;
  confirmLabel: string;
  message?: string;
  onConfirm: () => void | Promise<void>;
  compact?: boolean;
  /** Etiqueta accesible más completa que el texto visible (ej. "Borrar gasto de Comida"). */
  ariaLabel?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <Button variant="danger" className={compact ? 'cd-compact' : undefined} block={!compact} aria-label={ariaLabel} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div className={`cd-box${compact ? ' cd-box-compact' : ''}`} role="group" aria-label={ariaLabel ?? label}>
      {message && <p className="cd-msg">{message}</p>}
      <div className="cd-actions">
        <Button variant="ghost" onClick={() => setAsking(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button
          variant="danger"
          className="cd-yes"
          disabled={busy}
          autoFocus
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              setAsking(false);
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
