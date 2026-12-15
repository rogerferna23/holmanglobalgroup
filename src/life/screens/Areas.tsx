import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Button, Card, Empty, Progress, Screen, areaColor } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { AREA_EXTRAS } from '../features/registry';
import { useAppData } from '../lib/AppData';
import { todayKey, weekdayOf } from '../lib/dates';
import { levelOf } from '../lib/game';
import type { AreaId, Goal, Habit } from '../lib/types';
import { useGame } from '../features/core/useGame';
import { AreasSheet } from '../features/core/AreasSheet';
import { HabitSheet } from '../features/core/HabitSheet';
import { daysLabel } from '../features/core/days';
import { IconChevronLeft, IconChevronRight, IconPlus } from '../features/core/icons';
import { ruta } from '../lib/ruta';

export default function Areas() {
  const { profile, habits, logs } = useAppData();
  const stats = useGame();
  const [editando, setEditando] = useState(false);
  const hoy = todayKey();
  const wd = weekdayOf(hoy);
  const hechos = new Set(logs.filter((l) => l.fecha === hoy).map((l) => l.habitId));
  const activas = profile?.areas ?? [];

  return (
    <Screen title="Áreas" subtitle="Cada área sube de nivel con lo que haces en ella.">
      <Button variant="ghost" block onClick={() => setEditando(true)}>
        Activar o desactivar áreas
      </Button>
      {activas.length === 0 && <Empty>No tienes áreas activas.</Empty>}
      <div className="areas-list">
        {activas.map((id) => {
          const area = AREA_BY_ID[id];
          const lv = levelOf(stats.xp.porArea[id]);
          const deHoy = habits.filter((h) => h.areaId === id && !h.archivado && h.dias.includes(wd));
          const listos = deHoy.filter((h) => hechos.has(h.id)).length;
          return (
            <Link key={id} to={ruta(`/areas/${id}`)} className="areas-item" style={{ ['--area' as string]: areaColor(id) }}>
              <span className="areas-item-bar" aria-hidden="true" />
              <span className="areas-item-body">
                <span className="areas-item-top">
                  <strong>{area.nombre}</strong>
                  <span className="areas-item-level">Nivel {lv.nivel}</span>
                </span>
                <span className="areas-item-meter">
                  <i style={{ width: `${Math.min(100, (lv.xpEnNivel / lv.xpParaNivel) * 100)}%` }} />
                </span>
                <span className="ui-muted">
                  {deHoy.length === 0 ? 'Hoy es día de descanso' : `Hoy: ${listos} de ${deHoy.length} hábitos`}
                </span>
              </span>
              <IconChevronRight />
            </Link>
          );
        })}
      </div>
      {editando && <AreasSheet onClose={() => setEditando(false)} />}
    </Screen>
  );
}

function isAreaId(v: string | undefined): v is AreaId {
  return Boolean(v && v in AREA_BY_ID);
}

function goalProgress(g: Goal): { valor: number; max: number; texto: string } {
  if (g.tipo === 'pasos') {
    const hechos = g.pasos.filter((p) => p.hecho).length;
    return { valor: hechos, max: g.pasos.length, texto: `${hechos} de ${g.pasos.length} pasos` };
  }
  const max = g.objetivo ?? 0;
  return { valor: g.actual, max, texto: `${g.actual} de ${max}${g.unidad ? ` ${g.unidad}` : ''}` };
}

