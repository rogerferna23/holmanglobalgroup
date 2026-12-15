import { BIBLIA_PLAN, bibleKey } from '../../data/bibliaPlan';
import { PLAN_ANUAL } from '../../data/bibliaAnual';
import { LIBROS, capitulosDePasaje, idCapitulo } from '../../data/bibliaLibros';
import type { PlanLectura } from '../../lib/types';

/**
 * Planes de lectura bíblica. Todos son de lectura diaria.
 *
 * Lo leído se recuerda por capítulo: si alguien cambia de plan, lo que ya leyó en otro plan
 * aparece marcado en el nuevo (una lectura cuenta como leída si ya leyó todos sus capítulos).
 *
 * Claves guardadas en bible_readings:
 *  - variado (93 semanas): "semana_dia" (ej. "0_3"), como siempre.
 *  - anual y las rutas para empezar: "a:<n>" (grupo n del programa de jw.org).
 *  - un capítulo al día: "c:<n>".
 *  - libros que ya había leído por su cuenta: "l:<libro>", o "l:<libro>:<hasta>" si iba a mitad (no dan XP).
 */

export interface Lectura {
  key: string;
  pasaje: string;
  /** Ej. "Semana 3 · lunes" o "Día 12 de 365". */
  etiqueta: string;
  capitulos: string[];
}

export interface InfoPlan {
  id: PlanLectura;
  nombre: string;
  emoji: string;
  descripcion: string;
}

export const PLANES: InfoPlan[] = [
  { id: 'anual', emoji: '📖', nombre: 'Toda la Biblia en un año', descripcion: 'El programa de lectura de jw.org: un grupo de 2 a 5 capítulos al día.' },
  { id: 'variado', emoji: '🌿', nombre: 'Plan variado (93 semanas)', descripcion: 'Cada día un tipo de libro distinto: historia, Salmos, Job, profetas, evangelios y cartas. Lecturas cortas.' },
  { id: 'capitulo', emoji: '🐢', nombre: 'Un capítulo al día', descripcion: 'De Génesis a Apocalipsis a ritmo tranquilo (unos 3 años y 3 meses).' },
  { id: 'israel', emoji: '🌱', nombre: 'Para empezar: la historia de Israel', descripcion: 'La ruta corta del programa de jw.org para repasar la historia de Dios con los israelitas.' },
  { id: 'congregacion', emoji: '🌱', nombre: 'Para empezar: la congregación cristiana', descripcion: 'La ruta corta del programa de jw.org: Marcos y Hechos, cómo se formó la congregación cristiana.' },
];

export const infoPlan = (id: PlanLectura) => PLANES.find((p) => p.id === id) ?? PLANES[1];

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const miles = (n: number) => n.toLocaleString('es');

function construir(id: PlanLectura): Lectura[] {
  if (id === 'variado') {
    return BIBLIA_PLAN.flatMap((semana, s) =>
      semana.map((pasaje, d) => ({
        key: bibleKey(s, d),
        pasaje,
        etiqueta: `Semana ${s + 1} · ${DIAS[d]}`,
        capitulos: capitulosDePasaje(pasaje),
      })),
    );
  }
  if (id === 'capitulo') {
    const out: Omit<Lectura, 'etiqueta'>[] = [];
    LIBROS.forEach((libro, i) => {
      for (let c = 1; c <= libro.capitulos; c++) {
        // El Salmo 119 es muy largo: se lee en dos días.
        if (libro.nombre === 'Salmos' && c === 119) {
          out.push({ key: '', pasaje: 'Salmos 119:1-88', capitulos: [idCapitulo(i, c)] });
          out.push({ key: '', pasaje: 'Salmos 119:89-176', capitulos: [idCapitulo(i, c)] });
        } else out.push({ key: '', pasaje: libro.capitulos === 1 ? libro.nombre : `${libro.nombre} ${c}`, capitulos: [idCapitulo(i, c)] });
      }
    });
    return out.map((l, n) => ({ ...l, key: `c:${n}`, etiqueta: `Capítulo ${miles(n + 1)} de ${miles(out.length)}` }));
  }
  const todos = PLAN_ANUAL.map((g, n) => ({ ...g, key: `a:${n}`, capitulos: capitulosDePasaje(g.pasaje) }));
  const lista = id === 'anual' ? todos : todos.filter((g) => g.ruta === id);
  const nombre = id === 'anual' ? 'Día' : 'Lectura';
  return lista.map((g, n) => ({ key: g.key, pasaje: g.pasaje, capitulos: g.capitulos, etiqueta: `${nombre} ${n + 1} de ${lista.length}` }));
}

