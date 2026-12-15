import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppSnapshot } from './types';
import type { DataStore } from './store/DataStore';
import type { AuthUser } from './auth/AuthService';
import { createStore } from './backend';

/**
 * Datos del usuario cargados en memoria + el store para modificarlos.
 * Patrón para cambiar algo: `await store.saveX(...)` y luego `await refresh()`.
 */
export interface AppData extends AppSnapshot {
  user: AuthUser;
  store: DataStore;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const EMPTY: AppSnapshot = {
  profile: null,
  habits: [],
  logs: [],
  goals: [],
  journal: [],
  movements: [],
  bibleReadings: [],
  achievements: [],
};

const Ctx = createContext<AppData | null>(null);

export function AppDataProvider({ user, children }: { user: AuthUser; children: ReactNode }) {
  const store = useMemo(() => createStore(user.id), [user.id]);
  const [snap, setSnap] = useState<AppSnapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [profile, habits, logs, goals, journal, movements, bibleReadings, achievements] = await Promise.all([
        store.getProfile(),
        store.listHabits(),
        store.listHabitLogs(),
        store.listGoals(),
        store.listJournal(),
        store.listMovements(),
        store.listBibleReadings(),
        store.listAchievements(),
      ]);
      setSnap({ profile, habits, logs, goals, journal, movements, bibleReadings, achievements });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar tus datos.');
    } finally {
      setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    setLoading(true);
    void refresh();
  }, [refresh]);

  // Mantener iguales el celular, el PC y el iPad: los datos viven en la cuenta, así que al volver a
  // la app y cada 30 s (mientras está a la vista) se vuelven a leer. Si falla (sin internet), se
  // conservan los datos que ya se ven.
  useEffect(() => {
    let enCurso = false;
    const actualizar = async () => {
      if (enCurso || document.hidden) return;
      enCurso = true;
      try {
        const [profile, habits, logs, goals, journal, movements, bibleReadings, achievements] = await Promise.all([
          store.getProfile(),
          store.listHabits(),
          store.listHabitLogs(),
          store.listGoals(),
          store.listJournal(),
          store.listMovements(),
          store.listBibleReadings(),
          store.listAchievements(),
        ]);
        setSnap({ profile, habits, logs, goals, journal, movements, bibleReadings, achievements });
      } catch {
        /* sin conexión: se queda con lo que ya tiene */
      } finally {
        enCurso = false;
      }
    };
    const alVolver = () => {
      if (!document.hidden) void actualizar();
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    window.addEventListener('online', alVolver);
    const cada = window.setInterval(() => void actualizar(), 30000);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('online', alVolver);
      window.clearInterval(cada);
    };
  }, [store]);

  const value = useMemo<AppData>(
    () => ({ ...snap, user, store, loading, error, refresh }),
    [snap, user, store, loading, error, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData debe usarse dentro de <AppDataProvider>');
  return v;
}
