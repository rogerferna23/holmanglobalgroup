// Estadísticas de juego derivadas del snapshot completo.
import type { AppSnapshot, DateKey } from '../types';
import type { LevelInfo } from '../../data/ranks';
import { todayKey } from '../dates';
import { computeXp, levelOf, type XpResumen } from './xp';
import { computeStreak, type RachaInfo } from './streak';

export interface GameStats {
  xp: XpResumen;
  nivel: LevelInfo;
  racha: RachaInfo;
  habitosCompletados: number;
  metasCumplidas: number;
  diasDiario: number;
  lecturasBiblia: number;
  diasFinanzas: number;
}

export function computeStats(s: AppSnapshot, today: DateKey = todayKey()): GameStats {
  const xp = computeXp(s);
  // La racha solo mira hábitos de las áreas activas (si se quita un área, sus hábitos dejan de exigirse).
  const activas = s.profile ? new Set(s.profile.areas) : null;
  const habitsRacha = activas ? s.habits.filter((h) => activas.has(h.areaId)) : s.habits;
  const ids = new Set(s.habits.map((h) => h.id));
  return {
    xp,
    nivel: levelOf(xp.total),
    racha: computeStreak(habitsRacha, s.logs, today),
    habitosCompletados: new Set(s.logs.filter((l) => ids.has(l.habitId)).map((l) => `${l.habitId}|${l.fecha}`)).size,
    metasCumplidas: s.goals.filter((g) => g.completadaEn).length,
    diasDiario: new Set(s.journal.map((e) => e.fecha)).size,
    lecturasBiblia: new Set(s.bibleReadings.filter((k) => !k.startsWith('l:'))).size,
    diasFinanzas: new Set(s.movements.map((m) => m.fecha)).size,
  };
}
