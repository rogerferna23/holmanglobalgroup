import { useId, useState } from 'react';
import { Button, Field } from '../../components/ui';
import { newId, nowIso } from '../../lib/dates';
import type { DateKey, Energia, JournalEntry } from '../../lib/types';
import { ENERGIA_LABELS } from './journalLogic';

const LEVELS: Energia[] = [1, 2, 3, 4, 5];

export function EnergyPicker({ value, onChange }: { value: Energia | null; onChange: (e: Energia) => void }) {
  const labelId = useId();
  return (
    <div className="ui-field">
      <span className="dr-label" id={labelId}>
        ¿Cómo estuvo tu energía?{value && <span className="dr-energy-name">{ENERGIA_LABELS[value]}</span>}
      </span>
      <div className="dr-energy" role="radiogroup" aria-labelledby={labelId}>
        {LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} de 5, ${ENERGIA_LABELS[n]}`}
            className={value != null && n <= value ? 'dr-on' : undefined}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="dr-energy-ends" aria-hidden="true">
        <span>Baja</span>
        <span>Alta</span>
      </div>
    </div>
  );
}

interface Props {
  fecha: DateKey;
  entry: JournalEntry | null;
  onSave: (e: JournalEntry) => Promise<void>;
  onCancel?: () => void;
}

export function JournalForm({ fecha, entry, onSave, onCancel }: Props) {
  const [gratitud, setGratitud] = useState(entry?.gratitud ?? '');
  const [mejor, setMejor] = useState(entry?.mejorDelDia ?? '');
  const [aprendizaje, setAprendizaje] = useState(entry?.aprendizaje ?? '');
  const [energia, setEnergia] = useState<Energia | null>(entry?.energia ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!gratitud.trim() && !mejor.trim() && !aprendizaje.trim()) return setError('Escribe al menos una de las tres respuestas.');
    if (!energia) return setError('Elige cómo estuvo tu energía.');
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: entry?.id ?? newId(),
        fecha,
        gratitud: gratitud.trim(),
        mejorDelDia: mejor.trim(),
        aprendizaje: aprendizaje.trim(),
        energia,
        creadoEn: entry?.creadoEn ?? nowIso(),
      });
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="dr-form">
      <Field label="¿Por qué das gracias hoy?">
        {(id) => <textarea id={id} className="ui-textarea" value={gratitud} onChange={(e) => setGratitud(e.target.value)} />}
      </Field>
      <Field label="Lo mejor de tu día">
        {(id) => <textarea id={id} className="ui-textarea" value={mejor} onChange={(e) => setMejor(e.target.value)} />}
      </Field>
      <Field label="¿Qué aprendiste?">
        {(id) => <textarea id={id} className="ui-textarea" value={aprendizaje} onChange={(e) => setAprendizaje(e.target.value)} />}
      </Field>
      <EnergyPicker value={energia} onChange={setEnergia} />
      {error && <p className="dr-error" role="alert">{error}</p>}
      <div className="dr-form-actions">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
        )}
        <Button onClick={submit} disabled={saving}>
          {entry ? 'Guardar cambios' : 'Guardar entrada'}
        </Button>
      </div>
    </div>
  );
}
