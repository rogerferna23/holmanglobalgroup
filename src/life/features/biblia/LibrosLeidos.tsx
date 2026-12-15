import { useMemo, useState } from 'react';
import { LIBROS } from '../../data/bibliaLibros';
import { useAppData } from '../../lib/AppData';
import { capitulosLeidos } from './planes';
import './biblia.css';

const AT = LIBROS.slice(0, 39).map((_, i) => i);
const NT = LIBROS.slice(39).map((_, i) => i + 39);

/**
 * "¿Ya leíste libros completos por tu cuenta?" La persona toca libros enteros y quedan marcados
 * en cualquier plan (clave "l:<libro>"). No dan XP: la XP es por lo que se lee con la app.
 */
export function LibrosLeidos({ abiertoInicial = false }: { abiertoInicial?: boolean }) {
  const { bibleReadings, store, refresh } = useAppData();
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [pend, setPend] = useState<Record<number, boolean>>({});
  const [error, setError] = useState(false);

  const propias = useMemo(() => new Set(bibleReadings), [bibleReadings]);
  const caps = useMemo(() => capitulosLeidos(bibleReadings), [bibleReadings]);
  const completo = (i: number) => {
    if (i in pend) return pend[i];
    if (propias.has(`l:${i}`)) return true;
    for (let c = 1; c <= LIBROS[i].capitulos; c++) if (!caps.has(`${i}:${c}`)) return false;
    return true;
  };
  const marcados = LIBROS.filter((_, i) => completo(i)).length;

  async function poner(libros: number[], leido: boolean) {
    // Solo se pueden desmarcar los libros marcados aquí (no lo leído con un plan).
    const cambios = libros.filter((i) => (leido ? !completo(i) : propias.has(`l:${i}`)));
    if (!cambios.length) return;
    setError(false);
    setPend((p) => ({ ...p, ...Object.fromEntries(cambios.map((i) => [i, leido])) }));
    try {
      await Promise.all(cambios.map((i) => store.setBibleReading(`l:${i}`, leido)));
      await refresh();
    } catch {
      setError(true);
    } finally {
      setPend((p) => {
        const n = { ...p };
        for (const i of cambios) delete n[i];
        return n;
      });
    }
  }

  const grupo = (titulo: string, libros: number[]) => {
    const todos = libros.every(completo);
    return (
      <div className="ll-grupo">
        <div className="ll-grupo-top">
          <span className="core-field-label">{titulo}</span>
          <button type="button" className="ll-todos" onClick={() => void poner(libros, !todos)}>
            {todos ? 'Quitar todos' : 'Marcar todos'}
          </button>
        </div>
        <div className="ll-chips">
          {libros.map((i) => (
            <button key={i} type="button" className="ll-chip" aria-pressed={completo(i)} onClick={() => void poner([i], !completo(i))}>
              {LIBROS[i].nombre}
            </button>
          ))}
        </div>
      </div>
    );
  };

  if (!abierto) {
    return (
      <button type="button" className="ui-btn ui-btn-ghost ui-btn-block" onClick={() => setAbierto(true)}>
        {marcados > 0 ? `Libros que ya leí (${marcados} de 66)` : '¿Ya leíste libros completos? Márcalos'}
      </button>
    );
  }

  return (
    <div className="ll">
      <p className="ui-muted">Toca cada libro que ya leíste completo: se marcan todos sus capítulos de una vez. Quedan marcados en cualquier plan y la app se los salta.</p>
      {grupo('Escrituras Hebreas (Génesis a Malaquías)', AT)}
      {grupo('Escrituras Griegas (Mateo a Apocalipsis)', NT)}
      {error && (
        <p className="core-error" role="alert">
          No se pudo guardar. Intenta de nuevo.
        </p>
      )}
      <button type="button" className="ui-btn ui-btn-ghost ui-btn-block" onClick={() => setAbierto(false)}>
        Listo ({marcados} de 66)
      </button>
    </div>
  );
}
