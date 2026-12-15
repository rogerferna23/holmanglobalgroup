import type { DataStore } from './store/DataStore';
import { createLocalStore } from './store/local';
import { createSupabaseStore } from './store/supabase';

/**
 * ECOS Life dentro del club usa la base del club (tablas life_*) y la sesión del sitio.
 * La vista previa de desarrollo (/ecos/preview/vida) usa el modo local: datos en el navegador.
 * LifeApp fija el modo al montarse.
 */
let modo: 'supabase' | 'local' = 'supabase';

export function setLifeModo(m: 'supabase' | 'local'): void {
  modo = m;
}

export function usaSupabase(): boolean {
  return modo === 'supabase';
}

export function createStore(userId: string): DataStore {
  return usaSupabase() ? createSupabaseStore(userId) : createLocalStore(userId);
}
