import { useMemo, useState } from 'react';
import { Button, Card, Empty } from '../../components/ui';
import { useAppData } from '../../lib/AppData';
import { todayKey } from '../../lib/dates';
import type { Movement } from '../../lib/types';
import { ConfirmDelete } from '../metas/ConfirmDelete';
import { friendlyDate } from '../diario/journalLogic';
import { MovementSheet } from './MovementSheet';
import { formatMoney, monthLabel, monthOf, shiftMonth, type MonthKey } from './money';
import './finanzas.css';

export default function FinanzasPanel() {
  const { movements, store, refresh } = useAppData();
  const today = todayKey();
  const [month, setMonth] = useState<MonthKey>(monthOf(today));
  const [adding, setAdding] = useState(false);

  const { ingresos, gastos, days } = useMemo(() => {
    const list = movements.filter((m) => monthOf(m.fecha) === month);
    let ing = 0;
    let gas = 0;
    const byDay = new Map<string, Movement[]>();
    for (const m of list) {
      if (m.tipo === 'ingreso') ing += m.monto;
      else gas += m.monto;
      const arr = byDay.get(m.fecha) ?? [];
      arr.push(m);
      byDay.set(m.fecha, arr);
    }
    const sorted = [...byDay.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([fecha, items]) => ({ fecha, items: items.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)) }));
    return { ingresos: ing, gastos: gas, days: sorted };
  }, [movements, month]);

  const balance = ingresos - gastos;
  const isCurrent = month === monthOf(today);

  return (
    <Card title="Mis finanzas" className="fz">
      <div className="fz-month">
        <button type="button" className="fz-arrow" aria-label="Mes anterior" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          ‹
        </button>
        <div className="fz-month-name" aria-live="polite">
          {monthLabel(month)}
          {!isCurrent && (
            <button type="button" className="fz-today" onClick={() => setMonth(monthOf(today))}>
              Ir al mes actual
            </button>
          )}
        </div>
        <button type="button" className="fz-arrow" aria-label="Mes siguiente" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          ›
        </button>
      </div>

      <dl className="fz-summary">
        <div>
          <dt>Ingresos</dt>
          <dd>{formatMoney(ingresos)}</dd>
        </div>
        <div>
          <dt>Gastos</dt>
          <dd>{formatMoney(gastos)}</dd>
        </div>
        <div className="fz-balance">
          <dt>Balance</dt>
          <dd className={balance < 0 ? 'fz-neg' : balance > 0 ? 'fz-pos' : undefined}>
            {balance > 0 ? '+' : ''}
            {formatMoney(balance)}
          </dd>
        </div>
      </dl>

      <Button block onClick={() => setAdding(true)}>
        Registrar movimiento
      </Button>

      {days.length === 0 ? (
        <Empty>No hay movimientos en {monthLabel(month).toLowerCase()}. Registra tus ingresos y gastos para ver a dónde va tu dinero.</Empty>
      ) : (
        <div className="fz-days">
          {days.map(({ fecha, items }) => (
            <section key={fecha} className="fz-day" aria-label={friendlyDate(fecha, today)}>
              <h3 className="fz-day-title">{friendlyDate(fecha, today)}</h3>
              <ul className="fz-list">
                {items.map((m) => (
                  <li key={m.id} className="fz-row">
                    <div className="fz-row-main">
                      <span className="fz-cat-name">{m.categoria}</span>
                      {m.nota && <span className="fz-note">{m.nota}</span>}
                    </div>
                    <span className={`fz-amt ${m.tipo === 'ingreso' ? 'fz-pos' : 'fz-out'}`}>
                      {m.tipo === 'ingreso' ? '+' : '−'}
                      {formatMoney(m.monto)}
                    </span>
                    <ConfirmDelete
                      compact
                      label="Borrar"
                      ariaLabel={`Borrar ${m.tipo} de ${m.categoria} por ${formatMoney(m.monto)}`}
                      confirmLabel="Sí, borrar"
                      onConfirm={async () => {
                        await store.deleteMovement(m.id);
                        await refresh();
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {adding && (
        <MovementSheet
          onClose={() => setAdding(false)}
          onSave={async (m) => {
            await store.saveMovement(m);
            await refresh();
            setMonth(monthOf(m.fecha));
            setAdding(false);
          }}
        />
      )}
    </Card>
  );
}
