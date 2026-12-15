import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppData } from '../../lib/AppData';
import { nowIso } from '../../lib/dates';
import { pendingUnlocks, type Logro } from '../../lib/game';
import { useGame } from './useGame';

/**
 * Guarda los logros recién cumplidos y refresca una sola vez.
 * Idempotente: cada logro se intenta una vez por sesión (aunque falle), así no hay bucles.
 * Devuelve los logros que se acaban de desbloquear (para mostrar un aviso).
 */
export function useAchievementSync(): { nuevos: Logro[]; descartar: () => void } {
  const data = useAppData();
  const stats = useGame();
  const intentados = useRef(new Set<string>());
  const [nuevos, setNuevos] = useState<Logro[]>([]);
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const { loading, error, store, refresh } = data;
  const pendientes = loading || error || !data.profile?.onboardingCompleto ? [] : pendingUnlocks(data, stats);
  const clave = pendientes
    .map((l) => l.id)
    .filter((id) => !intentados.current.has(id))
    .join(',');

  useEffect(() => {
    if (!clave) return;
    const ids = clave.split(',');
    ids.forEach((id) => intentados.current.add(id));
    const logros = pendientes.filter((l) => ids.includes(l.id));
    void (async () => {
      const fecha = nowIso();
      const ok: string[] = [];
      for (const id of ids) {
        try {
          await store.unlockAchievement(id, fecha);
          ok.push(id);
        } catch {
          // Se reintenta en la próxima sesión.
        }
      }
      if (ok.length === 0) return;
      await refresh();
      if (montado.current) setNuevos((prev) => [...prev, ...logros.filter((l) => ok.includes(l.id))]);
    })();
    // pendientes se deriva de clave; store y refresh son estables por usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, store, refresh]);

  const descartar = useCallback(() => setNuevos([]), []);
  return { nuevos, descartar };
}
