// Los 66 libros de la Biblia en orden, con sus capítulos y el nombre que usa jw.org en sus enlaces.

export interface LibroBiblia {
  nombre: string;
  slug: string;
  capitulos: number;
}

export const LIBROS: readonly LibroBiblia[] = [
  { nombre: 'Génesis', slug: 'génesis', capitulos: 50 },
  { nombre: 'Éxodo', slug: 'éxodo', capitulos: 40 },
  { nombre: 'Levítico', slug: 'levítico', capitulos: 27 },
  { nombre: 'Números', slug: 'números', capitulos: 36 },
  { nombre: 'Deuteronomio', slug: 'deuteronomio', capitulos: 34 },
  { nombre: 'Josué', slug: 'josué', capitulos: 24 },
  { nombre: 'Jueces', slug: 'jueces', capitulos: 21 },
  { nombre: 'Rut', slug: 'rut', capitulos: 4 },
  { nombre: '1 Samuel', slug: '1-samuel', capitulos: 31 },
  { nombre: '2 Samuel', slug: '2-samuel', capitulos: 24 },
  { nombre: '1 Reyes', slug: '1-reyes', capitulos: 22 },
  { nombre: '2 Reyes', slug: '2-reyes', capitulos: 25 },
  { nombre: '1 Crónicas', slug: '1-crónicas', capitulos: 29 },
  { nombre: '2 Crónicas', slug: '2-crónicas', capitulos: 36 },
  { nombre: 'Esdras', slug: 'esdras', capitulos: 10 },
  { nombre: 'Nehemías', slug: 'nehemías', capitulos: 13 },
  { nombre: 'Ester', slug: 'ester', capitulos: 10 },
  { nombre: 'Job', slug: 'job', capitulos: 42 },
  { nombre: 'Salmos', slug: 'salmos', capitulos: 150 },
  { nombre: 'Proverbios', slug: 'proverbios', capitulos: 31 },
  { nombre: 'Eclesiastés', slug: 'eclesiastés', capitulos: 12 },
  { nombre: 'El Cantar de los Cantares', slug: 'el-cantar-de-los-cantares', capitulos: 8 },
  { nombre: 'Isaías', slug: 'isaías', capitulos: 66 },
  { nombre: 'Jeremías', slug: 'jeremías', capitulos: 52 },
  { nombre: 'Lamentaciones', slug: 'lamentaciones', capitulos: 5 },
  { nombre: 'Ezequiel', slug: 'ezequiel', capitulos: 48 },
  { nombre: 'Daniel', slug: 'daniel', capitulos: 12 },
  { nombre: 'Oseas', slug: 'oseas', capitulos: 14 },
  { nombre: 'Joel', slug: 'joel', capitulos: 3 },
  { nombre: 'Amós', slug: 'amós', capitulos: 9 },
  { nombre: 'Abdías', slug: 'abdías', capitulos: 1 },
  { nombre: 'Jonás', slug: 'jonás', capitulos: 4 },
  { nombre: 'Miqueas', slug: 'miqueas', capitulos: 7 },
  { nombre: 'Nahúm', slug: 'nahúm', capitulos: 3 },
  { nombre: 'Habacuc', slug: 'habacuc', capitulos: 3 },
  { nombre: 'Sofonías', slug: 'sofonías', capitulos: 3 },
  { nombre: 'Ageo', slug: 'ageo', capitulos: 2 },
  { nombre: 'Zacarías', slug: 'zacarías', capitulos: 14 },
  { nombre: 'Malaquías', slug: 'malaquías', capitulos: 4 },
  { nombre: 'Mateo', slug: 'mateo', capitulos: 28 },
  { nombre: 'Marcos', slug: 'marcos', capitulos: 16 },
  { nombre: 'Lucas', slug: 'lucas', capitulos: 24 },
  { nombre: 'Juan', slug: 'juan', capitulos: 21 },
  { nombre: 'Hechos', slug: 'hechos', capitulos: 28 },
  { nombre: 'Romanos', slug: 'romanos', capitulos: 16 },
  { nombre: '1 Corintios', slug: '1-corintios', capitulos: 16 },
  { nombre: '2 Corintios', slug: '2-corintios', capitulos: 13 },
  { nombre: 'Gálatas', slug: 'gálatas', capitulos: 6 },
  { nombre: 'Efesios', slug: 'efesios', capitulos: 6 },
  { nombre: 'Filipenses', slug: 'filipenses', capitulos: 4 },
  { nombre: 'Colosenses', slug: 'colosenses', capitulos: 4 },
  { nombre: '1 Tesalonicenses', slug: '1-tesalonicenses', capitulos: 5 },
  { nombre: '2 Tesalonicenses', slug: '2-tesalonicenses', capitulos: 3 },
  { nombre: '1 Timoteo', slug: '1-timoteo', capitulos: 6 },
  { nombre: '2 Timoteo', slug: '2-timoteo', capitulos: 4 },
  { nombre: 'Tito', slug: 'tito', capitulos: 3 },
  { nombre: 'Filemón', slug: 'filemón', capitulos: 1 },
  { nombre: 'Hebreos', slug: 'hebreos', capitulos: 13 },
  { nombre: 'Santiago', slug: 'santiago', capitulos: 5 },
  { nombre: '1 Pedro', slug: '1-pedro', capitulos: 5 },
  { nombre: '2 Pedro', slug: '2-pedro', capitulos: 3 },
  { nombre: '1 Juan', slug: '1-juan', capitulos: 5 },
  { nombre: '2 Juan', slug: '2-juan', capitulos: 1 },
  { nombre: '3 Juan', slug: '3-juan', capitulos: 1 },
  { nombre: 'Judas', slug: 'judas', capitulos: 1 },
  { nombre: 'Apocalipsis', slug: 'apocalipsis', capitulos: 22 },
];

