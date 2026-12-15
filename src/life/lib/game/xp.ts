// XP derivada de los datos (nunca se guarda). Ver ARCHITECTURE.md › Juego.
import type { AppSnapshot, AreaId } from '../types';
import { XP_DIARIO, XP_LECTURA_BIBLIA, XP_REGISTRO_FINANZAS } from '../../data/xp';
import { calcLevel, type LevelInfo } from '../../data/ranks';

export type XpPorArea = Record<AreaId, number>;

export interface XpResumen {
  total: number;
  /** XP atribuible a cada área. El diario suma solo al total. */
  porArea: XpPorArea;
  desglose: {
    habitos: number;
    metas: number;
    diario: number;
    biblia: number;
    finanzas: number;
  };
}

export function emptyXpPorArea(): XpPorArea {
  return { salud: 0, espiritualidad: 0, finanzas: 0, relaciones: 0, crecimiento: 0, trabajo: 0 };
}

type XpInput = Pick<AppSnapshot, 'habits' | 'logs' | 'goals' | 'journal' | 'movements' | 'bibleReadings'>;

export function computeXp(s: XpInput): XpResumen {
  const porArea = emptyXpPorArea();
  const habitById = new Map(s.habits.map((h) => [h.id, h]));

  // Hábitos: cada registro vale la xp actual del hábito. Registros duplicados o de hábitos borrados no cuentan.
  let habitos = 0;
  const vistos = new Set<string>();
  for (const l of s.logs) {
    const h = habitById.get(l.habitId);
    const k = `${l.habitId}|${l.fecha}`;
    if (!h || vistos.has(k)) continue;
    vistos.add(k);
    const xp = Math.max(0, h.xp || 0);
    habitos += xp;
    porArea[h.areaId] += xp;
  }

  let metas = 0;
  for (const g of s.goals) {
    if (!g.completadaEn) continue;
    const xp = Math.max(0, g.xp || 0);
    metas += xp;
    porArea[g.areaId] += xp;
  }

  const diario = new Set(s.journal.map((e) => e.fecha)).size * XP_DIARIO;

  // Los libros que la persona marcó como leídos antes de usar la app ("l:<libro>") no dan XP.
  const biblia = new Set(s.bibleReadings.filter((k) => !k.startsWith('l:'))).size * XP_LECTURA_BIBLIA;
  porArea.espiritualidad += biblia;

  const finanzas = new Set(s.movements.map((m) => m.fecha)).size * XP_REGISTRO_FINANZAS;
  porArea.finanzas += finanzas;

  return {
    total: habitos + metas + diario + biblia + finanzas,
    porArea,
    desglose: { habitos, metas, diario, biblia, finanzas },
  };
}

export function levelOf(xp: number): LevelInfo {
  return calcLevel(Math.max(0, Math.floor(xp)));
}
