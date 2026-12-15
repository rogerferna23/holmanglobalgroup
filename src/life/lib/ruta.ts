/**
 * Rutas de ECOS Life dentro del sitio. Las pantallas escriben rutas como en la app
 * original ('/', '/areas', '/metas'…) y esto les pone delante la base donde está montada
 * (el panel del club o la vista previa). LifeApp la fija al montarse.
 */
let base = '/ecos/panel/vida';

export function setLifeBase(b: string): void {
  base = b.replace(/\/$/, '');
}

export function ruta(p: string): string {
  return p === '/' ? base : `${base}${p}`;
}

/** El elemento que envuelve a ECOS Life: ahí viven su tema, su acento y sus estilos. */
export function lifeRaiz(): HTMLElement {
  return document.querySelector<HTMLElement>('.life-root') ?? document.body;
}
