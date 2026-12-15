import { useRef, useState } from 'react';
import { useAppData } from '../../lib/AppData';
import { LIBROS } from '../../data/bibliaLibros';
import type { PlanLectura } from '../../lib/types';
import { PLANES, indiceDesde, lecturasDe } from './planes';
import { LibrosLeidos } from './LibrosLeidos';
import './biblia.css';

interface Props {
  plan: PlanLectura;
  inicio: number | null;
  onChange: (plan: PlanLectura, inicio: number | null) => void;
}

/** Las preguntas del plan de lectura: ¿cómo quieres leer? y ¿ya leíste algo por tu cuenta? */
export function PlanLecturaSelector({ plan, inicio, onChange }: Props) {
  const [yaVoy, setYaVoy] = useState(inicio !== null && inicio > 0);
  // Si ya venía leyendo, se arranca en el libro y capítulo donde va.
  const [donde] = useState(() => {
    const primero = inicio ? lecturasDe(plan)[inicio]?.capitulos[0] : undefined;
    const [l, c] = (primero ?? '0:1').split(':').map(Number);
    return { l, c };
  });
  const [libro, setLibro] = useState(donde.l);
  const [cap, setCap] = useState(donde.c);

  const elegirInicio = (p: PlanLectura, l: number, c: number) => onChange(p, indiceDesde(p, l, c));

  // "Voy en Salmos 130": los capítulos 1 a 129 de ese libro quedan leídos (clave "l:<libro>:<hasta>"), sin XP.
  const { bibleReadings, store, refresh } = useAppData();
  const parcial = useRef<string | null>(null);
  async function marcarAnteriores(l: number, c: number) {
    const nueva = c > 1 ? `l:${l}:${c - 1}` : null;
    // Se quita la marca parcial anterior de ese mismo libro (si la persona cambia de capítulo).
    const viejas = bibleReadings.filter((k) => k.startsWith(`l:${l}:`) && k !== nueva);
    if (parcial.current && parcial.current !== nueva && !viejas.includes(parcial.current)) viejas.push(parcial.current);
    try {
      for (const k of viejas) await store.setBibleReading(k, false);
      if (nueva) await store.setBibleReading(nueva, true);
      parcial.current = nueva;
      await refresh();
    } catch {
      /* si falla, la persona puede marcarlo de nuevo */
    }
  }

  return (
    <div className="plan-sel">
      <span className="core-field-label">¿Cómo quieres leer la Biblia?</span>
      <div className="core-options">
        {PLANES.map((p) => (
          <button
            key={p.id}
            type="button"
            className="core-option"
            aria-pressed={plan === p.id}
            onClick={() => (yaVoy ? elegirInicio(p.id, libro, cap) : onChange(p.id, null))}
          >
            <strong>
              {p.emoji} {p.nombre}
            </strong>
            <span>{p.descripcion}</span>
          </button>
        ))}
      </div>

      <span className="core-field-label">¿Ya leíste algo de la Biblia por tu cuenta?</span>
      <div className="core-segment" role="radiogroup" aria-label="Ya leíste algo">
        <button
          type="button"
          role="radio"
          aria-checked={!yaVoy}
          onClick={() => {
            setYaVoy(false);
            onChange(plan, null);
          }}
        >
          No, empiezo desde el principio
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={yaVoy}
          onClick={() => {
            setYaVoy(true);
            elegirInicio(plan, libro, cap);
            void marcarAnteriores(libro, cap);
          }}
        >
          Sí, ya voy leyendo
        </button>
      </div>

      {yaVoy && (
        <>
          <span className="core-field-label">1. ¿En qué capítulo vas ahora?</span>
          <div className="plan-sel-desde">
            <label className="ui-field">
              <span className="core-field-label">Libro</span>
              <select
                value={libro}
                onChange={(e) => {
                  const l = Number(e.target.value);
                  setLibro(l);
                  setCap(1);
                  elegirInicio(plan, l, 1);
                  void marcarAnteriores(l, 1);
                }}
              >
                {LIBROS.map((l, i) => (
                  <option key={l.slug} value={i}>
                    {l.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="ui-field">
              <span className="core-field-label">Capítulo</span>
              <select
                value={cap}
                onChange={(e) => {
                  const c = Number(e.target.value);
                  setCap(c);
                  elegirInicio(plan, libro, c);
                  void marcarAnteriores(libro, c);
                }}
              >
                {Array.from({ length: LIBROS[libro].capitulos }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {cap > 1 && (
            <p className="ui-muted">
              ✓ {LIBROS[libro].nombre} {cap === 2 ? '1' : `1 al ${cap - 1}`} quedan marcados como leídos. Sigues en {LIBROS[libro].nombre} {cap}.
            </p>
          )}
          <span className="core-field-label">2. ¿Qué otros libros ya leíste completos?</span>
          <LibrosLeidos abiertoInicial />
        </>
      )}
    </div>
  );
}
