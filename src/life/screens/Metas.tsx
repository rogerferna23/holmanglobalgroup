import { useMemo, useState } from 'react';
import { Button, Empty, Screen, areaColor } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { useAppData } from '../lib/AppData';
import type { AreaId, Goal } from '../lib/types';
import { GoalCard } from '../features/metas/GoalCard';
import { GoalSheet } from '../features/metas/GoalSheet';
import { MetasAyuda } from '../features/metas/MetasAyuda';
import { syncCompletion } from '../features/metas/goalLogic';
import '../features/metas/metas.css';

type SheetState = { mode: 'new' } | { mode: 'edit'; goal: Goal } | null;

export default function Metas() {
  const { profile, goals, store, refresh } = useAppData();
  const areas = useMemo(() => profile?.areas ?? [], [profile]);
  const [filter, setFilter] = useState<AreaId | 'todas'>('todas');
  const [sheet, setSheet] = useState<SheetState>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(
    () => goals.filter((g) => areas.includes(g.areaId) && (filter === 'todas' || g.areaId === filter)),
    [goals, areas, filter],
  );
  const enCurso = visible
    .filter((g) => !g.completadaEn)
    .sort((a, b) => (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999') || a.creadoEn.localeCompare(b.creadoEn));
  const cumplidas = visible
    .filter((g) => g.completadaEn)
    .sort((a, b) => (b.completadaEn ?? '').localeCompare(a.completadaEn ?? ''));

  async function save(next: Goal) {
    try {
      await store.saveGoal(next);
      await refresh();
      setError(null);
    } catch {
      setError('No se pudo guardar el cambio. Revisa tu conexión e intenta de nuevo.');
    }
  }

  /** Cambio de avance: se marca o se reabre sola según el objetivo. */
  function progress(next: Goal) {
    const prev = goals.find((g) => g.id === next.id) ?? null;
    void save(syncCompletion(prev, next));
  }

  if (areas.length === 0) {
    return (
      <Screen title="Metas">
        <Empty>Activa al menos un área de tu vida en tu perfil para crear metas.</Empty>
      </Screen>
    );
  }

  const defaultArea: AreaId = filter !== 'todas' ? filter : areas[0];
  const hasAny = goals.some((g) => areas.includes(g.areaId));
  const card = (g: Goal) => (
    <GoalCard key={g.id} goal={g} onProgress={progress} onSaveRaw={(n) => void save(n)} onEdit={() => setSheet({ mode: 'edit', goal: g })} />
  );

  return (
    <Screen title="Metas" subtitle="Lo que quieres lograr, paso a paso.">
      <MetasAyuda />
      <div className="mt-filter" role="toolbar" aria-label="Filtrar por área">
        <button type="button" className="mt-chip" aria-pressed={filter === 'todas'} onClick={() => setFilter('todas')}>
          Todas
        </button>
        {areas.map((a) => (
          <button key={a} type="button" className="mt-chip" aria-pressed={filter === a} onClick={() => setFilter(a)}>
            <span className="ui-dot" style={{ background: areaColor(a) }} />
            {AREA_BY_ID[a].nombre}
          </button>
        ))}
      </div>

      <Button block onClick={() => setSheet({ mode: 'new' })}>
        Crear meta
      </Button>

      {error && <p className="mt-error" role="alert">{error}</p>}

      {!hasAny ? (
        <Empty>Aún no tienes metas. Crea la primera: algo concreto que quieras lograr, como leer 12 libros o ahorrar para un viaje.</Empty>
      ) : visible.length === 0 ? (
        <Empty>Todavía no tienes metas en {filter !== 'todas' ? AREA_BY_ID[filter].nombre : 'esta área'}.</Empty>
      ) : (
        <>
          <section className="mt-section" aria-labelledby="mt-en-curso">
            <h2 id="mt-en-curso" className="mt-section-title">
              En curso <span>{enCurso.length}</span>
            </h2>
            {enCurso.length === 0 ? <p className="ui-muted">No te quedan metas en curso aquí. Buen trabajo.</p> : enCurso.map(card)}
          </section>

          {cumplidas.length > 0 && (
            <section className="mt-section" aria-labelledby="mt-cumplidas">
              <h2 id="mt-cumplidas" className="mt-section-title">
                Cumplidas <span>{cumplidas.length}</span>
              </h2>
              {cumplidas.map(card)}
            </section>
          )}
        </>
      )}

      {sheet && (
        <GoalSheet
          key={sheet.mode === 'edit' ? sheet.goal.id : 'new'}
          goal={sheet.mode === 'edit' ? sheet.goal : null}
          areas={areas}
          defaultArea={defaultArea}
          onClose={() => setSheet(null)}
          onSave={async (g) => {
            const prev = sheet.mode === 'edit' ? sheet.goal : null;
            await store.saveGoal(syncCompletion(prev, g));
            await refresh();
            setSheet(null);
          }}
          onDelete={async (id) => {
            await store.deleteGoal(id);
            await refresh();
            setSheet(null);
          }}
        />
      )}
    </Screen>
  );
}
