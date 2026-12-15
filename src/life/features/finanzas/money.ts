import type { MovementTipo } from '../../lib/types';
import { parseKey } from '../../lib/dates';

// PENDIENTE: la moneda debería ser un ajuste del perfil. Por ahora, pesos colombianos.
const MONEY = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function formatMoney(n: number): string {
  return MONEY.format(n);
}

export const CATEGORIAS: Record<MovementTipo, string[]> = {
  gasto: ['Comida', 'Transporte', 'Hogar', 'Salud', 'Ocio', 'Deudas', 'Otro'],
  ingreso: ['Salario', 'Ventas', 'Negocio', 'Otro'],
};

/** Mes como 'YYYY-MM'. */
export type MonthKey = string;

export function monthOf(dateKey: string): MonthKey {
  return dateKey.slice(0, 7);
}

export function shiftMonth(m: MonthKey, n: number): MonthKey {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(m: MonthKey): string {
  const s = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(parseKey(`${m}-01`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Solo dígitos, como número entero positivo (los pesos no llevan decimales). */
export function parseAmount(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function formatAmountInput(raw: string): string {
  const n = parseAmount(raw);
  return n ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(n) : '';
}
