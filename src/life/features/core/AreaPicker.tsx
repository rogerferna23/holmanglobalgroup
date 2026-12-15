import { areaColor } from '../../components/ui';
import { AREAS } from '../../data/areas';
import type { AreaId } from '../../lib/types';

/** Tarjetas seleccionables de áreas, con su color y descripción. */
export function AreaPicker({ value, onChange }: { value: AreaId[]; onChange: (v: AreaId[]) => void }) {
  return (
    <div className="core-area-pick">
      {AREAS.map((a) => {
        const on = value.includes(a.id);
        return (
          <button
            key={a.id}
            type="button"
            className="core-area-card"
            aria-pressed={on}
            style={{ ['--area' as string]: areaColor(a.id) }}
            onClick={() => onChange(on ? value.filter((x) => x !== a.id) : [...value, a.id])}
          >
            <span className="core-area-bar" aria-hidden="true" />
            <span className="core-area-text">
              <span className="core-area-name">{a.nombre}</span>
              <span className="core-area-desc">{a.descripcion}</span>
            </span>
            <span className="core-area-check" aria-hidden="true">{on ? '✓' : ''}</span>
          </button>
        );
      })}
    </div>
  );
}