/** Nombres cortos o antiguos que aparecen en el plan de 93 semanas. */
const ALIAS: Record<string, string> = {
  Deut: 'Deuteronomio',
  '1 Crón': '1 Crónicas',
  '2 Crón': '2 Crónicas',
  Ecles: 'Eclesiastés',
  'El Cantar': 'El Cantar de los Cantares',
  Lamenta: 'Lamentaciones',
  Prov: 'Proverbios',
  Revelación: 'Apocalipsis',
  Zacarias: 'Zacarías',
  '1 Tesalon': '1 Tesalonicenses',
  '2 Tesalon': '2 Tesalonicenses',
};

const POR_NOMBRE = new Map(LIBROS.map((l, i) => [l.nombre.toLowerCase(), i]));

/** Índice del libro (0 = Génesis) a partir de su nombre o abreviatura. -1 si no se reconoce. */
export function indiceLibro(nombre: string): number {
  const n = ALIAS[nombre.trim()] ?? nombre.trim();
  return POR_NOMBRE.get(n.toLowerCase()) ?? -1;
}

/** Identificador de un capítulo: "libro:capítulo" (ej. "0:1" = Génesis 1). */
export const idCapitulo = (libro: number, cap: number) => `${libro}:${cap}`;

/**
 * Capítulos que cubre un pasaje: "Génesis 1-2", "Job 1", "Salmos 116-119:63", "Salmos 119:64-176",
 * "Tito" (libro entero) o varios libros unidos con "/" ("Abdías/Jonás", "2 y 3 Juan/Judas").
 */
export function capitulosDePasaje(pasaje: string): string[] {
  const partes = pasaje
    .replace(/^2 y 3 Juan/, '2 Juan/3 Juan')
    .split('/')
    .map((p) => p.trim());
  const out: string[] = [];
  for (const p of partes) {
    const m = p.match(/^(.+?)(?:\s+(\d+)(?::\d+)?(?:-(\d+)(?::\d+)?)?)?$/);
    if (!m) continue;
    const libro = indiceLibro(m[1]);
    if (libro < 0) continue;
    if (!m[2]) {
      for (let c = 1; c <= LIBROS[libro].capitulos; c++) out.push(idCapitulo(libro, c));
      continue;
    }
    const desde = Number(m[2]);
    // "119:64-176" son versículos del mismo capítulo, no capítulos.
    const hasta = m[3] && !/^\d+:\d+-/.test(p.split(' ').pop() ?? '') ? Number(m[3]) : desde;
    for (let c = desde; c <= hasta; c++) out.push(idCapitulo(libro, c));
  }
  return out;
}
