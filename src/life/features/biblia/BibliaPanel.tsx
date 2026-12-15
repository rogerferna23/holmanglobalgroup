import { useMemo, useState } from 'react';
import { Button, Card, CheckRow, Progress } from '../../components/ui';
import { useAppData } from '../../lib/AppData';
import { avanceDe, infoPlan } from './planes';
import { LibrosLeidos } from './LibrosLeidos';
import './biblia.css';

/** Las lecturas se muestran en bloques de 7 (en el plan variado, cada bloque es una semana). */
const POR_BLOQUE = 7;
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function BibliaPanel() {
  const { profile, bibleReadings, store, refresh } = useAppData();
  // Cambios que aún no vuelven del servidor, para que la casilla responda al instante.
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [bloque, setBloque] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const plan = profile?.planLectura ?? 'variado';
  const esSemanas = plan === 'variado';

  const claves = useMemo(() => {
    const s = new Set(bibleReadings);
    for (const [k, v] of Object.entries(pending)) {
      if (v) s.add(k);
      else s.delete(k);
    }
    return s;
  }, [bibleReadings, pending]);

  const av = useMemo(() => avanceDe(plan, claves, profile?.planInicio), [plan, claves, profile?.planInicio]);
  const bloques = Math.ceil(av.total / POR_BLOQUE);
  const porBloque = useMemo(
    () => Array.from({ length: bloques }, (_, b) => av.lecturas.slice(b * POR_BLOQUE, (b + 1) * POR_BLOQUE).filter(av.leida).length),
    [av, bloques],
  );

  // Abre en el bloque de la lectura que toca.
  const dondeVas = av.siguiente ? Math.floor(av.indice(av.siguiente) / POR_BLOQUE) : bloques - 1;
  const current = bloque ?? dondeVas;

  if (profile && !profile.planBiblico) {
    return (
      <Card title="Plan bíblico">
        <p className="ui-muted">Lee la Biblia cada día con el plan que elijas.</p>
        <Button
          variant="ghost"
          onClick={async () => {
            await store.saveProfile({ ...profile, planBiblico: true });
            await refresh();
          }}
        >
          Activar plan bíblico
        </Button>
      </Card>
    );
  }

  async function toggle(key: string, yaLeida: boolean) {
    const leida = !yaLeida;
    if (!leida && !claves.has(key)) {
      setError('Esta lectura sale marcada porque ya leíste esos capítulos en otro plan.');
      return;
    }
    setBloque(current);
    setPending((p) => ({ ...p, [key]: leida }));
    try {
      await store.setBibleReading(key, leida);
      await refresh();
      setError(null);
    } catch {
      setError('No se pudo guardar la lectura. Intenta de nuevo.');
    } finally {
      setPending((p) => {
        const next = { ...p };
        delete next[key];
        return next;
      });
    }
  }

  const pct = Math.round((av.hechas / av.total) * 100);
  const lecturas = av.lecturas.slice(current * POR_BLOQUE, (current + 1) * POR_BLOQUE);
  const hechasBloque = porBloque[current] ?? 0;
  const nombreBloque = (b: number) =>
    esSemanas ? `Semana ${b + 1}` : `Lecturas ${b * POR_BLOQUE + 1}–${Math.min((b + 1) * POR_BLOQUE, av.total)}`;

  return (
    <Card title={infoPlan(plan).nombre} className="bb">
      <div className="bb-total">
        <div className="bb-total-line">
          <span>
            <strong>{av.hechas}</strong> de {av.total} lecturas
          </span>
          <span className="bb-pct">{pct}%</span>
        </div>
        <Progress value={av.hechas} max={av.total} label="Avance del plan bíblico" />
      </div>

      <LibrosLeidos />

      <div className="bb-nav">
        <button type="button" className="bb-arrow" aria-label="Anterior" disabled={current === 0} onClick={() => setBloque(current - 1)}>
          ‹
        </button>
        <div className="bb-nav-title" aria-live="polite">
          <span>{nombreBloque(current)}</span>
          <small>{hechasBloque === lecturas.length ? 'Completo' : `${hechasBloque} de ${lecturas.length} leídas`}</small>
        </div>
        <button type="button" className="bb-arrow" aria-label="Siguiente" disabled={current === bloques - 1} onClick={() => setBloque(current + 1)}>
          ›
        </button>
      </div>

      <div className="bb-readings">
        {lecturas.map((l, i) => {
          const hecha = av.leida(l);
          return (
            <CheckRow
              key={l.key}
              checked={hecha}
              onToggle={() => void toggle(l.key, hecha)}
              label={
                <span className="bb-reading">
                  <span className="bb-day">{esSemanas ? DIAS[i] : current * POR_BLOQUE + i + 1}</span>
                  {l.pasaje}
                </span>
              }
            />
          );
        })}
      </div>

      {current !== dondeVas && (
        <Button variant="ghost" onClick={() => setBloque(dondeVas)}>
          Ir a donde vas
        </Button>
      )}

      {error && <p className="bb-error" role="alert">{error}</p>}

      <div className="bb-overview">
        <div className="bb-overview-title" id="bb-overview-title">
          {esSemanas ? 'Todas las semanas' : 'Todo el plan'}
        </div>
        <div className="bb-grid" role="group" aria-labelledby="bb-overview-title">
          {porBloque.map((n, b) => {
            const tam = Math.min(POR_BLOQUE, av.total - b * POR_BLOQUE);
            return (
              <button
                key={b}
                type="button"
                className={`bb-cell${b === current ? ' bb-cell-current' : ''}${n === tam ? ' bb-cell-full' : n >= tam / 2 ? ' bb-cell-high' : ''}`}
                aria-label={`${nombreBloque(b)}: ${n} de ${tam} leídas`}
                aria-current={b === current ? 'true' : undefined}
                onClick={() => setBloque(b)}
              >
                <i style={{ opacity: n / tam }} aria-hidden="true" />
                <span>{b + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
