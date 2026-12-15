// Kit compartido. Lo usan todas las pantallas; los estilos están en styles/base.css.
// No lo modifiques desde una feature: si necesitas algo distinto, créalo en tu carpeta.
import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { AreaId } from '../lib/types';
import { AREA_BY_ID } from '../data/areas';
import { temaAplicadoAhora } from '../features/core/theme';

export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="ui-screen">
      <header className="ui-screen-head">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}

export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`ui-card${className ? ` ${className}` : ''}`}>
      {title && <div className="ui-card-title">{title}</div>}
      {children}
    </section>
  );
}

type BtnVariant = 'primary' | 'ghost' | 'danger';
export function Button({
  variant = 'primary',
  block,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; block?: boolean }) {
  return (
    <button
      type="button"
      className={`ui-btn ui-btn-${variant}${block ? ' ui-btn-block' : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    />
  );
}

/** Etiqueta + control. Pasa un render prop que recibe el id para conectar el <label>. */
export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="ui-progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Color de un área según el tema actual. */
export function areaColor(areaId: AreaId): string {
  const a = AREA_BY_ID[areaId];
  const claro = temaAplicadoAhora() === 'claro';
  return claro ? a.colorClaro : a.color;
}

export function AreaChip({ areaId }: { areaId: AreaId }) {
  return (
    <span className="ui-chip">
      <span className="ui-dot" style={{ background: areaColor(areaId) }} />
      {AREA_BY_ID[areaId].nombre}
    </span>
  );
}

/** Fila con casilla accesible (role="checkbox"). */
export function CheckRow({
  checked,
  onToggle,
  label,
  aside,
  dotColor,
}: {
  checked: boolean;
  onToggle: () => void;
  label: ReactNode;
  aside?: ReactNode;
  dotColor?: string;
}) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} className="ui-check" onClick={onToggle}>
      <span className="ui-check-box" aria-hidden="true">{checked ? '✓' : ''}</span>
      {dotColor && <span className="ui-dot" style={{ background: dotColor }} />}
      <span className="ui-check-label">{label}</span>
      {aside && <span className="ui-check-aside">{aside}</span>}
    </button>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="ui-empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Hoja que sube desde abajo, para formularios. Se cierra con Escape o tocando afuera. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="ui-sheet-backdrop" onClick={onClose}>
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ui-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="ui-icon-btn" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
