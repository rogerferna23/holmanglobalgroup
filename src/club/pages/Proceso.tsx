import { useState, type ReactNode } from "react";
import { CLARIDAD_WA_URL, WHATSAPP_URL } from "@/lib/config";
import {
  AREAS, ESTADO_LABEL, enlaceActa, fechaCorta, programaPrincipal, promedioRueda, useMiProceso,
  PASOS, PASOS_ANTES, type Compromiso, type Medicion, type Programa,
} from "@/lib/proceso";
import { Candado } from "@/club/PanelBloqueado";
import { RedesPanel } from "@/components/redes-panel";
import { EntregablesPanel } from "@/components/entregables-panel";

/**
 * «Mi progreso»: el avance del cliente de HGG. Quien está en el club sin un
 * programa ve la sección con candado y una muestra de lo que tendría: es la
 * invitación a la Sesión de Claridad, no un regaño.
 */
export default function Proceso() {
  const proceso = useMiProceso();

  if (proceso.loading) return <div className="club-page"><p className="club-muted">Cargando tu proceso…</p></div>;

  const programa = programaPrincipal(proceso.programas);
  if (!programa) return <ProcesoBloqueado />;

  const sesiones = proceso.sesiones.filter((s) => s.programa_id === programa.id);
  const compromisos = proceso.compromisos.filter((c) => c.programa_id === programa.id);
  const mediciones = proceso.mediciones.filter((m) => m.programa_id === programa.id);

  return (
    <div className="club-page proc">
      <header className="club-page-head">
        <p className="club-eyebrow">Mi progreso</p>
        <h1>{programa.titulo}</h1>
        <p className="club-page-sub">
          Desde el {fechaCorta(programa.inicio)}
          {programa.sesiones_total ? ` · ${sesiones.length} de ${programa.sesiones_total} sesiones` : sesiones.length ? ` · ${sesiones.length} sesiones` : ""}
          {programa.estado !== "activo" && <> · <span className={`proc-estado is-${programa.estado}`}>{ESTADO_LABEL[programa.estado]}</span></>}
        </p>
      </header>

      <AvisoEstado programa={programa} />

      <PasoMeta programa={programa} />

      <PasoPensamientos programa={programa} />

      <PasoHabilidades programa={programa} />

      <Compromisos compromisos={compromisos} marcar={proceso.marcar} cambiarFecha={proceso.cambiarFecha} />

      {!esCaminoDePasos(programa) && <Camino programa={programa} />}

      <Rueda mediciones={mediciones} />

      <section className="proc-bloque">
        <EntregablesPanel
          programaId={programa.id}
          modo="cliente"
          encabezado={<div className="club-row-head"><h2>Tus entregables</h2></div>}
        />
      </section>

      <section className="proc-bloque">
        <RedesPanel
          programaId={programa.id}
          modo="cliente"
          encabezado={<div className="club-row-head"><h2>Tus redes</h2></div>}
        />
      </section>

      <section className="proc-bloque">
        <div className="club-row-head"><h2>Tus sesiones</h2></div>
        {sesiones.length === 0 ? (
          <p className="club-muted">Aquí van a quedar tus sesiones, cada una con su acta para descargar.</p>
        ) : (
          <ol className="proc-sesiones">
            {sesiones.map((s, i) => (
              <li key={s.id} className="proc-sesion">
                <span className="proc-sesion-num">{String(sesiones.length - i).padStart(2, "0")}</span>
                <div className="proc-sesion-info">
                  <span className="proc-sesion-fecha">{fechaCorta(s.fecha)}</span>
                  <h3>{s.titulo}</h3>
                  {s.resumen && <p>{s.resumen}</p>}
                </div>
                {s.acta_path && <BotonActa path={s.acta_path} preview={proceso.preview} />}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** Si las etapas del programa son los mismos 4 pasos (o sus nombres de antes), «Tu camino» sobra. */
function esCaminoDePasos(p: Programa) {
  return [PASOS, PASOS_ANTES].some((pasos) => p.etapas.length === pasos.length && p.etapas.every((e, i) => e === pasos[i]));
}

/** Cabecera de cada paso: «Paso 1 · Meta» y el título. */
function PasoHead({ n, titulo, extra }: { n: number; titulo: string; extra?: ReactNode }) {
  return (
    <div className="club-row-head proc-paso-head">
      <div>
        <span className="proc-label">Paso {n} · {PASOS[n - 1]}</span>
        <h2>{titulo}</h2>
      </div>
      {extra}
    </div>
  );
}

function PasoMeta({ programa }: { programa: Programa }) {
  const metas = programa.metas ?? [];
  const logradas = metas.filter((m) => m.hecha).length;
  return (
    <section className="proc-bloque">
      <PasoHead n={1} titulo="Tu meta" extra={metas.length > 0 && <span className="club-muted">{logradas} de {metas.length} metas logradas</span>} />
      <div className="proc-meta">
        {programa.sentido && <p className="proc-sentido">{programa.sentido}</p>}
        {programa.meta ? (
          <>
            <p className="proc-meta-texto">{programa.meta}</p>
            {programa.meta_fecha && <span className="proc-meta-fecha">Para el {fechaCorta(programa.meta_fecha)}</span>}
          </>
        ) : (
          <p className="club-muted">La definimos juntos en tu primera sesión: un resultado concreto que puedas ver y medir.</p>
        )}
      </div>
      {metas.length > 0 && (
        <ol className="proc-metas">
          {metas.map((m, i) => (
            <li key={i} className={m.hecha ? "is-hecha" : ""}>
              <span className="proc-metas-marca">{m.hecha ? "✓" : String(i + 1).padStart(2, "0")}</span>
              <span className="proc-metas-texto">{m.texto}</span>
              {m.fecha && <span className="proc-comp-fecha">{m.hecha ? "Lograda" : `Para el ${fechaCorta(m.fecha)}`}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function PasoPensamientos({ programa }: { programa: Programa }) {
  const creencias = programa.creencias ?? [];
  return (
    <section className="proc-bloque">
      <PasoHead n={2} titulo="Tu mentalidad" />
      {programa.tarjeta ? (
        <figure className="proc-tarjeta">
          <blockquote>{programa.tarjeta}</blockquote>
          <figcaption>Léela al despertar y antes de dormir. Te vuelves aquello en lo que piensas.</figcaption>
        </figure>
      ) : (
        <p className="club-muted">Aquí va tu tarjeta: tu meta escrita en presente, para leerla cada mañana y cada noche. La escribimos juntos.</p>
      )}
      {creencias.length > 0 && (
        <ul className="proc-creencias">
          {creencias.map((c, i) => (
            <li key={i}>
              <span className="proc-creencia-antes">{c.antes}</span>
              <span className="proc-creencia-flecha" aria-hidden="true">→</span>
              <span className="proc-creencia-ahora">{c.ahora}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PasoHabilidades({ programa }: { programa: Programa }) {
  const habilidades = programa.habilidades ?? [];
  return (
    <section className="proc-bloque">
      <PasoHead n={3} titulo="Tus habilidades" />
      {habilidades.length === 0 ? (
        <p className="club-muted">Las dos o tres habilidades que tu meta te pide desarrollar, y cómo vas en cada una.</p>
      ) : (
        <ul className="proc-rueda">
          {habilidades.map((h) => (
            <li key={h.nombre}>
              <span className="proc-rueda-area">{h.nombre}</span>
              <span className="proc-rueda-barras"><span className="proc-barra is-hoy" style={{ width: `${Math.min(10, Math.max(0, h.nivel)) * 10}%` }} /></span>
              <span className="proc-rueda-valor">{h.nivel}<em className="proc-de10">/10</em></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AvisoEstado({ programa }: { programa: Programa }) {
  if (programa.estado === "pausado") {
    return (
      <div className="club-prueba" role="status">
        <p><strong>Tu programa está en pausa.</strong> Todo tu avance sigue aquí. Escríbele a Holman y lo retomamos donde lo dejaste.</p>
        <a className="club-prueba-btn" href={`${WHATSAPP_URL}?text=${encodeURIComponent("Hola Holman, quiero retomar mi programa.")}`} target="_blank" rel="noopener noreferrer">Retomar</a>
      </div>
    );
  }
  if (programa.estado === "terminado") {
    return (
      <div className="club-prueba" role="status">
        <p><strong>Completaste tu programa{programa.terminado_at ? ` el ${fechaCorta(programa.terminado_at)}` : ""}.</strong> Tu historial queda guardado aquí, y tu club sigue incluido un mes más.</p>
      </div>
    );
  }
  return null;
}

function Camino({ programa }: { programa: Programa }) {
  const n = programa.etapas.length;
  const actual = Math.min(Math.max(programa.etapa_actual, 0), n - 1);
  const terminado = programa.estado === "terminado";
  return (
    <section className="proc-bloque">
      <div className="club-row-head"><h2>Tu camino</h2></div>
      <ol className="proc-camino" style={{ ["--n" as string]: n }}>
        {programa.etapas.map((e, i) => {
          const estado = terminado || i < actual ? "hecha" : i === actual ? "actual" : "siguiente";
          return (
            <li key={e} className={`proc-etapa is-${estado}`}>
              <span className="proc-etapa-num">{estado === "hecha" ? "✓" : String(i + 1).padStart(2, "0")}</span>
              <span className="proc-etapa-nombre">{e}</span>
              <span className="proc-etapa-estado">{estado === "hecha" ? "Lograda" : estado === "actual" ? "Estás aquí" : "Siguiente"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Compromisos({ compromisos, marcar, cambiarFecha }: {
  compromisos: Compromiso[];
  marcar: (id: string, hecho: boolean) => Promise<string | null>;
  cambiarFecha: (id: string, fecha: string | null) => Promise<string | null>;
}) {
  const [verHechos, setVerHechos] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendientes = compromisos.filter((c) => !c.hecho);
  const hechos = compromisos.filter((c) => c.hecho);

  const fila = (c: Compromiso) => (
    <li key={c.id} className={`proc-comp${c.hecho ? " is-hecho" : ""}`}>
      <label>
        <input type="checkbox" checked={c.hecho} onChange={async (e) => setError(await marcar(c.id, e.target.checked))} />
        <span className="proc-comp-texto">{c.texto}</span>
      </label>
      {!c.hecho && (editando === c.id ? (
        <input
          type="date"
          className="proc-comp-fecha-input"
          autoFocus
          defaultValue={c.fecha_limite ?? ""}
          aria-label="Nueva fecha"
          onChange={async (e) => { setEditando(null); setError(await cambiarFecha(c.id, e.target.value || null)); }}
          onBlur={() => setEditando(null)}
          onKeyDown={(e) => { if (e.key === "Escape") setEditando(null); }}
        />
      ) : (
        <button type="button" className="proc-comp-fecha" title="Cambiar la fecha" onClick={() => setEditando(c.id)}>
          {c.fecha_limite ? `Para el ${fechaCorta(c.fecha_limite)}` : "Ponerle fecha"} <span aria-hidden>✎</span>
        </button>
      ))}
    </li>
  );

  return (
    <section className="proc-bloque">
      <PasoHead n={4} titulo="Tus compromisos" extra={compromisos.length > 0 && <span className="club-muted">{hechos.length} de {compromisos.length} cumplidos</span>} />
      {compromisos.length === 0 ? (
        <p className="club-muted">Cada sesión deja compromisos concretos: lo que haces esta semana para acercarte a tu meta. Cuando cumplas uno, márcalo aquí; si necesitas otra fecha, tócala y cámbiala.</p>
      ) : (
        <>
          {pendientes.length > 0 ? <ul className="proc-comps">{pendientes.map(fila)}</ul> : <p className="club-muted">Cumpliste todos tus compromisos. 👏</p>}
          {hechos.length > 0 && (
            <>
              <button type="button" className="club-link proc-ver" onClick={() => setVerHechos((v) => !v)}>
                {verHechos ? "Ocultar los cumplidos" : `Ver los cumplidos (${hechos.length})`}
              </button>
              {verHechos && <ul className="proc-comps">{hechos.map(fila)}</ul>}
            </>
          )}
        </>
      )}
      {error && <p className="club-error">{error}</p>}
    </section>
  );
}

function Rueda({ mediciones }: { mediciones: Medicion[] }) {
  const inicio = mediciones[0];
  const hoy = mediciones.length > 1 ? mediciones[mediciones.length - 1] : undefined;
  const pInicio = promedioRueda(inicio);
  const pHoy = promedioRueda(hoy);

  return (
    <section className="proc-bloque">
      <div className="club-row-head">
        <h2>Tu Rueda de la Vida</h2>
        {pInicio !== null && (
          <span className="club-muted">
            Promedio {pInicio}{pHoy !== null && <> → <strong className="proc-sube">{pHoy}</strong></>}
          </span>
        )}
      </div>
      {!inicio ? (
        <p className="club-muted">En tu primera sesión medimos tu punto de partida. Cada mes la volvemos a medir para que veas tu avance.</p>
      ) : (
        <>
          <p className="proc-leyenda">
            <span className="proc-dot is-inicio" /> Inicio · {fechaCorta(inicio.fecha)}
            {hoy && <><span className="proc-dot is-hoy" /> Ahora · {fechaCorta(hoy.fecha)}</>}
          </p>
          <ul className="proc-rueda">
            {AREAS.map((a) => {
              const v0 = inicio.valores[a.id];
              const v1 = hoy?.valores[a.id];
              if (v0 == null && v1 == null) return null;
              const dif = v0 != null && v1 != null ? v1 - v0 : 0;
              return (
                <li key={a.id}>
                  <span className="proc-rueda-area">{a.nombre}</span>
                  <span className="proc-rueda-barras">
                    {v0 != null && <span className="proc-barra is-inicio" style={{ width: `${v0 * 10}%` }} />}
                    {v1 != null && <span className="proc-barra is-hoy" style={{ width: `${v1 * 10}%` }} />}
                  </span>
                  <span className="proc-rueda-valor">
                    {v1 ?? v0}{dif > 0 && <em className="proc-sube"> +{dif}</em>}
                  </span>
                </li>
              );
            })}
          </ul>
          {!hoy && <p className="club-muted">Este es tu punto de partida. En la próxima medición vas a ver aquí cuánto has avanzado.</p>}
        </>
      )}
    </section>
  );
}

function BotonActa({ path, preview }: { path: string; preview: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="club-btn small ghost"
      disabled={busy || preview}
      title={preview ? "En la vista previa no hay archivo" : undefined}
      onClick={async () => {
        setBusy(true);
        const url = await enlaceActa(path);
        setBusy(false);
        if (url) window.open(url, "_blank", "noopener");
      }}
    >
      {busy ? "Abriendo…" : "Descargar acta"}
    </button>
  );
}

/** Lo que ve quien está en el club sin programa: una muestra borrosa y la invitación. */
function ProcesoBloqueado() {
  return (
    <div className="club-lock proc-lock">
      <div className="club-lock-fondo proc-lock-fondo" aria-hidden="true">
        <div className="proc-meta"><span className="proc-label">Tu meta</span><p className="proc-meta-texto">Lanzar mi oferta y tener mis primeros tres clientes.</p></div>
        <ol className="proc-camino" style={{ ["--n" as string]: PASOS.length }}>
          {PASOS.map((e, i) => (
            <li key={e} className={`proc-etapa is-${i === 0 ? "hecha" : i === 1 ? "actual" : "siguiente"}`}>
              <span className="proc-etapa-num">{i === 0 ? "✓" : `0${i + 1}`}</span>
              <span className="proc-etapa-nombre">{e}</span>
            </li>
          ))}
        </ol>
        <ul className="proc-rueda">
          {AREAS.slice(0, 5).map((a, i) => (
            <li key={a.id}>
              <span className="proc-rueda-area">{a.nombre}</span>
              <span className="proc-rueda-barras">
                <span className="proc-barra is-inicio" style={{ width: `${30 + i * 8}%` }} />
                <span className="proc-barra is-hoy" style={{ width: `${55 + i * 7}%` }} />
              </span>
              <span className="proc-rueda-valor">{6 + (i % 3)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="club-lock-caja">
        <span className="club-lock-icono"><Candado /></span>
        <h1>Mi progreso</h1>
        <p>
          Así acompañamos a quienes trabajan su proceso con nosotros, con la fórmula M2H2: tus metas,
          tu mentalidad, tus habilidades y tus hábitos de cada semana. Con tus sesiones, su acta
          y tu Rueda de la Vida antes y ahora.
        </p>
        <a href={CLARIDAD_WA_URL} target="_blank" rel="noopener noreferrer" className="club-btn">Agenda tu Sesión de Claridad</a>
        <small>Se abre con cualquier programa de Holman Global Group.</small>
      </div>
    </div>
  );
}
