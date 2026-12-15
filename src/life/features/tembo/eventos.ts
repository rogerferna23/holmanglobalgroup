/** Avisos que recibe Tembo desde cualquier parte de la app. */
export const EVENTO_TEMBO = 'ecos-tembo';

export type AvisoTembo = { tipo: 'xp'; xp: number } | { tipo: 'biblia' } | { tipo: 'nivel'; nivel: number };

export function avisarTembo(aviso: AvisoTembo) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<AvisoTembo>(EVENTO_TEMBO, { detail: aviso }));
}
