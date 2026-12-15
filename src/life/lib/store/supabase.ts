import type { PostgrestError } from '@supabase/supabase-js';
import type { DataStore } from './DataStore';
import type {
  AchievementUnlock,
  AreaId,
  BibleReadingKey,
  PlanLectura,
  Energia,
  Goal,
  GoalStep,
  GoalTipo,
  Habit,
  HabitLog,
  Momento,
  DiaHabito,
  JournalEntry,
  Movement,
  MovementTipo,
  Profile,
  Tema,
  Weekday,
} from '../types';
import { getSupabase } from '../supabaseClient';

/* -------------------------------------------------------------------------- */
/* Filas tal como están en Postgres (snake_case)                              */
/* -------------------------------------------------------------------------- */

interface ProfileRow {
  id: string;
  nombre: string;
  ocupacion: string | null;
  tema: Tema;
  areas: AreaId[];
  plan_biblico: boolean;
  plan_lectura: PlanLectura | null;
  plan_inicio: number | null;
  onboarding_completo: boolean;
  creado_en: string;
}

interface HabitRow {
  id: string;
  user_id: string;
  area_id: AreaId;
  nombre: string;
  xp: number;
  dias: number[];
  cuenta_racha: boolean;
  momento: Momento | null;
  por_dia: Partial<Record<Weekday, DiaHabito>> | null;
  archivado: boolean;
  orden: number;
  creado_en: string;
}

interface HabitLogRow {
  habit_id: string;
  user_id: string;
  fecha: string;
}

interface GoalRow {
  id: string;
  user_id: string;
  area_id: AreaId;
  titulo: string;
  descripcion: string;
  tipo: GoalTipo;
  objetivo: number | string | null;
  actual: number | string;
  unidad: string;
  pasos: GoalStep[] | null;
  fecha_limite: string | null;
  xp: number;
  completada_en: string | null;
  creado_en: string;
}

interface JournalRow {
  id: string;
  user_id: string;
  fecha: string;
  gratitud: string;
  mejor_del_dia: string;
  aprendizaje: string;
  energia: number;
  creado_en: string;
}

interface MovementRow {
  id: string;
  user_id: string;
  tipo: MovementTipo;
  monto: number | string;
  categoria: string;
  nota: string;
  fecha: string;
  creado_en: string;
}

interface BibleRow {
  user_id: string;
  key: string;
}

interface AchievementRow {
  user_id: string;
  logro_id: string;
  desbloqueado_en: string;
}

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                 */
/* -------------------------------------------------------------------------- */

/** Postgres devuelve '2026-11-05T10:00:00+00:00'; lo dejamos igual que toISOString(). */
function iso(v: string): string {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
}

function isoOrNull(v: string | null): string | null {
  return v == null ? null : iso(v);
}

/** Por si un numeric llega como texto. */
function num(v: number | string): number {
  return typeof v === 'number' ? v : Number(v);
}

/** Error claro en español, con el detalle técnico después del guion. */
function fail(mensaje: string, error: PostgrestError): never {
  throw new Error(`${mensaje} Revisa tu conexión e inténtalo de nuevo. — ${error.message}`);
}

/** Supabase entrega como máximo 1000 filas por consulta; pedimos por páginas. */
const PAGE = 1000;

async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
  mensaje: string,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) fail(mensaje, error);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/* -------------------------------------------------------------------------- */
/* Conversión fila <-> dominio                                                */
/* -------------------------------------------------------------------------- */

const toProfile = (r: ProfileRow): Profile => ({
  id: r.id,
  nombre: r.nombre,
  ocupacion: r.ocupacion ?? '',
  tema: r.tema,
  areas: r.areas ?? [],
  planBiblico: r.plan_biblico,
  planLectura: r.plan_lectura ?? 'variado',
  planInicio: r.plan_inicio ?? null,
  onboardingCompleto: r.onboarding_completo,
  creadoEn: iso(r.creado_en),
});

const toHabit = (r: HabitRow): Habit => ({
  id: r.id,
  areaId: r.area_id,
  nombre: r.nombre,
  xp: r.xp,
  dias: (r.dias ?? []) as Weekday[],
  cuentaRacha: r.cuenta_racha,
  momento: r.momento ?? undefined,
  porDia: r.por_dia ?? undefined,
  archivado: r.archivado,
  orden: r.orden,
  creadoEn: iso(r.creado_en),
});

const habitRow = (h: Habit, userId: string): HabitRow => ({
  id: h.id,
  user_id: userId,
  area_id: h.areaId,
  nombre: h.nombre,
  xp: h.xp,
  dias: h.dias,
  cuenta_racha: h.cuentaRacha,
  momento: h.momento ?? null,
  por_dia: h.porDia && Object.keys(h.porDia).length > 0 ? h.porDia : null,
  archivado: h.archivado,
  orden: h.orden,
  creado_en: h.creadoEn,
});

