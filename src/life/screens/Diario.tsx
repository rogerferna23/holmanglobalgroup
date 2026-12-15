import { useMemo, useState } from 'react';
import { Button, Card, Empty, Screen, Sheet } from '../components/ui';
import { useAppData } from '../lib/AppData';
import { todayKey } from '../lib/dates';
import type { JournalEntry } from '../lib/types';
import { ConfirmDelete } from '../features/metas/ConfirmDelete';
import { JournalForm } from '../features/diario/JournalForm';
import { ENERGIA_LABELS, friendlyDate, journalStreak, longDate } from '../features/diario/journalLogic';
import '../features/diario/diario.css';

function EnergyDots({ value }: { value: number }) {
  return (
    <span className="dr-dots" aria-label={`Energía ${value} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= value ? 'dr-on' : undefined} />
      ))}
    </span>
  );
}

function EntryView({ entry }: { entry: JournalEntry }) {
  const rows: [string, string][] = [
    ['Doy gracias por', entry.gratitud],
    ['Lo mejor del día', entry.mejorDelDia],
    ['Aprendí', entry.aprendizaje],
  ];
  return (
    <dl className="dr-view">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      <div>
        <dt>Energía</dt>
        <dd className="dr-view-energy">
          <EnergyDots value={entry.energia} /> {ENERGIA_LABELS[entry.energia]}
        </dd>
      </div>
    </dl>
  );
}

export default function Diario() {
  const { journal, store, refresh } = useAppData();
  const today = todayKey();
  const todayEntry = journal.find((e) => e.fecha === today) ?? null;
  const [editingToday, setEditingToday] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<JournalEntry | null>(null);

  const past = useMemo(
    () => journal.filter((e) => e.fecha < today).sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [journal, today],
  );
  const streak = journalStreak(journal, today);

  async function save(e: JournalEntry) {
    // Una entrada por fecha: si ya hay una ese día, se reutiliza su id.
    const existing = journal.find((x) => x.fecha === e.fecha);
    await store.saveJournal(existing ? { ...e, id: existing.id, creadoEn: existing.creadoEn } : e);
    await refresh();
  }

  const showForm = !todayEntry || editingToday;

  return (
    <Screen title="Diario" subtitle={longDate(today)}>
      <div className="dr-streak" aria-live="polite">
        <strong>{streak}</strong>
        <span>
          {streak === 1 ? 'día seguido escribiendo' : 'días seguidos escribiendo'}
          {streak === 0 && !todayEntry ? '. Empieza hoy.' : ''}
        </span>
      </div>

      <Card title="Hoy">
        {showForm ? (
          <JournalForm
            key={todayEntry?.id ?? 'nuevo'}
            fecha={today}
            entry={todayEntry}
            onCancel={todayEntry ? () => setEditingToday(false) : undefined}
            onSave={async (e) => {
              await save(e);
              setEditingToday(false);
              setJustSaved(true);
            }}
          />
        ) : (
          todayEntry && (
            <>
              {justSaved && (
                <p className="dr-saved" role="status">
                  Guardado. Gracias por tomarte este momento.
                </p>
              )}
              <EntryView entry={todayEntry} />
              <Button
                variant="ghost"
                onClick={() => {
                  setJustSaved(false);
                  setEditingToday(true);
                }}
              >
                Editar entrada de hoy
              </Button>
            </>
          )
        )}
      </Card>

      <section className="dr-past" aria-labelledby="dr-past-title">
        <h2 id="dr-past-title" className="dr-section-title">
          Días anteriores
        </h2>
        {past.length === 0 ? (
          <Empty>Aquí verás lo que escribas cada día. Tu primera entrada empieza arriba.</Empty>
        ) : (
          <ul className="dr-list">
            {past.map((e) => {
              const isOpen = open === e.id;
              return (
                <li key={e.id} className={`dr-item${isOpen ? ' dr-item-open' : ''}`}>
                  <button
                    type="button"
                    className="dr-item-head"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : e.id)}
                  >
                    <span className="dr-item-date">{friendlyDate(e.fecha, today)}</span>
                    <EnergyDots value={e.energia} />
                    <span className="dr-chev" aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="dr-item-body">
                      <EntryView entry={e} />
                      <div className="dr-item-actions">
                        <Button variant="ghost" onClick={() => setEditing(e)}>
                          Editar entrada
                        </Button>
                        <ConfirmDelete
                          compact
                          label="Borrar entrada"
                          confirmLabel="Sí, borrar"
                          message={`Se borra lo que escribiste el ${longDate(e.fecha).toLowerCase()}.`}
                          onConfirm={async () => {
                            await store.deleteJournal(e.id);
                            await refresh();
                            setOpen(null);
                          }}
                        />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editing && (
        <Sheet title={longDate(editing.fecha)} onClose={() => setEditing(null)}>
          <JournalForm
            key={editing.id}
            fecha={editing.fecha}
            entry={editing}
            onCancel={() => setEditing(null)}
            onSave={async (e) => {
              await save(e);
              setEditing(null);
            }}
          />
        </Sheet>
      )}
    </Screen>
  );
}