const cache = new Map<PlanLectura, Lectura[]>();
export function lecturasDe(id: PlanLectura): Lectura[] {
  let l = cache.get(id);
  if (!l) {
    l = construir(id);
    cache.set(id, l);
  }
  return l;
}

const TODOS_LOS_PLANES: PlanLectura[] = ['variado', 'anual', 'capitulo'];
let porClave: Map<string, string[]> | null = null;

/** Capítulos leídos, juntando lo marcado en cualquier plan. */
export function capitulosLeidos(claves: Iterable<string>): Set<string> {
  if (!porClave) {
    porClave = new Map();
    for (const p of TODOS_LOS_PLANES) for (const l of lecturasDe(p)) porClave.set(l.key, l.capitulos);
  }
  const out = new Set<string>();
  for (const k of claves) {
    // "l:<libro>" = libro completo que la persona ya había leído por su cuenta.
    // "l:<libro>:<hasta>" = de ese libro ya leyó del capítulo 1 al <hasta> (iba a mitad del libro).
    if (k.startsWith('l:')) {
      const [, l, h] = k.split(':');
      const libro = Number(l);
      const hasta = h ? Number(h) : (LIBROS[libro]?.capitulos ?? 0);
      for (let c = 1; c <= hasta; c++) out.add(idCapitulo(libro, c));
      continue;
    }
    for (const c of porClave.get(k) ?? []) out.add(c);
  }
  return out;
}

export interface Avance {
  lecturas: Lectura[];
  leida: (l: Lectura) => boolean;
  /** Capítulos que faltan de una lectura (para "1 de 3 pendiente"). */
  faltan: (l: Lectura) => number;
  total: number;
  hechas: number;
  /** La lectura que toca: la primera sin leer desde el punto de inicio. */
  siguiente: Lectura | null;
  indice: (l: Lectura) => number;
}

export function avanceDe(id: PlanLectura, claves: Iterable<string>, inicio?: number | null): Avance {
  const lecturas = lecturasDe(id);
  const setClaves = new Set(claves);
  const caps = capitulosLeidos(setClaves);
  const leida = (l: Lectura) => setClaves.has(l.key) || (l.capitulos.length > 0 && l.capitulos.every((c) => caps.has(c)));
  const faltan = (l: Lectura) => l.capitulos.filter((c) => !caps.has(c)).length;
  const hechas = lecturas.filter(leida).length;
  const desde = Math.min(Math.max(inicio ?? 0, 0), lecturas.length);
  const siguiente = lecturas.slice(desde).find((l) => !leida(l)) ?? lecturas.slice(0, desde).find((l) => !leida(l)) ?? null;
  const idx = new Map(lecturas.map((l, i) => [l.key, i]));
  return { lecturas, leida, faltan, total: lecturas.length, hechas, siguiente, indice: (l) => idx.get(l.key) ?? -1 };
}

/** Índice de la primera lectura del plan que incluye ese capítulo (o la siguiente después de él). */
export function indiceDesde(id: PlanLectura, libro: number, capitulo: number): number {
  const lecturas = lecturasDe(id);
  const valor = (c: string) => {
    const [l, n] = c.split(':').map(Number);
    return l * 1000 + n;
  };
  const objetivo = libro * 1000 + capitulo;
  // Primero, la lectura que tiene justo ese capítulo; si no hay, la primera que va después de él.
  const exacta = lecturas.findIndex((l) => l.capitulos.some((c) => valor(c) === objetivo));
  if (exacta !== -1) return exacta;
  const despues = lecturas.findIndex((l) => l.capitulos.some((c) => valor(c) > objetivo));
  return despues === -1 ? 0 : despues;
}