const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  areaId: r.area_id,
  titulo: r.titulo,
  descripcion: r.descripcion,
  tipo: r.tipo,
  objetivo: r.objetivo == null ? null : num(r.objetivo),
  actual: num(r.actual),
  unidad: r.unidad,
  pasos: r.pasos ?? [],
  fechaLimite: r.fecha_limite,
  xp: r.xp,
  completadaEn: isoOrNull(r.completada_en),
  creadoEn: iso(r.creado_en),
});

const goalRow = (g: Goal, userId: string): GoalRow => ({
  id: g.id,
  user_id: userId,
  area_id: g.areaId,
  titulo: g.titulo,
  descripcion: g.descripcion,
  tipo: g.tipo,
  objetivo: g.objetivo,
  actual: g.actual,
  unidad: g.unidad,
  pasos: g.pasos,
  fecha_limite: g.fechaLimite,
  xp: g.xp,
  completada_en: g.completadaEn,
  creado_en: g.creadoEn,
});

const toJournal = (r: JournalRow): JournalEntry => ({
  id: r.id,
  fecha: r.fecha,
  gratitud: r.gratitud,
  mejorDelDia: r.mejor_del_dia,
  aprendizaje: r.aprendizaje,
  energia: r.energia as Energia,
  creadoEn: iso(r.creado_en),
});

const journalRow = (e: JournalEntry, userId: string): JournalRow => ({
  id: e.id,
  user_id: userId,
  fecha: e.fecha,
  gratitud: e.gratitud,
  mejor_del_dia: e.mejorDelDia,
  aprendizaje: e.aprendizaje,
  energia: e.energia,
  creado_en: e.creadoEn,
});

const toMovement = (r: MovementRow): Movement => ({
  id: r.id,
  tipo: r.tipo,
  monto: num(r.monto),
  categoria: r.categoria,
  nota: r.nota,
  fecha: r.fecha,
  creadoEn: iso(r.creado_en),
});

const movementRow = (m: Movement, userId: string): MovementRow => ({
  id: m.id,
  user_id: userId,
  tipo: m.tipo,
  monto: m.monto,
  categoria: m.categoria,
  nota: m.nota,
  fecha: m.fecha,
  creado_en: m.creadoEn,
});

/* -------------------------------------------------------------------------- */
/* Implementación                                                             */
/* -------------------------------------------------------------------------- */

