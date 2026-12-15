import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { XP_LECTURA_BIBLIA } from '../../data/xp';
import { useAppData } from '../../lib/AppData';
import { todayKey, weekdayOf } from '../../lib/dates';

/** Reconoce el hábito de leer la Biblia por su nombre ("Lectura bíblica", "Leer la Biblia"…). */
const PATRON_HABITO_BIBLIA = /biblia|b[ií]blic/i;
import { flotarXp } from '../core/celebrations';
import { celebrar } from '../core/sonidos';
import { enlaceJw } from './jw';
import { avanceDe, infoPlan } from './planes';
import { avisarTembo } from '../tembo/eventos';
import './biblia.css';
import { ruta } from '../../lib/ruta';



/**
 * Tarjeta "Lectura de hoy" para la pantalla Hoy. El plan va al ritmo de cada persona:
 * la lectura de hoy es la primera que aún no ha marcado, en orden.
 */
export function BibliaHoy() {
  const { profile, bibleReadings, habits, logs, store, refresh } = useAppData();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  // Lo que se marcó hoy desde esta tarjeta (las lecturas no guardan fecha), para mostrar
  // "Leíste hoy" en vez de pasar de una vez a la siguiente como si fuera la de hoy.
  const claveDia = profile ? `ecos-biblia-dia-${profile.id}` : null;
  const [marcadaGuardada, setMarcadaHoy] = useState<{ fecha: string; key: string; pasaje: string } | null>(() => {
    try {
      return claveDia ? JSON.parse(localStorage.getItem(claveDia) ?? 'null') : null;
    } catch {
      return null;
    }
  });
  const [adelantar, setAdelantar] = useState(false);

  let marcadaHoy = marcadaGuardada;
  const leidas = useMemo(() => new Set(bibleReadings), [bibleReadings]);
  const plan = profile?.planLectura ?? 'variado';
  const av = useMemo(() => avanceDe(plan, bibleReadings, profile?.planInicio), [plan, bibleReadings, profile?.planInicio]);
  const siguiente = av.siguiente;

  if (!profile?.planBiblico || !profile.areas.includes('espiritualidad')) return null;

  const total = av.hechas;
  const TOTAL = av.total;
  const pct = Math.round((total / TOTAL) * 100);

  async function marcar() {
    if (!siguiente || guardando) return;
    setGuardando(true);
    setError(false);
    const hoy = todayKey();
    // Si tiene un hábito de leer la Biblia que toca hoy y no ha marcado, se marca solo:
    // así no tiene que marcar dos veces y cuenta para la racha.
    const habito = habits.find(
      (h) =>
        !h.archivado &&
        h.areaId === 'espiritualidad' &&
        h.dias.includes(weekdayOf(hoy)) &&
        PATRON_HABITO_BIBLIA.test(h.nombre) &&
        !logs.some((l) => l.habitId === h.id && l.fecha === hoy),
    );
    flotarXp(XP_LECTURA_BIBLIA + (habito?.xp ?? 0));
    {
      const activas = profile?.areas ?? [];
      const wd = weekdayOf(hoy);
      const deRacha = habits.filter((h) => !h.archivado && h.cuentaRacha && activas.includes(h.areaId) && h.dias.includes(wd));
      const completaRacha =
        !!habito?.cuentaRacha && deRacha.every((h) => h.id === habito.id || logs.some((l) => l.habitId === h.id && l.fecha === hoy));
      celebrar(completaRacha ? 'racha' : 'habito');
    }
    const key = siguiente.key;
    try {
      await store.setBibleReading(key, true);
      if (habito) await store.setHabitDone(habito.id, hoy, true);
      const registro = { fecha: todayKey(), key, pasaje: siguiente.pasaje };
      setMarcadaHoy(registro);
      setAdelantar(false);
      avisarTembo({ tipo: 'biblia' });
      try {
        if (claveDia) localStorage.setItem(claveDia, JSON.stringify(registro));
      } catch {
        /* sin almacenamiento: solo no se recuerda al recargar */
      }
      await refresh();
    } catch {
      setError(true);
    } finally {
      setGuardando(false);
    }
  }

  // "Leíste hoy" también en tus otros dispositivos: si el hábito de leer la Biblia quedó marcado hoy
  // (desde el celular, el PC…), se toma como leída la última lectura del plan.
  const hoyKey = todayKey();
  const habitoBibliaHoy = habits.some(
    (h) => !h.archivado && h.areaId === 'espiritualidad' && PATRON_HABITO_BIBLIA.test(h.nombre) && logs.some((l) => l.habitId === h.id && l.fecha === hoyKey),
  );
  let ultimaLeida: { key: string; pasaje: string } | null = null;
  if (siguiente) {
    const anterior = av.lecturas[av.indice(siguiente) - 1];
    if (anterior) ultimaLeida = { key: anterior.key, pasaje: anterior.pasaje };
  }
  if ((!marcadaHoy || marcadaHoy.fecha !== hoyKey) && habitoBibliaHoy && ultimaLeida && leidas.has(ultimaLeida.key) && !adelantar) {
    marcadaHoy = { fecha: hoyKey, ...ultimaLeida };
  }

  const yaLeyoHoy = marcadaHoy && marcadaHoy.fecha === hoyKey && leidas.has(marcadaHoy.key) && !adelantar;
  if (yaLeyoHoy && marcadaHoy) {
    return (
      <section className="bh bh-done" aria-label="Lectura bíblica de hoy">
        <div className="bh-top">
          <span className="bh-icon bh-icon-done" aria-hidden="true">
            ✓
          </span>
          <div className="bh-head">
            <span className="bh-kicker">Leíste hoy</span>
            <span className="bh-sub">{marcadaHoy.pasaje} · ¡bien hecho!</span>
          </div>
        </div>
        {siguiente && (
          <p className="bh-next">
            Mañana: <strong>{siguiente.pasaje}</strong>
          </p>
        )}
        <div className="bh-foot">
          <div className="bh-bar" role="progressbar" aria-label="Avance del plan bíblico" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={total}>
            <i style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
          <span className="bh-count">
            {total} de {TOTAL} · {pct}%
          </span>
          {siguiente && (
            <button type="button" className="bh-link" onClick={() => setAdelantar(true)}>
              Leer otra
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!siguiente) {
    return (
      <section className="bh" aria-label="Plan bíblico">
        <span className="bh-kicker">Plan bíblico</span>
        <p className="bh-pasaje">¡Terminaste tu plan! 🎉</p>
        <p className="ui-muted">
          Completaste las {TOTAL} lecturas de “{infoPlan(plan).nombre}”.{' '}
          {plan === 'israel' || plan === 'congregacion' ? 'Ahora puedes seguir con toda la Biblia: cambia tu plan en Perfil.' : ''}
        </p>
      </section>
    );
  }

  return (
    <section className="bh" aria-label="Lectura bíblica de hoy">
      <div className="bh-top">
        <span className="bh-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2Z" />
            <path d="M12 6.5v13" />
          </svg>
        </span>
        <div className="bh-head">
          <span className="bh-kicker">Lectura de hoy</span>
          <span className="bh-sub">{siguiente.etiqueta}</span>
        </div>
      </div>

      <p className="bh-pasaje">{siguiente.pasaje}</p>
      {av.faltan(siguiente) > 0 && av.faltan(siguiente) < siguiente.capitulos.length && (
        <p className="ui-muted">
          Ya leíste parte: te {av.faltan(siguiente) === 1 ? 'falta 1 capítulo' : `faltan ${av.faltan(siguiente)} capítulos`} de esta lectura.
        </p>
      )}

      <div className="bh-actions">
        <a className="ui-btn ui-btn-ghost" href={enlaceJw(siguiente.pasaje)} target="_blank" rel="noopener noreferrer">
          Leer ahora
        </a>
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => void marcar()} disabled={guardando}>
          {guardando ? 'Guardando…' : `Ya la leí · +${XP_LECTURA_BIBLIA} XP`}
        </button>
      </div>
      {error && (
        <p className="bb-error" role="alert">
          No se pudo guardar la lectura. Intenta de nuevo.
        </p>
      )}

      <div className="bh-foot">
        <div className="bh-bar" role="progressbar" aria-label="Avance del plan bíblico" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={total}>
          <i style={{ width: `${Math.max(pct, total > 0 ? 2 : 0)}%` }} />
        </div>
        <span className="bh-count">
          {total} de {TOTAL} · {pct}%
        </span>
        <Link to={ruta('/areas/espiritualidad')} className="bh-link">
          Ver plan
        </Link>
      </div>
    </section>
  );
}
