/**
 * Rutas de ECOS Life dentro del sitio. Las pantallas escriben rutas como en la app
 * original ('/', '/areas', '/metas'…) y esto les pone delante la base donde está montada
 * (el panel del club o la vista previa). '/' es «Hoy», que en el panel es la portada
 * (el botón Hoy), no /vida. LifeApp las fija al montarse.
 */
let base = '/ecos/panel/vida';
let inicio = '/ecos/panel';

export function setLifeBase(b: string, hoy?: string): void {
  base = b.replace(/\/$/, '');
  inicio = (hoy ?? b).replace(/\/$/, '') || '/';
}

export function ruta(p: string): string {
  return p === '/' ? inicio : `${base}${p}`;
}

/** El elemento que envuelve a ECOS Life: ahí viven su tema, su acento y sus estilos. */
export function lifeRaiz(): HTMLElement {
  return document.querySelector<HTMLElement>('.life-root') ?? document.body;
}
