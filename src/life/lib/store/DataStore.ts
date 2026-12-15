import type {
  AchievementUnlock,
  BibleReadingKey,
  DateKey,
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  Movement,
  Profile,
} from '../types';

/**
 * Almacenamiento de un usuario. Hay dos implementaciones con el mismo contrato:
 * - local.ts: localStorage, para probar sin cuenta ni servidor.
 * - supabase.ts: base de datos real, con Row Level Security por usuario.
 *
 * Reglas:
 * - save* es "upsert" por id (crea si no existe, reemplaza si existe).
 * - Los ids se generan en la app con newId() (UUID), así sirven igual en Supabase.
 * - list* devuelve todo lo del usuario actual; la app filtra en memoria.
 */
export interface DataStore {
  getProfile(): Promise<Profile | null>;
  saveProfile(p: Profile): Promise<void>;

  listHabits(): Promise<Habit[]>;
  saveHabit(h: Habit): Promise<void>;
  deleteHabit(id: string): Promise<void>;

  listHabitLogs(): Promise<HabitLog[]>;
  setHabitDone(habitId: string, fecha: DateKey, hecho: boolean): Promise<void>;

  listGoals(): Promise<Goal[]>;
  saveGoal(g: Goal): Promise<void>;
  deleteGoal(id: string): Promise<void>;

  listJournal(): Promise<JournalEntry[]>;
  saveJournal(e: JournalEntry): Promise<void>;
  deleteJournal(id: string): Promise<void>;

  listMovements(): Promise<Movement[]>;
  saveMovement(m: Movement): Promise<void>;
  deleteMovement(id: string): Promise<void>;

  listBibleReadings(): Promise<BibleReadingKey[]>;
  setBibleReading(key: BibleReadingKey, leida: boolean): Promise<void>;

  listAchievements(): Promise<AchievementUnlock[]>;
  unlockAchievement(logroId: string, desbloqueadoEn: string): Promise<void>;
}
