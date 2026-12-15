import type { AreaId, Momento, Weekday } from '../lib/types';

export interface HabitSuggestion {
  nombre: string;
  xp: number;
  dias: Weekday[];
  cuentaRacha: boolean;
  momento: Momento;
}

export interface AreaDef {
  id: AreaId;
  nombre: string;
  descripcion: string;
  /** Color del área sobre fondo oscuro. */
  color: string;
  /** Color del área sobre fondo claro (más contraste). */
  colorClaro: string;
  sugerencias: HabitSuggestion[];
}

const TODOS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const ENTRE_SEMANA: Weekday[] = [1, 2, 3, 4, 5];

export const AREAS: AreaDef[] = [
  {
    id: 'salud',
    nombre: 'Salud',
    descripcion: 'Cuerpo, energía y descanso.',
    color: '#4CAF7A',
    colorClaro: '#3E9A68',
    sugerencias: [
      { nombre: 'Ejercicio', xp: 35, dias: ENTRE_SEMANA, cuentaRacha: true, momento: 'manana' },
      { nombre: 'Tomar 2 litros de agua', xp: 15, dias: TODOS, cuentaRacha: false, momento: 'cualquiera' },
      { nombre: 'Dormir 7 horas', xp: 20, dias: TODOS, cuentaRacha: false, momento: 'noche' },
      { nombre: 'Caminar 30 minutos', xp: 25, dias: TODOS, cuentaRacha: false, momento: 'tarde' },
    ],
  },
  {
    id: 'espiritualidad',
    nombre: 'Espiritualidad',
    descripcion: 'Tu relación con Dios y tu paz interior.',
    color: '#8B7BE8',
    colorClaro: '#7A69E0',
    sugerencias: [
      { nombre: 'Lectura bíblica', xp: 30, dias: TODOS, cuentaRacha: true, momento: 'manana' },
      { nombre: 'Oración', xp: 20, dias: TODOS, cuentaRacha: false, momento: 'manana' },
      { nombre: 'Leer el texto diario', xp: 15, dias: TODOS, cuentaRacha: false, momento: 'manana' },
    ],
  },
  {
    id: 'finanzas',
    nombre: 'Finanzas',
    descripcion: 'Ingresos, gastos y ahorro.',
    color: '#E5B33A',
    colorClaro: '#B88A12',
    sugerencias: [
      { nombre: 'Registrar mis gastos', xp: 15, dias: TODOS, cuentaRacha: false, momento: 'noche' },
      { nombre: 'Revisar mi presupuesto', xp: 25, dias: [0], cuentaRacha: false, momento: 'noche' },
    ],
  },
  {
    id: 'relaciones',
    nombre: 'Relaciones',
    descripcion: 'Familia, pareja y amigos.',
    color: '#E8735A',
    colorClaro: '#D9604A',
    sugerencias: [
      { nombre: 'Tiempo de calidad en familia', xp: 20, dias: TODOS, cuentaRacha: false, momento: 'noche' },
      { nombre: 'Llamar o escribir a alguien que quiero', xp: 15, dias: TODOS, cuentaRacha: false, momento: 'tarde' },
    ],
  },
  {
    id: 'crecimiento',
    nombre: 'Crecimiento',
    descripcion: 'Lectura, aprendizaje e idiomas.',
    color: '#4C9BE8',
    colorClaro: '#2F7FCC',
    sugerencias: [
      { nombre: 'Leer 30 minutos', xp: 25, dias: TODOS, cuentaRacha: false, momento: 'noche' },
      { nombre: 'Practicar un idioma', xp: 25, dias: ENTRE_SEMANA, cuentaRacha: false, momento: 'tarde' },
    ],
  },
  {
    id: 'trabajo',
    nombre: 'Trabajo y propósito',
    descripcion: 'Tu carrera, tu negocio y tu misión.',
    color: '#E89A3C',
    colorClaro: '#C97A1E',
    sugerencias: [
      { nombre: 'Hacer la tarea más importante del día', xp: 30, dias: ENTRE_SEMANA, cuentaRacha: false, momento: 'manana' },
      { nombre: 'Planear la semana', xp: 25, dias: [1], cuentaRacha: false, momento: 'manana' },
    ],
  },
];

export const AREA_BY_ID: Record<AreaId, AreaDef> = Object.fromEntries(AREAS.map((a) => [a.id, a])) as Record<
  AreaId,
  AreaDef
>;
