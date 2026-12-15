import { useState } from 'react';
import { Button, Field, Sheet } from '../../components/ui';
import { newId, nowIso, todayKey } from '../../lib/dates';
import type { Movement, MovementTipo } from '../../lib/types';
import { CATEGORIAS, formatAmountInput, parseAmount } from './money';

export function MovementSheet({ onClose, onSave }: { onClose: () => void; onSave: (m: Movement) => Promise<void> }) {
  const [tipo, setTipo] = useState<MovementTipo>('gasto');
  const [monto, setMonto] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS.gasto[0]);
  const [fecha, setFecha] = useState(todayKey());
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function changeTipo(t: MovementTipo) {
    setTipo(t);
    if (!CATEGORIAS[t].includes(categoria)) setCategoria(CATEGORIAS[t][0]);
  }

  async function submit() {
    const n = parseAmount(monto);
    if (n <= 0) return setError('Escribe un monto mayor que cero.');
    if (!fecha) return setError('Elige la fecha.');
    setError(null);
    setSaving(true);
    try {
      await onSave({ id: newId(), tipo, monto: n, categoria, nota: nota.trim(), fecha, creadoEn: nowIso() });
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
      setSaving(false);
    }
  }

  return (
    <Sheet title="Nuevo movimiento" onClose={onClose}>
      <div className="fz-toggle" role="radiogroup" aria-label="Tipo de movimiento">
        <button type="button" role="radio" aria-checked={tipo === 'gasto'} className="fz-t-gasto" onClick={() => changeTipo('gasto')}>
          Gasto
        </button>
        <button type="button" role="radio" aria-checked={tipo === 'ingreso'} className="fz-t-ingreso" onClick={() => changeTipo('ingreso')}>
          Ingreso
        </button>
      </div>

      <Field label="Monto">
        {(id) => (
          <div className="fz-amount">
            <span aria-hidden="true">$</span>
            <input
              id={id}
              className="ui-input"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={monto}
              onChange={(e) => setMonto(formatAmountInput(e.target.value))}
            />
          </div>
        )}
      </Field>

      <div className="ui-field">
        <span className="fz-label" id="fz-cat-label">Categoría</span>
        <div className="fz-cats" role="radiogroup" aria-labelledby="fz-cat-label">
          {CATEGORIAS[tipo].map((c) => (
            <button key={c} type="button" role="radio" aria-checked={categoria === c} className="fz-cat" onClick={() => setCategoria(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <Field label="Fecha">
        {(id) => <input id={id} type="date" className="ui-input" value={fecha} onChange={(e) => setFecha(e.target.value)} />}
      </Field>

      <Field label="Nota (opcional)">
        {(id) => <input id={id} className="ui-input" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej. Mercado de la semana" maxLength={120} />}
      </Field>

      {error && <p className="fz-error" role="alert">{error}</p>}

      <Button block onClick={submit} disabled={saving}>
        {tipo === 'gasto' ? 'Guardar gasto' : 'Guardar ingreso'}
      </Button>
    </Sheet>
  );
}
