import type { Weekday } from '../../lib/types';
import { WEEKDAY_LABELS, WEEK_ORDER } from '../../lib/dates';

export const DAY_LETTER: Record<Weekday, string> = { 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S', 0: 'D' };
const SHORT: Record<Weekday, string> = { 1: 'lun', 2: 'mar', 3: 'mié', 4: 'jue', 5: 'vie', 6: 'sáb', 0: 'dom' };

/** "Todos los días", "Lunes a viernes", "Fines de semana" o "lun, mié, vie". */
export function daysLabel(dias: Weekday[]): string {
  const set = new Set(dias);
  if (set.size === 0) return 'Ningún día';
  if (set.size === 7) return 'Todos los días';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d as Weekday))) return 'Lunes a viernes';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Fines de semana';
  if (set.size === 1) return `Solo ${WEEKDAY_LABELS[dias[0]].toLowerCase()}`;
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => SHORT[d]).join(', ');
}

/** Selector de días (lunes primero). */
export function DayPicker({ value, onChange }: { value: Weekday[]; onChange: (v: Weekday[]) => void }) {
  const set = new Set(value);
  return (
    <div className="core-days" role="group" aria-label="Días de la semana">
      {WEEK_ORDER.map((d) => {
        const on = set.has(d);
        return (
          <button
            key={d}
            type="button"
            className="core-day"
            aria-pressed={on}
            aria-label={WEEKDAY_LABELS[d]}
            onClick={() => {
              const next = new Set(set);
              if (on) next.delete(d);
              else next.add(d);
              onChange(WEEK_ORDER.filter((x) => next.has(x)));
            }}
          >
            {DAY_LETTER[d]}
          </button>
        );
      })}
    </div>
  );
}