/** DataStore contra Supabase. RLS garantiza que cada persona solo toque sus filas. */
export function createSupabaseStore(userId: string): DataStore {
  const db = getSupabase();

  return {
    /* ---------- Perfil ---------- */
    async getProfile() {
      const { data, error } = await db.from('life_profiles').select('*').eq('id', userId).maybeSingle<ProfileRow>();
      if (error) fail('No pudimos cargar tu perfil.', error);
      return data ? toProfile(data) : null;
    },
    async saveProfile(p) {
      // El perfil siempre es del usuario de la sesión (id = userId).
      const row: ProfileRow = {
        id: userId,
        nombre: p.nombre,
        ocupacion: p.ocupacion?.trim() || null,
        tema: p.tema,
        areas: p.areas,
        plan_biblico: p.planBiblico,
        plan_lectura: p.planLectura ?? 'variado',
        plan_inicio: p.planInicio ?? null,
        onboarding_completo: p.onboardingCompleto,
        creado_en: p.creadoEn,
      };
      const { error } = await db.from('life_profiles').upsert(row, { onConflict: 'id' });
      if (error) fail('No pudimos guardar tu perfil.', error);
    },

    /* ---------- Hábitos ---------- */
    async listHabits() {
      const rows = await fetchAll<HabitRow>(
        (from, to) =>
          db.from('life_habits').select('*').eq('user_id', userId).order('orden').order('id').range(from, to),
        'No pudimos cargar tus hábitos.',
      );
      return rows.map(toHabit);
    },
    async saveHabit(h) {
      const { error } = await db.from('life_habits').upsert(habitRow(h, userId), { onConflict: 'id' });
      if (error) fail('No pudimos guardar el hábito.', error);
    },
    async deleteHabit(id) {
      // Sus registros diarios se borran solos (on delete cascade).
      const { error } = await db.from('life_habits').delete().eq('id', id).eq('user_id', userId);
      if (error) fail('No pudimos borrar el hábito.', error);
    },

    /* ---------- Registros de hábitos ---------- */
    async listHabitLogs() {
      const rows = await fetchAll<HabitLogRow>(
        (from, to) =>
          db
            .from('life_habit_logs')
            .select('habit_id, user_id, fecha')
            .eq('user_id', userId)
            .order('fecha')
            .order('habit_id')
            .range(from, to),
        'No pudimos cargar tus hábitos cumplidos.',
      );
      return rows.map((r): HabitLog => ({ habitId: r.habit_id, fecha: r.fecha }));
    },
    async setHabitDone(habitId, fecha, hecho) {
      if (hecho) {
        // Si ya estaba marcado, no pasa nada (on conflict do nothing).
        const row: HabitLogRow = { habit_id: habitId, user_id: userId, fecha };
        const { error } = await db
          .from('life_habit_logs')
          .upsert(row, { onConflict: 'habit_id,fecha', ignoreDuplicates: true });
        if (error) fail('No pudimos marcar el hábito como hecho.', error);
      } else {
        const { error } = await db
          .from('life_habit_logs')
          .delete()
          .eq('habit_id', habitId)
          .eq('fecha', fecha)
          .eq('user_id', userId);
        if (error) fail('No pudimos desmarcar el hábito.', error);
      }
    },

    /* ---------- Metas ---------- */
    async listGoals() {
      const rows = await fetchAll<GoalRow>(
        (from, to) =>
          db.from('life_goals').select('*').eq('user_id', userId).order('creado_en').order('id').range(from, to),
        'No pudimos cargar tus metas.',
      );
      return rows.map(toGoal);
    },
    async saveGoal(g) {
      const { error } = await db.from('life_goals').upsert(goalRow(g, userId), { onConflict: 'id' });
      if (error) fail('No pudimos guardar la meta.', error);
    },
    async deleteGoal(id) {
      const { error } = await db.from('life_goals').delete().eq('id', id).eq('user_id', userId);
      if (error) fail('No pudimos borrar la meta.', error);
    },

    /* ---------- Diario ---------- */
    async listJournal() {
      const rows = await fetchAll<JournalRow>(
        (from, to) =>
          db
            .from('life_journal_entries')
            .select('*')
            .eq('user_id', userId)
            .order('fecha')
            .order('creado_en')
            .order('id')
            .range(from, to),
        'No pudimos cargar tu diario.',
      );
      return rows.map(toJournal);
    },
    async saveJournal(e) {
      const { error } = await db.from('life_journal_entries').upsert(journalRow(e, userId), { onConflict: 'id' });
      if (error) fail('No pudimos guardar tu entrada del diario.', error);
    },
    async deleteJournal(id) {
      const { error } = await db.from('life_journal_entries').delete().eq('id', id).eq('user_id', userId);
      if (error) fail('No pudimos borrar la entrada del diario.', error);
    },

    /* ---------- Finanzas ---------- */
    async listMovements() {
      const rows = await fetchAll<MovementRow>(
        (from, to) =>
          db
            .from('life_movements')
            .select('*')
            .eq('user_id', userId)
            .order('fecha')
            .order('creado_en')
            .order('id')
            .range(from, to),
        'No pudimos cargar tus movimientos de dinero.',
      );
      return rows.map(toMovement);
    },
    async saveMovement(m) {
      const { error } = await db.from('life_movements').upsert(movementRow(m, userId), { onConflict: 'id' });
      if (error) fail('No pudimos guardar el movimiento.', error);
    },
    async deleteMovement(id) {
      const { error } = await db.from('life_movements').delete().eq('id', id).eq('user_id', userId);
      if (error) fail('No pudimos borrar el movimiento.', error);
    },

    /* ---------- Plan bíblico ---------- */
    async listBibleReadings() {
      const rows = await fetchAll<BibleRow>(
        (from, to) =>
          db.from('life_bible_readings').select('user_id, key').eq('user_id', userId).order('key').range(from, to),
        'No pudimos cargar tus lecturas bíblicas.',
      );
      return rows.map((r): BibleReadingKey => r.key);
    },
    async setBibleReading(key, leida) {
      if (leida) {
        const row: BibleRow = { user_id: userId, key };
        const { error } = await db
          .from('life_bible_readings')
          .upsert(row, { onConflict: 'user_id,key', ignoreDuplicates: true });
        if (error) fail('No pudimos marcar la lectura.', error);
      } else {
        const { error } = await db.from('life_bible_readings').delete().eq('user_id', userId).eq('key', key);
        if (error) fail('No pudimos desmarcar la lectura.', error);
      }
    },

    /* ---------- Logros ---------- */
    async listAchievements() {
      const rows = await fetchAll<AchievementRow>(
        (from, to) =>
          db
            .from('life_achievements')
            .select('user_id, logro_id, desbloqueado_en')
            .eq('user_id', userId)
            .order('desbloqueado_en')
            .order('logro_id')
            .range(from, to),
        'No pudimos cargar tus logros.',
      );
      return rows.map((r): AchievementUnlock => ({ logroId: r.logro_id, desbloqueadoEn: iso(r.desbloqueado_en) }));
    },
    async unlockAchievement(logroId, desbloqueadoEn) {
      // ignoreDuplicates: si ya estaba desbloqueado, se conserva la fecha original.
      const row: AchievementRow = { user_id: userId, logro_id: logroId, desbloqueado_en: desbloqueadoEn };
      const { error } = await db
        .from('life_achievements')
        .upsert(row, { onConflict: 'user_id,logro_id', ignoreDuplicates: true });
      if (error) fail('No pudimos guardar tu logro.', error);
    },
  };
}
