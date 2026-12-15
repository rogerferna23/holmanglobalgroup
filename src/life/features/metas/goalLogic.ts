import type { Goal } from '../../lib/types';
import { nowIso, parseKey, todayKey } from '../../lib/dates';

/** ¿El avance ya alcanzó el objetivo? (numérica: actual ≥ objetivo; por pasos: todos hechos). */
export function isReached(g: Pick<Goal, 'tipo' | 'objetivo' | 'actual' | 'pasos'>): boolean {
  if (g.tipo === 'numerica') return g.objetivo != null && g.objetivo > 0 && g.actual >= g.objetivo;
  return g.pasos.length > 0 && g.pasos.every((p) => p.hecho);
}

/**
 * Ajusta completadaEn tras un cambio:
 * - Si ahora alcanza el objetivo y no estaba cumplida, se marca cumplida.
 * - Si antes lo alcanzaba y ahora baja, se reabre.
 * - Si se marcó cumplida a mano sin alcanzar el objetivo, se respeta mientras no cambie eso.
 */
export function syncCompletion(prev: Goal | null, next: Goal): Goal {
  const was = prev ? isReached(prev) : false;
  const now = isReached(next);
  if (now && !next.completadaEn) return { ...next, completadaEn: nowIso() };
  if (!now && was && next.completadaEn) return { ...next, completadaEn: null };
  return next;
}

/** Progreso de 0 a 1. */
export function progressOf(g: Goal): { value: number; max: number } {
  if (g.tipo === 'numerica') return { value: Math.max(0, g.actual), max: g.objetivo ?? 0 };
  return { value: g.pasos.filter((p) => p.hecho).length, max: g.pasos.length };
}

export function deadlineText(g: Goal): { text: string; late: boolean } | null {
  if (!g.fechaLimite || g.completadaEn) return null;
  const days = Math.round((parseKey(g.fechaLimite).getTime() - parseKey(todayKey()).getTime()) / 86_400_000);
  if (days < 0) return { text: 'Vencida', late: true };
  if (days === 0) return { text: 'Vence hoy', late: false };
  if (days === 1) return { text: 'Queda 1 día', late: false };
  return { text: `Quedan ${days} días`, late: false };
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n);
}

/** Lee un número escrito por la persona ("1.5", "1,5"). Devuelve null si no es válido. */
export function parseNumberInput(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
