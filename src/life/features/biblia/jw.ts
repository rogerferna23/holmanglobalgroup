// Enlace a la lectura en la Biblia de estudio (Traducción del Nuevo Mundo) de jw.org.
// Los nombres del plan vienen abreviados en algunos libros; aquí se pasan al nombre que usa jw.org.
const LIBROS_JW: Record<string, string> = {
  '1 Crón': '1-crónicas',
  '2 Crón': '2-crónicas',
  '1 Tesalon': '1-tesalonicenses',
  '2 Tesalon': '2-tesalonicenses',
  Deut: 'deuteronomio',
  Ecles: 'eclesiastés',
  'El Cantar': 'el-cantar-de-los-cantares',
  Lamenta: 'lamentaciones',
  Prov: 'proverbios',
  Revelación: 'apocalipsis',
  Zacarias: 'zacarías',
};

const BASE = 'https://www.jw.org/es/biblioteca/biblia/biblia-estudio/libros/';

/** "Génesis 1-2" → página del capítulo 1 de Génesis. Libros de un solo capítulo ("Judas") → capítulo 1. */
export function enlaceJw(pasaje: string): string {
  // "Abdías/Jonás" o "2 y 3 Juan/Judas": se abre el primer libro.
  const primero = pasaje.split('/')[0].trim().replace(/^2 y 3 Juan$/, '2 Juan');
  const m = primero.match(/^(.+?)(?:\s+(\d+)\D*.*)?$/);
  if (!m) return BASE;
  const libro = m[1].trim();
  const capitulo = m[2] ?? '1';
  const slug = LIBROS_JW[libro] ?? libro.toLowerCase().replace(/\s+/g, '-');
  return `${BASE}${encodeURIComponent(slug)}/${capitulo}/`;
}
