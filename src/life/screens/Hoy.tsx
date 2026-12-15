import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CheckRow, Empty, Progress, areaColor } from '../components/ui';
import { MOMENTOS, momentoActual } from '../data/momentos';
import { useAppData } from '../lib/AppData';
import { addDays, parseKey, todayKey, weekdayOf } from '../lib/dates';
import type { Habit } from '../lib/types';
import { useGame } from '../features/core/useGame';
import { StreakCard } from '../features/core/StreakCard';
import { flotarXp } from '../features/core/celebrations';
import { celebrar } from '../features/core/sonidos';
import { BibliaHoy } from '../features/biblia/BibliaHoy';
import { ESLOGAN } from '../data/marca';
import { Tembo } from '../features/tembo/Tembo';
import { ResumenSemanal } from '../features/tembo/ResumenSemanal';
import { resumenDelDia } from '../features/core/porDia';
import { IconChevronRight } from '../features/core/icons';
import { LogoIcon } from '../components/Logo';
import { useTheme } from '../features/core/theme';
import { AREA_BY_ID } from '../data/areas';
import { avanceDe } from '../features/biblia/planes';
import { ruta } from '../lib/ruta';

// Frases originales de ECOS Life (se elige una por fecha).
const FRASES = [
  'Lo pequeño que haces hoy es lo grande que verás mañana.',
  'No necesitas un día perfecto, solo un paso más que ayer.',
  'La constancia no hace ruido, pero construye todo.',
  'Cuida tu cuerpo, tu fe y tu gente: lo demás se ordena.',
  'Hoy cuenta. Aunque sea un poco, cuenta.',
  'Tu disciplina de hoy es la libertad de tu futuro.',
  'Empieza donde estás, con lo que tienes.',
  'Un hábito es una promesa que te cumples a ti.',
  'Descansar también es parte del camino.',
  'El progreso se nota cuando miras hacia atrás, no cada mañana.',
  'Haz lo importante primero; lo urgente siempre encuentra espacio.',
  'Agradecer cambia la forma en que ves el mismo día.',
  'Paso a paso también se llega lejos.',
  'Tu vida en equilibrio se arma un día a la vez.',
  'Si fallaste ayer, hoy es un buen día para volver.',
];

function fraseDelDia(key: string): string {
  const d = parseKey(key);
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return FRASES[((n % FRASES.length) + FRASES.length) % FRASES.length];
}

