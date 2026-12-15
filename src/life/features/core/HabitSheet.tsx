import { useState } from 'react';
import { Button, Field, Sheet } from '../../components/ui';
import { useAppData } from '../../lib/AppData';
import { newId, nowIso } from '../../lib/dates';
import type { AreaId, DiaHabito, Habit, Momento, Weekday } from '../../lib/types';
import { WEEKDAY_LABELS, WEEK_ORDER } from '../../lib/dates';
import { limpiarPorDia } from './porDia';
import { MOMENTOS } from '../../data/momentos';
import { DayPicker } from './days';
import { Switch } from './Switch';

const TODOS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Crear o editar un hábito. Con `habit` edita; sin él, crea uno nuevo en `areaId`. */
export function HabitSheet({ areaId, habit, onClose }: { areaId: AreaId; habit?: Habit; onClose: () => void }) {
  const { habits, store, refresh } = useAppData();
  const [nombre, setNombre] = useState(habit?.nombre ?? '');
  const [xp, setXp] = useState(String(habit?.xp ?? 20));
  const [dias, setDias] = useState<Weekday[]>(habit?.dias ?? TODOS);
  const [cuentaRacha, setCuentaRacha] = useState(habit?.cuentaRacha ?? false);
  const [momento, setMomento] = useState<Momento>(habit?.momento ?? 'cualquiera');
  const [porDia, setPorDia] = useState<Partial<Record<Weekday, DiaHabito>>>(habit?.porDia ?? {});
  const [verPorDia, setVerPorDia] = useState(!!habit?.porDia && Object.keys(habit.porDia).length > 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const xpNum = Math.round(Number(xp));
  const xpValida = Number.isFinite(xpNum) && xpNum >= 1 && xpNum <= 500;
  const valido = nombre.trim().length > 0 && dias.length > 0 && xpValida;

  async function run(fn: () => Promise<void>, msg: string) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      await refresh();
      onClose();
    } catch {
      setErr(msg);
      setBusy(false);
    }
  }

  function guardar() {
    if (!valido) return;
    const base: Habit = habit ?? {
      id: newId(),
      areaId,
      nombre: '',
      xp: 0,
      dias: [],
      cuentaRacha: false,
      archivado: false,
      orden: habits.reduce((m, h) => Math.max(m, h.orden), -1) + 1,
      creadoEn: nowIso(),
    };
    void run(
      () => store.saveHabit({ ...base, nombre: nombre.trim(), xp: xpNum, dias, cuentaRacha, momento, porDia: limpiarPorDia(porDia, dias) }),
      'No se pudo guardar el hábito. Intenta de nuevo.',
    );
  }

  function archivar() {
    if (!habit) return;
    void run(
      () => store.saveHabit({ ...habit, archivado: !habit.archivado }),
      habit.archivado ? 'No se pudo reactivar el hábito.' : 'No se pudo archivar el hábito.',
    );
  }

  function borrar() {
    if (!habit) return;
    void run(() => store.deleteHabit(habit.id), 'No se pudo eliminar el hábito. Intenta de nuevo.');
  }

  return (
    <Sheet title={habit ? 'Editar hábito' : 'Nuevo hábito'} onClose={onClose}>
      <Field label="Nombre">
        {(id) => (
          <input
            id={id}
            className="ui-input"
            value={nombre}
            maxLength={80}
            placeholder="Ej. Leer 20 minutos"
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
      </Field>
      <Field label="XP por cada vez que lo cumples">
        {(id) => (
          <input
            id={id}
            className="ui-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            value={xp}
            onChange={(e) => setXp(e.target.value)}
          />
        )}
      </Field>
      {!xpValida && <p className="core-error">Escribe un número entre 1 y 500.</p>}
      <div className="ui-field">
        <span className="core-field-label">Días en que toca</span>
        <DayPicker value={dias} onChange={setDias} />
        {dias.length === 0 && <p className="core-error">Elige al menos un día.</p>}
      </div>
      <div className="ui-field">
        <span className="core-field-label">¿En qué momento del día?</span>
        <div className="core-momentos" role="radiogroup" aria-label="Momento del día">
          {MOMENTOS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={momento === m.id}
              className="core-momento"
              onClick={() => setMomento(m.id)}
            >
              <span aria-hidden="true">{m.icono}</span>
              {m.id === 'cualquiera' ? 'Cualquiera' : m.nombre}
            </button>
          ))}
        </div>
      </div>
      <div className="ui-field">
        <button type="button" className="core-link-btn" aria-expanded={verPorDia} onClick={() => setVerPorDia(!verPorDia)}>
          {verPorDia ? 'Ocultar horario por día' : '🗓️ Personalizar hora y detalle por día'}
        </button>
        {verPorDia && (
          <div className="pordia">
            <p className="ui-muted">
              Opcional. Pon una hora distinta o qué toca cada día. Ej.: lunes 6:00 a. m. “Pierna”, miércoles “Pecho”.
            </p>
            {WEEK_ORDER.filter((d) => dias.includes(d)).map((d) => (
              <div key={d} className="pordia-fila">
                <span className="pordia-dia">{WEEKDAY_LABELS[d].slice(0, 3)}</span>
                <input
                  type="time"
                  className="ui-input pordia-hora"
                  aria-label={`Hora del ${WEEKDAY_LABELS[d]}`}
                  value={porDia[d]?.hora ?? ''}
                  onChange={(e) => setPorDia((p) => ({ ...p, [d]: { ...p[d], hora: e.target.value } }))}
                />
                <input
                  className="ui-input pordia-detalle"
                  placeholder="Qué toca (opcional)"
                  maxLength={60}
                  aria-label={`Detalle del ${WEEKDAY_LABELS[d]}`}
                  value={porDia[d]?.detalle ?? ''}
                  onChange={(e) => setPorDia((p) => ({ ...p, [d]: { ...p[d], detalle: e.target.value } }))}
                />
              </div>
            ))}
            {dias.length === 0 && <p className="ui-muted">Primero elige los días en que toca.</p>}
          </div>
        )}
      </div>
      <Switch
        checked={cuentaRacha}
        onChange={setCuentaRacha}
        label="🔥 Cuenta para mi racha"
        hint="Si no lo cumples un día que toca, se reinicia tu racha."
      />

      {err && (
        <p className="core-error" role="alert">
          {err}
        </p>
      )}

      <Button block onClick={guardar} disabled={!valido || busy}>
        {busy ? 'Guardando…' : habit ? 'Guardar cambios' : 'Agregar hábito'}
      </Button>

      {habit && (
        <div className="core-sheet-danger">
          <Button variant="ghost" block onClick={archivar} disabled={busy}>
            {habit.archivado ? 'Reactivar hábito' : 'Archivar hábito'}
          </Button>
          {!habit.archivado && (
            <p className="ui-muted">Archivar lo oculta de tu día sin borrar su historial ni la XP que ganaste.</p>
          )}
          {!confirmarBorrar ? (
            <Button variant="danger" block onClick={() => setConfirmarBorrar(true)} disabled={busy}>
              Eliminar hábito
            </Button>
          ) : (
            <div className="core-confirm" role="alert">
              <p>
                ¿Eliminar <strong>{habit.nombre}</strong>? Se borra su historial y la XP que te dio. No se puede deshacer.
              </p>
              <div className="core-confirm-actions">
                <Button variant="ghost" onClick={() => setConfirmarBorrar(false)} disabled={busy}>
                  Cancelar
                </Button>
                <Button variant="danger" onClick={borrar} disabled={busy}>
                  Sí, eliminar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
