// Racha diaria. Reglas en ARCHITECTURE.md › Juego:
// - Un día cuenta si se registraron todos los hábitos con cuentaRacha (no archivados) programados ese
//   día y creados ese día o antes.
// - Un día sin esos hábitos es descanso: no suma ni rompe.
// - Hoy nunca rompe la racha: solo suma si ya está completo.
// - 🛡️ Escudo de racha: cada 7 días cumplidos seguidos se gana un escudo (máx. 2). Si un día se falla,
//   un escudo lo protege automáticamente: la racha no se rompe (ese día tampoco suma).
import type { DateKey, Habit, HabitLog, Weekday } from '../types';
import { addDays, dateKey, todayKey, weekdayOf } from '../dates';

export type EstadoDia = 'hecho' | 'fallado' | 'protegido' | 'descanso' | 'hoy' | 'futuro';

export const ESCUDOS_MAX = 2;
export const DIAS_POR_ESCUDO = 7;

export interface DiaSemana {
  fecha: DateKey;
  weekday: Weekday;
  estado: EstadoDia;
}

export interface RachaInfo {
  actual: number;
  mejor: number;
  /** Lunes a domingo de la semana actual. */
  semana: DiaSemana[];
  /** Escudos disponibles ahora. */
  escudos: number;
  /** Días cumplidos que faltan para ganar el siguiente escudo (0 si ya tiene el máximo). */
  faltanParaEscudo: number;
  /** Fecha del último día que un escudo salvó la racha (si fue en los últimos 7 días). */
  ultimoProtegido: DateKey | null;
}

/** Fecha local de creación de un hábito (creadoEn es ISO en UTC). */
export function habitStartKey(h: Habit): DateKey {
  const d = new Date(h.creadoEn);
  return Number.isNaN(d.getTime()) ? '0000-01-01' : dateKey(d);
}

export function computeStreak(habits: Habit[], logs: HabitLog[], today: DateKey = todayKey()): RachaInfo {
  const racha = habits
    .filter((h) => !h.archivado && h.cuentaRacha && h.dias.length > 0)
    .map((h) => ({ id: h.id, dias: new Set<Weekday>(h.dias), desde: habitStartKey(h) }));
  const hechos = new Set(logs.map((l) => `${l.habitId}|${l.fecha}`));

  function estado(key: DateKey): 'hecho' | 'fallado' | 'descanso' {
    const wd = weekdayOf(key);
    let alguno = false;
    for (const h of racha) {
      if (h.desde > key || !h.dias.has(wd)) continue;
      alguno = true;
      if (!hechos.has(`${h.id}|${key}`)) return 'fallado';
    }
    return alguno ? 'hecho' : 'descanso';
  }

  // Antes del primer hábito de racha todo es descanso: ahí termina el recorrido.
  let inicio = today;
  for (const h of racha) if (h.desde < inicio) inicio = h.desde;

  // Recorrido hacia adelante: mejor racha y racha actual en una sola pasada (acotado a [inicio, hoy]).
  let mejor = 0;
  let corrida = 0;
  let escudos = 0;
  let progreso = 0; // días cumplidos hacia el siguiente escudo
  const protegidos = new Set<DateKey>();
  let ultimo: DateKey | null = null;
  if (racha.length > 0) {
    for (let k = inicio; k <= today; k = addDays(k, 1)) {
      const e = estado(k);
      if (e === 'hecho') {
        corrida += 1;
        if (corrida > mejor) mejor = corrida;
        if (escudos < ESCUDOS_MAX) {
          progreso += 1;
          if (progreso >= DIAS_POR_ESCUDO) {
            escudos += 1;
            progreso = 0;
          }
        }
      } else if (e === 'fallado' && k !== today) {
        if (escudos > 0 && corrida > 0) {
          escudos -= 1;
          protegidos.add(k);
          ultimo = k;
        } else {
          corrida = 0;
          progreso = 0;
        }
      }
    }
  }
  const actual = corrida;
  const faltanParaEscudo = escudos >= ESCUDOS_MAX ? 0 : DIAS_POR_ESCUDO - progreso;
  const ultimoProtegido = ultimo && ultimo >= addDays(today, -7) ? ultimo : null;

  // Semana actual, lunes primero.
  const offset = (weekdayOf(today) + 6) % 7;
  const lunes = addDays(today, -offset);
  const semana: DiaSemana[] = [];
  for (let i = 0; i < 7; i++) {
    const fecha = addDays(lunes, i);
    let e: EstadoDia;
    if (fecha > today) e = 'futuro';
    else {
      const base = estado(fecha);
      e = fecha === today && base === 'fallado' ? 'hoy' : protegidos.has(fecha) ? 'protegido' : base;
    }
    semana.push({ fecha, weekday: weekdayOf(fecha), estado: e });
  }

  return { actual, mejor, semana, escudos, faltanParaEscudo, ultimoProtegido };
}
