import type { DiaHabito, Habit, Weekday } from '../../lib/types';

/** "06:30" → "6:30 a. m." */
export function formatoHora(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hora;
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

/** Lo personalizado para ese día (hora y/o detalle), si hay algo. */
export function infoDelDia(h: Habit, dia: Weekday): DiaHabito | undefined {
  const d = h.porDia?.[dia];
  if (!d || (!d.hora && !d.detalle?.trim())) return undefined;
  return d;
}

/** Texto corto para Hoy: "Pierna · 6:00 a. m.". */
export function resumenDelDia(h: Habit, dia: Weekday): string | null {
  const d = infoDelDia(h, dia);
  if (!d) return null;
  return [d.detalle?.trim(), d.hora ? formatoHora(d.hora) : ''].filter(Boolean).join(' · ');
}

/** Quita días vacíos o que ya no tocan. Devuelve undefined si no queda nada. */
export function limpiarPorDia(
  porDia: Partial<Record<Weekday, DiaHabito>> | undefined,
  dias: Weekday[],
): Partial<Record<Weekday, DiaHabito>> | undefined {
  if (!porDia) return undefined;
  const out: Partial<Record<Weekday, DiaHabito>> = {};
  for (const d of dias) {
    const v = porDia[d];
    if (!v) continue;
    const hora = v.hora?.trim() || undefined;
    const detalle = v.detalle?.trim() || undefined;
    if (hora || detalle) out[d] = { ...(hora ? { hora } : {}), ...(detalle ? { detalle: detalle.slice(0, 60) } : {}) };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
