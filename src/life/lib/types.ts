// Contrato de datos de ECOS Life. Lo usan la app (modo local) y Supabase por igual.
// Cambiarlo afecta a todos los módulos: ver ARCHITECTURE.md antes de tocarlo.

export type AreaId = 'salud' | 'espiritualidad' | 'finanzas' | 'relaciones' | 'crecimiento' | 'trabajo';

/** 0 = domingo … 6 = sábado (igual que Date.getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Tema = 'oscuro' | 'claro' | 'sistema';

/** Fecha local en formato 'YYYY-MM-DD'. Ver lib/dates.ts. */
export type DateKey = string;

/** Planes de lectura bíblica (todos diarios). */
export type PlanLectura = 'variado' | 'anual' | 'capitulo' | 'israel' | 'congregacion';

export interface Profile {
  /** Igual al id del usuario autenticado. */
  id: string;
  nombre: string;
  /** A qué se dedica (ej. "Coach · Emprendedor"). Sale en la tarjeta de Hoy. */
  ocupacion?: string;
  tema: Tema;
  /** Áreas que la persona activó, en el orden en que las muestra. */
  areas: AreaId[];
  /** Activa el plan de lectura bíblica dentro de Espiritualidad. */
  planBiblico: boolean;
  /** Plan de lectura elegido (ver features/biblia/planes.ts). */
  planLectura: PlanLectura;
  /** Desde qué lectura del plan empieza (si ya venía leyendo). */
  planInicio: number | null;
  onboardingCompleto: boolean;
  creadoEn: string; // ISO
}

/** Momento del día en que se hace un hábito. Sin valor = en cualquier momento. */
export type Momento = 'manana' | 'tarde' | 'noche' | 'cualquiera';

/** Personalización de un hábito para un día puntual (ej. lunes 6:00, "Pierna"). */
export interface DiaHabito {
  /** Hora "HH:MM" (24 h). */
  hora?: string;
  /** Detalle de ese día, ej. "Pierna", "Cardio 30 min". */
  detalle?: string;
}

export interface Habit {
  id: string;
  areaId: AreaId;
  nombre: string;
  xp: number;
  /** Días en que toca el hábito. Un día sin hábitos de racha es día de descanso: no suma ni rompe. */
  dias: Weekday[];
  /** Si cuenta para la racha diaria. */
  cuentaRacha: boolean;
  /** Mañana, tarde o noche; ordena la pantalla Hoy. Opcional: los hábitos viejos no lo tienen. */
  momento?: Momento;
  /** Hora y detalle distintos según el día. Opcional. */
  porDia?: Partial<Record<Weekday, DiaHabito>>;
  archivado: boolean;
  orden: number;
  creadoEn: string; // ISO
}

export interface HabitLog {
  habitId: string;
  fecha: DateKey;
}

export type GoalTipo = 'numerica' | 'pasos';

export interface GoalStep {
  id: string;
  texto: string;
  hecho: boolean;
}

export interface Goal {
  id: string;
  areaId: AreaId;
  titulo: string;
  descripcion: string;
  tipo: GoalTipo;
  /** Solo metas numéricas: valor a alcanzar (ej. 12 libros). */
  objetivo: number | null;
  /** Solo metas numéricas: avance actual. */
  actual: number;
  /** Solo metas numéricas: unidad visible (libros, km, $…). */
  unidad: string;
  /** Solo metas por pasos. */
  pasos: GoalStep[];
  fechaLimite: DateKey | null;
  xp: number;
  completadaEn: string | null; // ISO
  creadoEn: string; // ISO
}

export type Energia = 1 | 2 | 3 | 4 | 5;

export interface JournalEntry {
  id: string;
  fecha: DateKey;
  gratitud: string;
  mejorDelDia: string;
  aprendizaje: string;
  energia: Energia;
  creadoEn: string; // ISO
}

export type MovementTipo = 'ingreso' | 'gasto';

export interface Movement {
  id: string;
  tipo: MovementTipo;
  /** Valor positivo; el tipo dice si suma o resta. */
  monto: number;
  categoria: string;
  nota: string;
  fecha: DateKey;
  creadoEn: string; // ISO
}

export interface AchievementUnlock {
  logroId: string;
  desbloqueadoEn: string; // ISO
}

/**
 * Clave de una lectura del plan bíblico: `${semana}_${dia}`.
 * semana = 0..92 (índice en BIBLIA_PLAN), dia = 0..6 (0 = lunes, columna del plan).
 */
export type BibleReadingKey = string;

/** Todo lo que la app tiene cargado de un usuario. */
export interface AppSnapshot {
  profile: Profile | null;
  habits: Habit[];
  logs: HabitLog[];
  goals: Goal[];
  journal: JournalEntry[];
  movements: Movement[];
  bibleReadings: BibleReadingKey[];
  achievements: AchievementUnlock[];
}
