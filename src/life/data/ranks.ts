// Rangos heredados del RPG "Corazón de Elefante" (decisión de Holman: se mantienen los nombres).

export interface Rank {
  min: number;
  max: number;
  nombre: string;
  /** XP necesaria para cada nivel dentro de este rango. */
  xpPorNivel: number;
}

export const RANKS: Rank[] = [
  { min: 1, max: 10, nombre: 'Explorador', xpPorNivel: 500 },
  { min: 11, max: 20, nombre: 'Aprendiz', xpPorNivel: 800 },
  { min: 21, max: 30, nombre: 'Constructor', xpPorNivel: 1200 },
  { min: 31, max: 40, nombre: 'Estratega', xpPorNivel: 1800 },
  { min: 41, max: 50, nombre: 'Mentor', xpPorNivel: 2500 },
  { min: 51, max: 60, nombre: 'Líder', xpPorNivel: 3500 },
  { min: 61, max: 70, nombre: 'Visionario', xpPorNivel: 5000 },
  { min: 71, max: 80, nombre: 'Maestro', xpPorNivel: 7000 },
  { min: 81, max: 90, nombre: 'Arquitecto del Propósito', xpPorNivel: 10000 },
  { min: 91, max: 100, nombre: 'Corazón de Elefante', xpPorNivel: 15000 },
];

export interface LevelInfo {
  nivel: number;
  rango: string;
  xpEnNivel: number;
  xpParaNivel: number;
}

/** Misma fórmula que el RPG original. */
export function calcLevel(xp: number): LevelInfo {
  let acumulado = 0;
  for (const r of RANKS) {
    for (let l = r.min; l <= r.max; l++) {
      if (xp < acumulado + r.xpPorNivel) {
        return { nivel: l, rango: r.nombre, xpEnNivel: xp - acumulado, xpParaNivel: r.xpPorNivel };
      }
      acumulado += r.xpPorNivel;
    }
  }
  return { nivel: 100, rango: 'Corazón de Elefante', xpEnNivel: 0, xpParaNivel: 1 };
}
