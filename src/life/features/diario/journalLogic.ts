import type { DateKey, Energia, JournalEntry } from '../../lib/types';
import { addDays, parseKey, todayKey } from '../../lib/dates';

export const ENERGIA_LABELS: Record<Energia, string> = {
  1: 'Muy baja',
  2: 'Baja',
  3: 'Normal',
  4: 'Buena',
  5: 'Muy buena',
};

/**
 * Días seguidos con entrada. Si hoy aún no escribes, cuenta desde ayer (hoy no rompe la racha).
 */
export function journalStreak(entries: JournalEntry[], today: DateKey = todayKey()): number {
  const days = new Set(entries.map((e) => e.fecha));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function longDate(key: DateKey): string {
  const s = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseKey(key));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function friendlyDate(key: DateKey, today: DateKey = todayKey()): string {
  if (key === today) return 'Hoy';
  if (key === addDays(today, -1)) return 'Ayer';
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  const s = new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(parseKey(key));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