function saludo(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function diasHasta(key: string, hoy: string): number {
  return Math.round((parseKey(key).getTime() - parseKey(hoy).getTime()) / 86400000);
}

export default function Hoy() {
  const { profile, habits, logs, journal, goals, bibleReadings, store, refresh } = useAppData();
  const { aplicado } = useTheme();
  const stats = useGame();
  const hoy = todayKey();
  const wd = weekdayOf(hoy);
  const [pendiente, setPendiente] = useState<Record<string, boolean>>({});

  const activas = profile?.areas ?? [];
  const hechosHoy = new Set(logs.filter((l) => l.fecha === hoy).map((l) => l.habitId));
  const deHoy = habits
    .filter((h) => !h.archivado && activas.includes(h.areaId) && h.dias.includes(wd))
    .sort((a, b) => a.orden - b.orden);
  // Agrupados por momento del día (mañana, tarde, noche, cualquiera).
  const ahora = momentoActual();
  // Dentro de cada momento, primero los que tienen hora hoy (en orden de hora).
  const horaHoy = (h: Habit) => h.porDia?.[wd]?.hora || '99:99';
  const grupos = MOMENTOS.map((m) => ({
    momento: m,
    lista: deHoy.filter((h) => (h.momento ?? 'cualquiera') === m.id).sort((a, b) => (horaHoy(a) < horaHoy(b) ? -1 : horaHoy(a) > horaHoy(b) ? 1 : 0)),
  })).filter(
    (g) => g.lista.length > 0,
  );
  const tieneHabitos = habits.some((h) => !h.archivado && activas.includes(h.areaId));

  const hecho = (h: Habit) => pendiente[h.id] ?? hechosHoy.has(h.id);
  const total = deHoy.length;
  const completos = deHoy.filter(hecho).length;

  async function toggle(h: Habit) {
    if (h.id in pendiente) return;
    const next = !hecho(h);
    if (next) {
      flotarXp(h.xp);
      // ¿Con este se completa la racha de hoy? Entonces suena la celebración grande.
      const deRacha = deHoy.filter((x) => x.cuentaRacha);
      const completaRacha = h.cuentaRacha && deRacha.every((x) => x.id === h.id || hecho(x));
      celebrar(completaRacha ? 'racha' : 'habito');
    }
    setPendiente((p) => ({ ...p, [h.id]: next }));
    try {
      await store.setHabitDone(h.id, hoy, next);
      await refresh();
    } catch {
      // Si falla, la casilla vuelve a su estado guardado.
    } finally {
      setPendiente((p) => {
        const c = { ...p };
        delete c[h.id];
        return c;
      });
    }
  }

  const escribioHoy = journal.some((e) => e.fecha === hoy);
  const proxima = goals
    .filter((g) => !g.completadaEn && g.fechaLimite && g.fechaLimite >= hoy)
    .sort((a, b) => (a.fechaLimite! < b.fechaLimite! ? -1 : 1))[0];

  const { nivel, rango, xpEnNivel, xpParaNivel } = stats.nivel;
  const xpHoy = deHoy.filter(hecho).reduce((n, h) => n + (h.xp || 0), 0);
  const xpPosible = deHoy.reduce((n, h) => n + (h.xp || 0), 0);
  const bibliaPct = profile?.planBiblico
    ? (() => {
        const av = avanceDe(profile.planLectura ?? 'variado', bibleReadings, profile.planInicio);
        return Math.round((av.hechas / av.total) * 100);
      })()
    : null;
  // Misión del día: el primer hábito pendiente, empezando por los que cuentan para la racha.
  const pendientes = deHoy.filter((h) => !hecho(h));
  const mision = pendientes.find((h) => h.cuentaRacha) ?? pendientes[0];
  const maxArea = Math.max(100, ...activas.map((a) => stats.xp.porArea[a] ?? 0));

  return (
    <main className="ui-screen hoy-screen">
      <header className="hoy-marca">
        <LogoIcon size={56} variant={aplicado} />
        <div>
          <div className="hoy-marca-nombre">
            ECOS <span>Life</span>
          </div>
          <p className="hoy-eslogan">{ESLOGAN}</p>
        </div>
      </header>

      <Card className="hoy-level hoy-hero">
        <div className="hoy-hero-top">
          <div className="hoy-hero-avatar">
            <img src="/tembo/animado.webp?v=2" alt="" width={52} height={52} />
          </div>
          <div className="hoy-hero-info">
            <span className="ui-muted">{saludo()},</span>
            <h1>{profile?.nombre || 'hola'}</h1>
            {profile?.ocupacion ? (
              <span className="hoy-hero-ocupacion">{profile.ocupacion}</span>
            ) : (
              <Link to={ruta('/perfil')} className="hoy-hero-ocupacion is-vacia">
                + Agrega a qué te dedicas
              </Link>
            )}
            <span className="hoy-hero-rango">
              {rango} — Nivel {nivel}
            </span>
          </div>
        </div>
        <div className="hoy-level-row">
          <span className="ui-muted">
            XP: <strong className="hoy-hero-xp">{stats.xp.total.toLocaleString('es')}</strong>
          </span>
          <span className="ui-muted">
            Siguiente: <strong className="hoy-hero-xp">{xpParaNivel.toLocaleString('es')}</strong>
          </span>
        </div>
        <Progress value={xpEnNivel} max={xpParaNivel} label="XP para el siguiente nivel" />
        <p className="ui-muted hoy-hero-falta">
          {nivel >= 100 ? 'Llegaste al nivel máximo.' : `${(xpParaNivel - xpEnNivel).toLocaleString('es')} XP para subir de nivel`}
        </p>
      </Card>

      {tieneHabitos && (
        <Tembo
          deHoy={deHoy}
          completos={completos}
          racha={stats.racha.actual}
          salvadoAyer={stats.racha.ultimoProtegido === addDays(hoy, -1)}
        />
      )}
      {tieneHabitos && <ResumenSemanal racha={stats.racha} />}

      <div className="hoy-stats">
        <div className="hoy-stat">
          <span>XP hoy</span>
          <strong>
            {xpHoy} <small>/ {xpPosible}</small>
          </strong>
        </div>
        <div className="hoy-stat">
          <span>Racha</span>
          <strong className="is-oro">
            {stats.racha.actual} <small>{stats.racha.actual === 1 ? 'día' : 'días'}</small>
          </strong>
        </div>
        <div className="hoy-stat">
          <span>Hábitos hoy</span>
          <strong>
            {completos} <small>/ {total}</small>
          </strong>
        </div>
        {bibliaPct !== null ? (
          <div className="hoy-stat">
            <span>Biblia leída</span>
            <strong>
              {bibliaPct} <small>%</small>
            </strong>
          </div>
        ) : (
          <div className="hoy-stat">
            <span>Metas cumplidas</span>
            <strong>{stats.metasCumplidas}</strong>
          </div>
        )}
      </div>

      <BibliaHoy />


      <Card title={total > 0 ? undefined : 'Hábitos de hoy'}>
        {total > 0 && (
          <div className="hoy-ring-head">
            <ProgressRing value={completos} max={total} />
            <div className="hoy-ring-text">
              <span className="ui-card-title">Hábitos de hoy</span>
              <strong>
                {completos} de {total}
              </strong>
              <span className="ui-muted">
                {completos === total ? '¡Día completo!' : `Te ${total - completos === 1 ? 'falta 1' : `faltan ${total - completos}`}`}
              </span>
            </div>
          </div>
        )}
        {!tieneHabitos ? (
          <Empty
            action={
              <Link to={ruta('/areas')} className="ui-btn ui-btn-ghost">
                Agregar hábitos
              </Link>
            }
          >
            Aún no tienes hábitos. Agrégalos desde tus áreas.
          </Empty>
        ) : total === 0 ? (
          <p className="hoy-rest">Hoy no tienes hábitos programados. Es tu día de descanso: recarga energía y vuelve mañana.</p>
        ) : (
          <div className="hoy-groups">
            {grupos.map((g) => (
              <HabitGroup
                key={g.momento.id}
                titulo={g.momento.nombre}
                icono={g.momento.icono}
                esAhora={g.momento.id === ahora}
                lista={g.lista}
                hecho={hecho}
                onToggle={toggle}
              />
            ))}
            {completos === total && <p className="hoy-done">¡Completaste todo lo de hoy! Bien hecho.</p>}
          </div>
        )}
      </Card>

      <StreakCard
        racha={stats.racha}
        sinHabitosRacha={!habits.some((h) => !h.archivado && h.cuentaRacha && h.dias.length > 0)}
      />

      {mision && (
        <Card title="Misión principal del día">
          <div className="hoy-mision">
            <span className="hoy-mision-kicker">
              <span className="ui-dot" style={{ background: areaColor(mision.areaId) }} /> Hábito del día · {AREA_BY_ID[mision.areaId].nombre}
            </span>
            <strong>{mision.nombre}</strong>
            <span className="hoy-mision-xp">+{mision.xp} XP al completar</span>
            <button type="button" className="ui-btn ui-btn-ghost" onClick={() => void toggle(mision)}>
              Ya lo hice
            </button>
          </div>
        </Card>
      )}

      {activas.length > 0 && (
        <Card title="Progreso por área">
          <div className="hoy-areas">
            {activas.map((a) => {
              const xp = stats.xp.porArea[a] ?? 0;
              return (
                <div key={a} className="hoy-area">
                  <div className="hoy-area-top">
                    <span>{AREA_BY_ID[a].nombre}</span>
                    <span className="ui-muted">{xp.toLocaleString('es')} XP</span>
                  </div>
                  <div className="hoy-area-track">
                    <i style={{ width: `${Math.round((xp / maxArea) * 100)}%`, background: areaColor(a) }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="hoy-quote">
        <span className="hoy-quote-label">Frase del día</span>
        <p>{fraseDelDia(hoy)}</p>
      </div>

      {!escribioHoy && (
        <Link to={ruta('/diario')} className="core-shortcut">
          <span>
            <strong>Escribe en tu diario</strong>
            <span className="ui-muted">Gratitud, lo mejor del día y lo que aprendiste.</span>
          </span>
          <IconChevronRight />
        </Link>
      )}
      {proxima && (
        <Link to={ruta('/metas')} className="core-shortcut">
          <span>
            <strong>{proxima.titulo}</strong>
            <span className="ui-muted">
              {(() => {
                const n = diasHasta(proxima.fechaLimite!, hoy);
                return n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : `Vence en ${n} días`;
              })()}
            </span>
          </span>
          <IconChevronRight />
        </Link>
      )}
    </main>
  );
}

function HabitGroup({
  titulo,
  icono,
  esAhora,
  lista,
  hecho,
  onToggle,
}: {
  titulo: string;
  icono: string;
  esAhora: boolean;
  lista: Habit[];
  hecho: (h: Habit) => boolean;
  onToggle: (h: Habit) => void;
}) {
  const listos = lista.filter(hecho).length;
  return (
    <div className={`hoy-group${esAhora ? ' is-ahora' : ''}`}>
      <div className="hoy-group-title">
        <span aria-hidden="true">{icono}</span>
        {titulo}
        {esAhora && <span className="hoy-ahora">Ahora</span>}
        <span className="hoy-group-count">
          {listos}/{lista.length}
        </span>
      </div>
      <div>
        {lista.map((h) => (
          <CheckRow
            key={h.id}
            checked={hecho(h)}
            onToggle={() => onToggle(h)}
            label={
              resumenDelDia(h, weekdayOf(todayKey())) ? (
                <span className="hoy-habito">
                  {h.nombre}
                  <small>{resumenDelDia(h, weekdayOf(todayKey()))}</small>
                </span>
              ) : (
                h.nombre
              )
            }
            dotColor={areaColor(h.areaId)}
            aside={`+${h.xp} XP`}
          />
        ))}
      </div>
    </div>
  );
}

/** Anillo dorado que se llena con los hábitos hechos del día. */
function ProgressRing({ value, max }: { value: number; max: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <div className={`hoy-ring${frac === 1 ? ' is-full' : ''}`} role="img" aria-label={`${value} de ${max} hábitos hechos`}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <defs>
          <linearGradient id="hoy-ring-oro" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--acc-hi)' }} />
            <stop offset="0.5" style={{ stopColor: 'var(--acc)' }} />
            <stop offset="1" style={{ stopColor: 'var(--acc-lo)' }} />
          </linearGradient>
        </defs>
        <circle cx="38" cy="38" r={r} className="hoy-ring-track" />
        <circle
          cx="38"
          cy="38"
          r={r}
          className="hoy-ring-fill"
          stroke="url(#hoy-ring-oro)"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 38 38)"
        />
      </svg>
      <span className="hoy-ring-pct">{Math.round(frac * 100)}%</span>
    </div>
  );
}
