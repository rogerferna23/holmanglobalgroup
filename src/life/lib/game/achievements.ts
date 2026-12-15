// Catálogo de logros. Las condiciones son derivadas; al cumplirse se guarda la fecha
// con store.unlockAchievement (ver features/core/useAchievementSync.ts).
import type { AppSnapshot } from '../types';
import type { GameStats } from './stats';
import { capitulosLeidos } from '../../features/biblia/planes';

export interface Logro {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  condicion: (s: AppSnapshot, st: GameStats) => boolean;
  /** Si existe y da false, el logro no se muestra (salvo que ya esté desbloqueado). */
  visible?: (s: AppSnapshot) => boolean;
}

const conPlan = (s: AppSnapshot) => Boolean(s.profile?.planBiblico);

const racha = (dias: number, nombre: string, icono: string): Logro => ({
  id: `racha-${dias}`,
  nombre,
  descripcion: `Completa una racha de ${dias} días seguidos.`,
  icono,
  condicion: (_s, st) => Math.max(st.racha.mejor, st.racha.actual) >= dias,
});

const nivel = (n: number, nombre: string, icono: string): Logro => ({
  id: `nivel-${n}`,
  nombre,
  descripcion: `Llega al nivel ${n}.`,
  icono,
  condicion: (_s, st) => st.nivel.nivel >= n,
});

export const LOGROS: Logro[] = [
  racha(7, 'Primera semana', '🔥'),
  racha(30, 'Un mes firme', '💪'),
  racha(60, 'Dos meses sin parar', '⚡'),
  racha(100, 'Cien días', '🏆'),
  nivel(10, 'Explorador completo', '🗺️'),
  nivel(21, 'Constructor', '🏗️'),
  nivel(41, 'Mentor', '🌱'),
  {
    id: 'meta-1',
    nombre: 'Primera meta cumplida',
    descripcion: 'Cumple tu primera meta.',
    icono: '🎯',
    condicion: (_s, st) => st.metasCumplidas >= 1,
  },
  {
    id: 'meta-5',
    nombre: 'Cinco metas',
    descripcion: 'Cumple 5 metas.',
    icono: '🥇',
    condicion: (_s, st) => st.metasCumplidas >= 5,
  },
  {
    id: 'diario-7',
    nombre: 'Una semana escribiendo',
    descripcion: 'Escribe en tu diario 7 días.',
    icono: '📝',
    condicion: (_s, st) => st.diasDiario >= 7,
  },
  {
    id: 'diario-30',
    nombre: 'Un mes de diario',
    descripcion: 'Escribe en tu diario 30 días.',
    icono: '📔',
    condicion: (_s, st) => st.diasDiario >= 30,
  },
  {
    id: 'biblia-30',
    nombre: '30 lecturas',
    descripcion: 'Marca 30 lecturas del plan bíblico.',
    icono: '📖',
    condicion: (s, st) => conPlan(s) && st.lecturasBiblia >= 30,
    visible: conPlan,
  },
  {
    id: 'biblia-651',
    nombre: 'Toda la Biblia',
    descripcion: 'Lee los 1.189 capítulos de la Biblia, con el plan que sea.',
    icono: '✨',
    condicion: (s) => conPlan(s) && capitulosLeidos(s.bibleReadings).size >= 1189,
    visible: conPlan,
  },
  {
    id: 'finanzas-1',
    nombre: 'Primer registro',
    descripcion: 'Registra tu primer ingreso o gasto.',
    icono: '💰',
    condicion: (_s, st) => st.diasFinanzas >= 1,
  },
];

export const LOGRO_BY_ID: Record<string, Logro> = Object.fromEntries(LOGROS.map((l) => [l.id, l]));

/** Logros que ya se cumplen pero aún no están guardados. */
export function pendingUnlocks(s: AppSnapshot, st: GameStats): Logro[] {
  const ya = new Set(s.achievements.map((a) => a.logroId));
  return LOGROS.filter((l) => !ya.has(l.id) && l.condicion(s, st));
}