export function AreaDetalle() {
  const { areaId } = useParams();
  const { profile, habits, goals, store, refresh } = useAppData();
  const stats = useGame();
  const [sheet, setSheet] = useState<{ habit?: Habit } | null>(null);
  const [verArchivados, setVerArchivados] = useState(false);
  const [activando, setActivando] = useState(false);

  if (!isAreaId(areaId)) return <Navigate to={ruta('/areas')} replace />;

  const area = AREA_BY_ID[areaId];
  const color = areaColor(areaId);
  const activa = profile?.areas.includes(areaId) ?? false;
  const lv = levelOf(stats.xp.porArea[areaId]);
  const propios = habits.filter((h) => h.areaId === areaId).sort((a, b) => a.orden - b.orden);
  const vigentes = propios.filter((h) => !h.archivado);
  const archivados = propios.filter((h) => h.archivado);
  const metas = goals.filter((g) => g.areaId === areaId);
  const Extra = AREA_EXTRAS[areaId];
  const mostrarExtra = !!Extra;

  async function activar() {
    if (!profile) return;
    setActivando(true);
    try {
      await store.saveProfile({ ...profile, areas: [...profile.areas, areaId as AreaId] });
      await refresh();
    } finally {
      setActivando(false);
    }
  }

  return (
    <main className="ui-screen" style={{ ['--area' as string]: color }}>
      <Link to={ruta('/areas')} className="core-back">
        <IconChevronLeft /> Áreas
      </Link>
      <header className="area-head">
        <span className="area-head-bar" aria-hidden="true" />
        <div>
          <h1>{area.nombre}</h1>
          <p className="ui-muted">{area.descripcion}</p>
        </div>
      </header>

      {!activa && (
        <Card>
          <p>Esta área no está activa. Sus hábitos no aparecen en tu día.</p>
          <Button onClick={activar} disabled={activando}>
            {activando ? 'Activando…' : 'Activar esta área'}
          </Button>
        </Card>
      )}

      <Card className="area-level">
        <div className="area-level-row">
          <strong>Nivel {lv.nivel}</strong>
          <span className="ui-muted">{stats.xp.porArea[areaId].toLocaleString('es')} XP en esta área</span>
        </div>
        <Progress value={lv.xpEnNivel} max={lv.xpParaNivel} label={`XP de ${area.nombre}`} />
      </Card>

      <Card title="Hábitos">
        {vigentes.length === 0 ? (
          <p className="ui-muted">Aún no tienes hábitos en esta área.</p>
        ) : (
          <ul className="core-list">
            {vigentes.map((h) => (
              <HabitItem key={h.id} h={h} onOpen={() => setSheet({ habit: h })} />
            ))}
          </ul>
        )}
        <Button variant="ghost" onClick={() => setSheet({})}>
          <IconPlus /> Agregar hábito
        </Button>
        {archivados.length > 0 && (
          <>
            <button type="button" className="core-link-btn" aria-expanded={verArchivados} onClick={() => setVerArchivados(!verArchivados)}>
              {verArchivados ? 'Ocultar archivados' : `Ver archivados (${archivados.length})`}
            </button>
            {verArchivados && (
              <ul className="core-list is-dim">
                {archivados.map((h) => (
                  <HabitItem key={h.id} h={h} onOpen={() => setSheet({ habit: h })} />
                ))}
              </ul>
            )}
          </>
        )}
      </Card>

      <Card title="Metas">
        {metas.length === 0 ? (
          <p className="ui-muted">No tienes metas en esta área.</p>
        ) : (
          <ul className="core-list">
            {metas.map((g) => {
              const p = goalProgress(g);
              return (
                <li key={g.id} className="area-goal">
                  <div className="area-goal-top">
                    <span>{g.titulo}</span>
                    <span className="ui-muted">{g.completadaEn ? 'Cumplida' : p.texto}</span>
                  </div>
                  <Progress value={g.completadaEn ? 1 : p.valor} max={g.completadaEn ? 1 : p.max} label={g.titulo} />
                </li>
              );
            })}
          </ul>
        )}
        <Link to={ruta('/metas')} className="ui-btn ui-btn-ghost">
          Ir a mis metas
        </Link>
      </Card>

      {mostrarExtra && Extra && <Extra />}

      {sheet && <HabitSheet areaId={areaId} habit={sheet.habit} onClose={() => setSheet(null)} />}
    </main>
  );
}

function HabitItem({ h, onOpen }: { h: Habit; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="core-item" onClick={onOpen} aria-label={`Editar ${h.nombre}`}>
        <span className="core-item-body">
          <span className="core-item-title">{h.nombre}</span>
          <span className="ui-muted">
            {daysLabel(h.dias)} · +{h.xp} XP{h.cuentaRacha ? ' · cuenta para la racha' : ''}
            {h.porDia && Object.keys(h.porDia).length > 0 ? ' · 🗓️ por día' : ''}
          </span>
        </span>
        <span className="core-item-editar">Editar</span>
      </button>
    </li>
  );
}
