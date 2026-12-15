import { useState } from 'react';

const CLAVE = 'ecos-metas-ayuda-cerrada';

function leerCerrada(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

/** Explicación corta de cómo funcionan las metas. Se puede cerrar y volver a abrir. */
export function MetasAyuda() {
  const [cerrada, setCerrada] = useState(leerCerrada);

  function cambiar(v: boolean) {
    setCerrada(v);
    try {
      if (v) localStorage.setItem(CLAVE, '1');
      else localStorage.removeItem(CLAVE);
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
  }

  if (cerrada) {
    return (
      <button type="button" className="core-link-btn mt-ayuda-abrir" onClick={() => cambiar(false)}>
        ¿Cómo funcionan las metas?
      </button>
    );
  }

  return (
    <section className="mt-ayuda" aria-label="Cómo funcionan las metas">
      <div className="mt-ayuda-top">
        <strong>¿Cómo funcionan las metas?</strong>
        <button type="button" className="mt-ayuda-cerrar" onClick={() => cambiar(true)} aria-label="Cerrar explicación">
          ✕
        </button>
      </div>
      <p>
        Los <b>hábitos</b> son lo que haces cada día. Las <b>metas</b> son lo que quieres <b>lograr</b> con el tiempo, y
        te dan XP extra al cumplirlas.
      </p>
      <ul>
        <li>
          <b>Con un número:</b> cuando tu meta se puede contar. Ej.: <i>“Leer 12 libros este año”</i> o{' '}
          <i>“Ahorrar $1.000.000”</i>. Vas sumando tu avance con + y −.
        </li>
        <li>
          <b>Por pasos:</b> cuando tu meta es una lista de cosas por hacer. Ej.: <i>“Sacar mi licencia”</i> → estudiar,
          examen teórico, examen práctico. Marcas cada paso al cumplirlo.
        </li>
      </ul>
      <p className="ui-muted">Puedes ponerle fecha límite y el área de tu vida a la que pertenece. Toca una meta para editarla.</p>
    </section>
  );
}
