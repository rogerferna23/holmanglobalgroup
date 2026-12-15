import { useMemo } from 'react';
import { useAppData } from '../../lib/AppData';
import { computeStats, type GameStats } from '../../lib/game';
import { todayKey } from '../../lib/dates';

/** Estadísticas de juego del usuario, recalculadas cuando cambian los datos. */
export function useGame(): GameStats {
  const { profile, habits, logs, goals, journal, movements, bibleReadings, achievements } = useAppData();
  const hoy = todayKey();
  return useMemo(
    () => computeStats({ profile, habits, logs, goals, journal, movements, bibleReadings, achievements }, hoy),
    [profile, habits, logs, goals, journal, movements, bibleReadings, achievements, hoy],
  );
}
