import type { ReactNode } from 'react';

/** Interruptor accesible (role="switch") con etiqueta y texto de ayuda opcional. */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="core-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="core-switch-text">
        <span className="core-switch-label">{label}</span>
        {hint && <span className="core-switch-hint">{hint}</span>}
      </span>
      <span className="core-switch-track" aria-hidden="true">
        <span className="core-switch-thumb" />
      </span>
    </button>
  );
}
