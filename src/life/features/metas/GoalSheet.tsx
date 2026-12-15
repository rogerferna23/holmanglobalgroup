import { useState } from 'react';
import { Button, Field, Sheet, areaColor } from '../../components/ui';
import { AREA_BY_ID } from '../../data/areas';
import { XP_META_DEFAULT } from '../../data/xp';
import { newId, nowIso } from '../../lib/dates';
import type { AreaId, Goal, GoalStep, GoalTipo } from '../../lib/types';
import { ConfirmDelete } from './ConfirmDelete';
import { parseNumberInput } from './goalLogic';

interface Props {
  goal: Goal | null;
  areas: AreaId[];
  defaultArea: AreaId;
  onClose: () => void;
  onSave: (g: Goal) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function GoalSheet({ goal, areas, defaultArea, onClose, onSave, onDelete }: Props) {
  const [titulo, setTitulo] = useState(goal?.titulo ?? '');
  const [areaId, setAreaId] = useState<AreaId>(goal?.areaId ?? defaultArea);
  const [tipo, setTipo] = useState<GoalTipo>(goal?.tipo ?? 'numerica');
  const [objetivo, setObjetivo] = useState(goal?.objetivo != null ? String(goal.objetivo) : '');
  const [unidad, setUnidad] = useState(goal?.unidad ?? '');
  const [pasos, setPasos] = useState<GoalStep[]>(goal?.pasos ?? []);
  const [nuevoPaso, setNuevoPaso] = useState('');
  const [descripcion, setDescripcion] = useState(goal?.descripcion ?? '');
  const [fechaLimite, setFechaLimite] = useState(goal?.fechaLimite ?? '');
  const [xp, setXp] = useState(String(goal?.xp ?? XP_META_DEFAULT));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const areaOptions = areas.includes(areaId) ? areas : [areaId, ...areas];

  function addPaso() {
    const t = nuevoPaso.trim();
    if (!t) return;
    setPasos((p) => [...p, { id: newId(), texto: t, hecho: false }]);
    setNuevoPaso('');
  }

  async function submit() {
    const t = titulo.trim();
    if (!t) return setError('Escribe el título de tu meta.');
    const obj = parseNumberInput(objetivo);
    if (tipo === 'numerica' && (obj == null || obj <= 0)) return setError('Escribe un objetivo mayor que cero.');
    const cleanPasos = pasos.map((p) => ({ ...p, texto: p.texto.trim() })).filter((p) => p.texto);
    if (tipo === 'pasos' && cleanPasos.length === 0) return setError('Agrega al menos un paso.');
    const xpNum = parseNumberInput(xp);
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: goal?.id ?? newId(),
        areaId,
        titulo: t,
        descripcion: descripcion.trim(),
        tipo,
        objetivo: tipo === 'numerica' ? obj : null,
        actual: tipo === 'numerica' ? (goal?.actual ?? 0) : 0,
        unidad: tipo === 'numerica' ? unidad.trim() : '',
        pasos: tipo === 'pasos' ? cleanPasos : [],
        fechaLimite: fechaLimite || null,
        xp: xpNum != null && xpNum >= 0 ? Math.round(xpNum) : XP_META_DEFAULT,
        completadaEn: goal?.completadaEn ?? null,
        creadoEn: goal?.creadoEn ?? nowIso(),
      });
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
      setSaving(false);
    }
  }

  return (
    <Sheet title={goal ? 'Editar meta' : 'Nueva meta'} onClose={onClose}>
      <Field label="Título">
        {(id) => (
          <input id={id} className="ui-input" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Leer 12 libros este año" maxLength={120} />
        )}
      </Field>

      <div className="ui-field">
        <span className="mt-label" id="mt-area-label">Área</span>
        <div className="mt-chips" role="radiogroup" aria-labelledby="mt-area-label">
          {areaOptions.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={areaId === a}
              className="mt-chip"
              onClick={() => setAreaId(a)}
            >
              <span className="ui-dot" style={{ background: areaColor(a) }} />
              {AREA_BY_ID[a].nombre}
            </button>
          ))}
        </div>
      </div>

      <div className="ui-field">
        <span className="mt-label" id="mt-tipo-label">Cómo la mides</span>
        <div className="mt-segment" role="radiogroup" aria-labelledby="mt-tipo-label">
          <button type="button" role="radio" aria-checked={tipo === 'numerica'} onClick={() => setTipo('numerica')}>
            Con un número
          </button>
          <button type="button" role="radio" aria-checked={tipo === 'pasos'} onClick={() => setTipo('pasos')}>
            Por pasos
          </button>
        </div>
      </div>

      {tipo === 'numerica' ? (
        <div className="mt-two">
          <Field label="Objetivo">
            {(id) => (
              <input id={id} className="ui-input" inputMode="decimal" value={objetivo} onChange={(e) => setObjetivo(e.target.value)} placeholder="12" />
            )}
          </Field>
          <Field label="Unidad">
            {(id) => (
              <input id={id} className="ui-input" value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="libros, km, $…" maxLength={30} />
            )}
          </Field>
        </div>
      ) : (
        <div className="ui-field">
          <span className="mt-label">Pasos</span>
          {pasos.length > 0 && (
            <ol className="mt-steps-edit">
              {pasos.map((p, i) => (
                <li key={p.id}>
                  <input
                    className="ui-input"
                    aria-label={`Paso ${i + 1}`}
                    value={p.texto}
                    onChange={(e) => setPasos((list) => list.map((x) => (x.id === p.id ? { ...x, texto: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    className="ui-icon-btn mt-remove"
                    aria-label={`Quitar paso ${i + 1}`}
                    onClick={() => setPasos((list) => list.filter((x) => x.id !== p.id))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-add-step">
            <input
              className="ui-input"
              aria-label="Nuevo paso"
              value={nuevoPaso}
              onChange={(e) => setNuevoPaso(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addPaso();
                }
              }}
              placeholder="Escribe un paso"
            />
            <Button variant="ghost" onClick={addPaso} disabled={!nuevoPaso.trim()}>
              Agregar paso
            </Button>
          </div>
        </div>
      )}

      <Field label="Descripción (opcional)">
        {(id) => (
          <textarea id={id} className="ui-textarea" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="¿Por qué es importante para ti?" />
        )}
      </Field>

      <div className="mt-two">
        <Field label="Fecha límite (opcional)">
          {(id) => <input id={id} type="date" className="ui-input" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />}
        </Field>
        <Field label="XP al cumplirla">
          {(id) => <input id={id} className="ui-input" inputMode="numeric" value={xp} onChange={(e) => setXp(e.target.value.replace(/\D/g, ''))} />}
        </Field>
      </div>

      {error && <p className="mt-error" role="alert">{error}</p>}

      <Button block onClick={submit} disabled={saving}>
        {goal ? 'Guardar cambios' : 'Crear meta'}
      </Button>

      {goal && (
        <ConfirmDelete
          label="Borrar meta"
          confirmLabel="Sí, borrar meta"
          message="Se borra la meta con todo su avance. No se puede deshacer."
          onConfirm={() => onDelete(goal.id)}
        />
      )}
    </Sheet>
  );
}
