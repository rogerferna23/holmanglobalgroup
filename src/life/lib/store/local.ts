import type { DataStore } from './DataStore';
import type {
  AchievementUnlock,
  BibleReadingKey,
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  Movement,
  Profile,
} from '../types';

/** Implementación en localStorage, un espacio por usuario. Solo para probar. */
export function createLocalStore(userId: string): DataStore {
  const key = (name: string) => `ecos.v1.${userId}.${name}`;

  function read<T>(name: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key(name));
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  function write<T>(name: string, value: T): void {
    try {
      localStorage.setItem(key(name), JSON.stringify(value));
    } catch {
      // Sin almacenamiento disponible (modo privado): se pierde al recargar.
    }
  }

  function upsert<T extends { id: string }>(name: string, item: T): void {
    const list = read<T[]>(name, []);
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item;
    else list.push(item);
    write(name, list);
  }

  function remove<T extends { id: string }>(name: string, id: string): void {
    write(name, read<T[]>(name, []).filter((x) => x.id !== id));
  }

  return {
    async getProfile() {
      return read<Profile | null>('profile', null);
    },
    async saveProfile(p) {
      write('profile', p);
    },

    async listHabits() {
      return read<Habit[]>('habits', []);
    },
    async saveHabit(h) {
      upsert('habits', h);
    },
    async deleteHabit(id) {
      remove<Habit>('habits', id);
      write('logs', read<HabitLog[]>('logs', []).filter((l) => l.habitId !== id));
    },

    async listHabitLogs() {
      return read<HabitLog[]>('logs', []);
    },
    async setHabitDone(habitId, fecha, hecho) {
      const logs = read<HabitLog[]>('logs', []).filter((l) => !(l.habitId === habitId && l.fecha === fecha));
      if (hecho) logs.push({ habitId, fecha });
      write('logs', logs);
    },

    async listGoals() {
      return read<Goal[]>('goals', []);
    },
    async saveGoal(g) {
      upsert('goals', g);
    },
    async deleteGoal(id) {
      remove<Goal>('goals', id);
    },

    async listJournal() {
      return read<JournalEntry[]>('journal', []);
    },
    async saveJournal(e) {
      upsert('journal', e);
    },
    async deleteJournal(id) {
      remove<JournalEntry>('journal', id);
    },

    async listMovements() {
      return read<Movement[]>('movements', []);
    },
    async saveMovement(m) {
      upsert('movements', m);
    },
    async deleteMovement(id) {
      remove<Movement>('movements', id);
    },

    async listBibleReadings() {
      return read<BibleReadingKey[]>('bible', []);
    },
    async setBibleReading(k, leida) {
      const set = new Set(read<BibleReadingKey[]>('bible', []));
      if (leida) set.add(k);
      else set.delete(k);
      write('bible', [...set]);
    },

    async listAchievements() {
      return read<AchievementUnlock[]>('achievements', []);
    },
    async unlockAchievement(logroId, desbloqueadoEn) {
      const list = read<AchievementUnlock[]>('achievements', []);
      if (!list.some((a) => a.logroId === logroId)) {
        list.push({ logroId, desbloqueadoEn });
        write('achievements', list);
      }
    },
  };
}

/** Borra todo lo guardado localmente de un usuario. */
export function clearLocalStore(userId: string): void {
  const prefix = `ecos.v1.${userId}.`;
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // nada que borrar
  }
}
