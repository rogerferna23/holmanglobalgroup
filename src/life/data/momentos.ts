import type { Momento } from '../lib/types';

// Momentos del día para ordenar los hábitos en la pantalla Hoy.

export const MOMENTOS: { id: Momento; nombre: string; icono: string }[] = [
  { id: 'manana', nombre: 'Mañana', icono: '🌅' },
  { id: 'tarde', nombre: 'Tarde', icono: '☀️' },
  { id: 'noche', nombre: 'Noche', icono: '🌙' },
  { id: 'cualquiera', nombre: 'En cualquier momento', icono: '✨' },
];

/** Momento del día según la hora local: mañana hasta las 12, tarde hasta las 18, luego noche. */
export function momentoActual(d = new Date()): Momento {
  const h = d.getHours();
  if (h < 12) return 'manana';
  if (h < 18) return 'tarde';
  return 'noche';
}
