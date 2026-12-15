import { useState } from 'react';
import { AreaChip, Button, CheckRow, Progress } from '../../components/ui';
import { nowIso } from '../../lib/dates';
import type { Goal } from '../../lib/types';
import { deadlineText, formatNumber, isReached, parseNumberInput, progressOf } from './goalLogic';

interface Props {
  goal: Goal;
  /** Guarda un cambio de avance (el padre recalcula si quedó cumplida). */
  onProgress: (next: Goal) => void;
  /** Guarda tal cual (marcar o reabrir a mano). */
  onSaveRaw: (next: Goal) => void;
  onEdit: () => void;
}

export function GoalCard({ goal, onProgress, onSaveRaw, onEdit }: Props) {
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const { value, max } = progressOf(goal);
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const deadline = deadlineText(goal);
  const done = goal.completadaEn != null;

  function commitTyped() {
    const n = parseNumberInput(draft);
    setTyping(false);
    if (n == null || n < 0 || n === goal.actual) return;
    onProgress({ ...goal, actual: n });
  }

  function step(delta: number) {
    onProgress({ ...goal, actual: Math.max(0, goal.actual + delta) });
  }

  return (
    <article className={`mt-card${done ? ' mt-card-done' : ''}`}>
      <div className="mt-card-top">
        <AreaChip areaId={goal.areaId} />
        {deadline && <span className={`mt-deadline${deadline.late ? ' mt-late' : ''}`}>{deadline.text}</span>}
        {done && <span className="mt-done-tag">Cumplida</span>}
      </div>

      <h3 className="mt-title">{goal.titulo}</h3>
      {goal.descripcion && <p className="mt-desc">{goal.descripcion}</p>}

      <div className="mt-progress-row">
        <Progress value={value} max={max} label={`Avance de ${goal.titulo}`} />
        <span className="mt-pct">{pct}%</span>
      </div>

      {goal.tipo === 'numerica' ? (
        <div className="mt-counter">
          <button type="button" className="mt-step-btn" aria-label="Restar 1" onClick={() => step(-1)} disabled={goal.actual <= 0}>
            −
          </button>
          {typing ? (
            <form
              className="mt-type"
              onSubmit={(e) => {
                e.preventDefault();
                commitTyped();
              }}
            >
              <input
                className="ui-input"
                inputMode="decimal"
                aria-label="Avance actual"
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitTyped}
              />
              <Button type="submit">Listo</Button>
            </form>
          ) : (
            <button
              type="button"
              className="mt-value"
              aria-label={`Avance: ${formatNumber(goal.actual)} de ${formatNumber(goal.objetivo ?? 0)}. Toca para escribirlo`}
              onClick={() => {
                setDraft(String(goal.actual));
                setTyping(true);
              }}
            >
              <strong>{formatNumber(goal.actual)}</strong>
              <span> de {formatNumber(goal.objetivo ?? 0)}{goal.unidad ? ` ${goal.unidad}` : ''}</span>
            </button>
          )}
          <button type="button" className="mt-step-btn" aria-label="Sumar 1" onClick={() => step(1)}>
            +
          </button>
        </div>
      ) : (
        <div className="mt-steps">
          {goal.pasos.map((p) => (
            <CheckRow
              key={p.id}
              checked={p.hecho}
              label={p.texto}
              onToggle={() =>
                onProgress({ ...goal, pasos: goal.pasos.map((x) => (x.id === p.id ? { ...x, hecho: !x.hecho } : x)) })
              }
            />
          ))}
        </div>
      )}

      <div className="mt-card-actions">
        <Button variant="ghost" onClick={onEdit}>
          Editar
        </Button>
        {done ? (
          // Si el avance ya llega al objetivo, se reabre bajando el avance.
          !isReached(goal) && (
            <Button variant="ghost" onClick={() => onSaveRaw({ ...goal, completadaEn: null })}>
              Reabrir meta
            </Button>
          )
        ) : (
          <Button variant="ghost" onClick={() => onSaveRaw({ ...goal, completadaEn: nowIso() })}>
            Marcar como cumplida
          </Button>
        )}
        <span className="mt-xp">+{goal.xp} XP</span>
      </div>
    </article>
  );
}
