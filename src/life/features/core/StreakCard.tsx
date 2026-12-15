import { Link } from 'react-router-dom';
import { Card } from '../../components/ui';
import { WEEKDAY_LABELS } from '../../lib/dates';
import type { EstadoDia, RachaInfo } from '../../lib/game';
import { DAY_LETTER } from './days';
import { IconFlame } from './icons';
import { ruta } from '../../lib/ruta';

const ESTADO_TEXTO: Record<EstadoDia, string> = {
  hecho: 'cumplido',
  fallado: 'no cumplido',
  protegido: 'salvado por un escudo',
  descanso: 'descanso',
  hoy: 'hoy, pendiente',
  futuro: 'aún no llega',
};

/** `sinHabitosRacha`: la persona no ha elegido ningún hábito que cuente para la racha. */
export function StreakCard({ racha, sinHabitosRacha = false }: { racha: RachaInfo; sinHabitosRacha?: boolean }) {
  const { actual, mejor, semana, escudos, faltanParaEscudo } = racha;
  if (sinHabitosRacha) {
    return (
      <Card className="streak">
        <div className="streak-row">
          <span className="streak-icon" aria-hidden="true">
            <IconFlame size={26} />
          </span>
          <div className="streak-main">
            <div className="streak-title">Elige tu racha</div>
            <div className="ui-muted">
              Tú decides qué hábitos cuentan: solo ejercicio, meditación o los que quieras. Cada día que los cumplas, tu racha
              sube.
            </div>
          </div>
        </div>
        <Link to={ruta('/areas')} className="streak-cta">
          Elegir mis hábitos de racha
        </Link>
      </Card>
    );
  }
  return (
    <Card className="streak">
      <div className="streak-row">
        <span className="streak-icon" aria-hidden="true">
          <IconFlame size={26} />
        </span>
        <div className="streak-main">
          <div className="streak-num">
            {actual} <span>{actual === 1 ? 'día seguido' : 'días seguidos'}</span>
          </div>
          <div className="ui-muted">Tu mejor racha: {mejor} {mejor === 1 ? 'día' : 'días'}</div>
        </div>
        <div className="streak-escudos" title="Escudos de racha" aria-label={`${escudos} ${escudos === 1 ? 'escudo' : 'escudos'} de racha`}>
          <span aria-hidden="true">🛡️</span>
          <b>{escudos}</b>
        </div>
      </div>
      <p className="streak-escudo-txt">
        {escudos > 0
          ? `🛡️ Tienes ${escudos} ${escudos === 1 ? 'escudo' : 'escudos'}: si un día fallas, tu racha no se pierde.`
          : 'Sin escudos por ahora.'}
        {faltanParaEscudo > 0 ? ` Cumple ${faltanParaEscudo} ${faltanParaEscudo === 1 ? 'día más' : 'días más'} para ganar otro.` : ' Tienes el máximo (2).'}
      </p>
      <ol className="streak-week" aria-label="Esta semana">
        {semana.map((d) => (
          <li key={d.fecha} className={`streak-day is-${d.estado}`} aria-label={`${WEEKDAY_LABELS[d.weekday]}: ${ESTADO_TEXTO[d.estado]}`}>
            <span aria-hidden="true">{d.estado === 'protegido' ? '🛡️' : DAY_LETTER[d.weekday]}</span>
          </li>
        ))}
      </ol>
      <div className="streak-legend" aria-hidden="true">
        <span><i className="is-hecho" /> Cumplido</span>
        <span><i className="is-fallado" /> No cumplido</span>
        {semana.some((d) => d.estado === 'protegido') && (
          <span><i className="is-protegido" /> Escudo</span>
        )}
        <span><i className="is-descanso" /> Descanso</span>
      </div>
    </Card>
  );
}
