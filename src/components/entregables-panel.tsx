import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { fechaCorta } from "@/lib/proceso";
import {
  abrirPdf, agrupar, contarPaginas, useEntregables,
  type Entregable, type Entregables, type GrupoEntregable, type NotaEntregable,
} from "@/lib/entregables";

type Modo = "cliente" | "admin";
type PdfDoc = Awaited<ReturnType<typeof abrirPdf>>;

/**
 * Entregables de un cliente (manual de marca, propuestas…). Lo mismo en dos lugares:
 *   · «cliente» → «Mi progreso»: abre cada versión, deja notas por página y aprueba.
 *   · «admin»   → Torre → ficha del cliente: sube versiones, lee y resuelve notas.
 */
export function EntregablesPanel({ programaId, modo, autor, encabezado }: {
  programaId: string; modo: Modo; autor?: string;
  /** Título que se pinta arriba; el cliente sin entregables no ve nada. */
  encabezado?: ReactNode;
}) {
  const ent = useEntregables(programaId);
  const [abierto, setAbierto] = useState<{ titulo: string; id: string } | null>(null);
  const grupos = useMemo(() => agrupar(ent.entregables), [ent.entregables]);

  if (ent.loading) return modo === "cliente" ? null : <p className="rp-muted">Cargando entregables…</p>;
  if (modo === "cliente" && !grupos.length) return null;

  const grupoAbierto = abierto ? grupos.find((g) => g.titulo === abierto.titulo) : undefined;

  return (
    <div className="ent">
      {encabezado}
      {ent.error && modo === "admin" && (
        <p className="rp-error">{ent.error.includes("does not exist") || ent.error.includes("schema cache") ? "Falta correr la migración 20261217_hgg_entregables.sql." : ent.error}</p>
      )}
      {modo === "cliente" && <p className="rp-muted">Ábrelo, pasa las páginas y déjanos tus notas al lado de cada una. Con eso armamos la siguiente versión.</p>}
      {modo === "admin" && <Subir ent={ent} titulos={grupos.map((g) => g.titulo)} />}

      {grupos.length > 0 ? (
        <ul className="ent-lista">
          {grupos.map((g) => (
            <TarjetaGrupo key={g.titulo} grupo={g} notas={ent.notas} modo={modo} ent={ent} abrir={(id) => setAbierto({ titulo: g.titulo, id })} />
          ))}
        </ul>
      ) : (
        <p className="rp-muted">Todavía no hay entregables. Sube el PDF del manual, la propuesta o la maqueta y el cliente lo ve en su «Mi progreso».</p>
      )}

      {grupoAbierto && abierto && (
        <Visor grupo={grupoAbierto} inicial={abierto.id} ent={ent} modo={modo} autor={autor} cerrar={() => setAbierto(null)} />
      )}
    </div>
  );
}

// --- Lista ----------------------------------------------------------------------

const ESTADO: Record<Entregable["estado"], string> = { revision: "En revisión", aprobado: "Aprobado", archivado: "Archivado" };

function TarjetaGrupo({ grupo, notas, modo, ent, abrir }: {
  grupo: GrupoEntregable; notas: NotaEntregable[]; modo: Modo; ent: Entregables; abrir: (id: string) => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const versiones = modo === "cliente" ? grupo.versiones.filter((v) => v.estado !== "archivado") : grupo.versiones;
  const ultima = versiones[versiones.length - 1];
  if (!ultima) return null;
  const abiertas = (id: string) => notas.filter((n) => n.entregable_id === id && n.autor === "cliente" && !n.resuelta).length;

  return (
    <li className="ent-grupo">
      <div className="ent-grupo-head">
        <div>
          <h3>{grupo.titulo}</h3>
          <span className="rp-fecha">Subido el {fechaCorta(ultima.created_at)}</span>
        </div>
        <button type="button" className="rp-btn rp-btn-oro" onClick={() => abrir(ultima.id)}>Abrir</button>
      </div>
      <ul className="ent-versiones">
        {versiones.map((v) => {
          const n = abiertas(v.id);
          return (
            <li key={v.id} className={`ent-version is-${v.estado}`}>
              <button type="button" className="ent-version-btn" onClick={() => abrir(v.id)}>
                <strong>{v.version}</strong>
                <span>{ESTADO[v.estado]}{v.paginas ? ` · ${v.paginas} páginas` : ""}{n ? ` · ${n} ${n === 1 ? "nota" : "notas"} por resolver` : ""}</span>
              </button>
              {modo === "admin" && (
                <button
                  type="button"
                  className="rp-link"
                  onClick={async () => setMsg(await ent.cambiarEntregable(v.id, { estado: v.estado === "archivado" ? "revision" : "archivado" }))}
                >
                  {v.estado === "archivado" ? "Volver a mostrar" : "Archivar"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {msg && <p className="rp-error">{msg}</p>}
    </li>
  );
}

// --- Subir una versión (Torre) ----------------------------------------------------

function Subir({ ent, titulos }: { ent: Entregables; titulos: string[] }) {
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [version, setVersion] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!archivo || !titulo.trim()) return;
    setBusy(true);
    const paginas = await contarPaginas(archivo);
    const err = await ent.subir({ titulo: titulo.trim(), version: version.trim() || "Versión 1", archivo, paginas });
    setBusy(false);
    if (err) { setMsg(err); return; }
    setMsg(`Listo: ${titulo.trim()} · ${version.trim() || "Versión 1"} ya está en su «Mi progreso».`);
    setTitulo(""); setVersion(""); setArchivo(null); setAbierto(false);
  }

  if (!abierto) {
    return (
      <div className="rp-form-acciones">
        <button type="button" className="rp-btn rp-btn-oro" onClick={() => { setAbierto(true); setMsg(null); }}>+ Subir entregable</button>
        {msg && <p className="rp-muted">{msg}</p>}
      </div>
    );
  }
  return (
    <form className="rp-form rp-form-grid" onSubmit={enviar}>
      <label>Qué es
        <input list="ent-titulos" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Manual de marca" required />
        <datalist id="ent-titulos">{titulos.map((t) => <option key={t} value={t} />)}</datalist>
      </label>
      <label>Versión
        <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Versión clara, Borrador 2…" />
      </label>
      <label className="rp-span2">PDF
        <input type="file" accept="application/pdf" required onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
      </label>
      <p className="rp-muted rp-span2">Para una versión nueva de algo que ya subiste, usa el mismo «Qué es»: quedan juntas y las notas de antes se guardan con la anterior.</p>
      {msg && <p className="rp-error rp-span2">{msg}</p>}
      <div className="rp-form-acciones rp-span2">
        <button type="submit" className="rp-btn rp-btn-oro" disabled={busy}>{busy ? "Subiendo…" : "Subir"}</button>
        <button type="button" className="rp-btn" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </form>
  );
}

// --- Visor: página a la izquierda, notas a la derecha -------------------------------

function Visor({ grupo, inicial, ent, modo, autor, cerrar }: {
  grupo: GrupoEntregable; inicial: string; ent: Entregables; modo: Modo; autor?: string; cerrar: () => void;
}) {
  const versiones = modo === "cliente" ? grupo.versiones.filter((v) => v.estado !== "archivado") : grupo.versiones;
  const [id, setId] = useState(inicial);
  const actual = versiones.find((v) => v.id === id) ?? versiones[versiones.length - 1];
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [pagina, setPagina] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [sinNotas, setSinNotas] = useState(false);
  const total = doc?.numPages ?? actual?.paginas ?? 1;

  // Abre el PDF de la versión elegida.
  useEffect(() => {
    if (!actual) return;
    let vivo = true;
    let abierto: PdfDoc | null = null;
    setDoc(null); setFalla(null); setPagina(1);
    void (async () => {
      const url = await ent.enlace(actual.archivo_path);
      if (!url) { if (vivo) setFalla("No pudimos abrir el archivo. Vuelve a intentarlo en un momento."); return; }
      try {
        abierto = await abrirPdf(url);
        if (vivo) setDoc(abierto); else void abierto.loadingTask.destroy();
      } catch {
        if (vivo) setFalla("No pudimos abrir el archivo. Vuelve a intentarlo en un momento.");
      }
    })();
    return () => { vivo = false; void abierto?.loadingTask.destroy(); };
    // El enlace cambia de identidad con cada carga; basta con la ruta del archivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual?.archivo_path]);

  // Teclado: flechas para pasar de página, Escape para cerrar.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const escribiendo = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (e.key === "Escape") cerrar();
      else if (!escribiendo && e.key === "ArrowRight") setPagina((p) => Math.min(total, p + 1));
      else if (!escribiendo && e.key === "ArrowLeft") setPagina((p) => Math.max(1, p - 1));
      else if (!escribiendo && (e.key === "+" || e.key === "=")) setZoom((z) => limitar(z * 1.25));
      else if (!escribiendo && e.key === "-") setZoom((z) => limitar(z / 1.25));
      else if (!escribiendo && e.key === "0") setZoom(1);
    };
    window.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = overflow; };
  }, [cerrar, total]);

  if (!actual) return null;
  const notas = ent.notas.filter((n) => n.entregable_id === actual.id);

  return (
    <div className="ent-visor" role="dialog" aria-modal="true" aria-label={`${grupo.titulo} · ${actual.version}`}>
      <header className="ent-visor-head">
        <div className="ent-visor-titulo">
          <strong>{grupo.titulo}</strong>
          {versiones.length > 1 ? (
            <div className="rp-chips" role="tablist" aria-label="Versiones">
              {versiones.map((v) => (
                <button key={v.id} type="button" role="tab" aria-selected={v.id === actual.id} className={`rp-chip${v.id === actual.id ? " is-on" : ""}`} onClick={() => setId(v.id)}>{v.version}</button>
              ))}
            </div>
          ) : <span className="rp-fecha">{actual.version}</span>}
        </div>
        <button type="button" className="ent-cerrar" onClick={cerrar} aria-label="Cerrar">✕</button>
      </header>

      <div className={`ent-visor-cuerpo${sinNotas ? " sin-notas" : ""}`}>
        <div className="ent-hoja" role="region" aria-label={`Página ${pagina} de ${total}`}>
          {falla ? <div className="ent-lienzo"><p className="rp-muted">{falla}</p></div>
            : doc ? <Pagina doc={doc} numero={pagina} zoom={zoom} setZoom={setZoom} />
            : <div className="ent-lienzo"><p className="rp-muted">Abriendo…</p></div>}
          <nav className="ent-paginas">
            <div className="ent-grupo-btn">
              <button type="button" className="rp-btn" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior">‹</button>
              <span>Página {pagina} de {total}</span>
              <button type="button" className="rp-btn" disabled={pagina >= total} onClick={() => setPagina((p) => p + 1)} aria-label="Página siguiente">›</button>
            </div>
            <div className="ent-grupo-btn">
              <button type="button" className="rp-btn" disabled={zoom <= ZOOM_MIN} onClick={() => setZoom(limitar(zoom / 1.25))} aria-label="Alejar">−</button>
              <button type="button" className="ent-zoom" onClick={() => setZoom(1)} title="Ver la hoja entera">{zoom === 1 ? "Hoja entera" : `${Math.round(zoom * 100)} %`}</button>
              <button type="button" className="rp-btn" disabled={zoom >= ZOOM_MAX} onClick={() => setZoom(limitar(zoom * 1.25))} aria-label="Acercar">+</button>
              <button type="button" className="ent-zoom ent-solo-pc" onClick={() => setSinNotas((v) => !v)}>{sinNotas ? "Ver notas" : "Ocultar notas"}</button>
            </div>
          </nav>
        </div>

        <Notas
          key={actual.id}
          entregable={actual}
          notas={notas}
          pagina={pagina}
          irA={setPagina}
          ent={ent}
          modo={modo}
          autor={autor}
        />
      </div>
    </div>
  );
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4;
const limitar = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

/**
 * Pinta una página del PDF. Con zoom 1 la hoja entera cabe en la caja; con más,
 * crece y la caja se desplaza. Acercar: botones, doble clic, pellizco en el
 * celular o en el trackpad (y Ctrl + rueda).
 */
function Pagina({ doc, numero, zoom, setZoom }: { doc: PdfDoc; numero: number; zoom: number; setZoom: (z: number) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [medida, setMedida] = useState({ w: 0, h: 0 });
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setMedida({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Cada página nueva arranca arriba.
  useEffect(() => { caja.current?.scrollTo(0, 0); }, [numero]);

  // Pellizco del trackpad (llega como rueda con Ctrl) y Ctrl + rueda.
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom(limitar(zoomRef.current * Math.exp(-e.deltaY / 200)));
    };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [setZoom]);

  // Pellizco con dos dedos en el celular: escala en vivo y al soltar se repinta nítida.
  const pellizco = useRef<{ d: number; r: number } | null>(null);
  const distancia = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  function tocar(e: React.TouchEvent) {
    if (e.touches.length === 2) pellizco.current = { d: distancia(e.touches), r: 1 };
  }
  function mover(e: React.TouchEvent) {
    const p = pellizco.current;
    if (!p || e.touches.length !== 2 || !lienzo.current) return;
    p.r = limitar(zoomRef.current * (distancia(e.touches) / p.d)) / zoomRef.current;
    lienzo.current.style.transform = `scale(${p.r})`;
  }
  function soltar() {
    const p = pellizco.current;
    if (!p) return;
    pellizco.current = null;
    if (lienzo.current) lienzo.current.style.transform = "";
    if (Math.abs(p.r - 1) > 0.02) setZoom(limitar(zoomRef.current * p.r));
  }

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas || !medida.w) return;
    let tarea: { cancel: () => void; promise: Promise<void> } | null = null;
    let vivo = true;
    void (async () => {
      const page = await doc.getPage(numero);
      if (!vivo) return;
      const base = page.getViewport({ scale: 1 });
      // Zoom 1: la hoja entera cabe (ancho y alto de la caja, menos el margen).
      const w = medida.w - 32;
      const h = medida.h - 32;
      const ajuste = Math.min(w / base.width, h > 200 ? h / base.height : Infinity);
      const escala = ajuste * zoom;
      // Nitidez de pantalla retina, sin pasar de ~6.000 px de ancho de lienzo.
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 6000 / (base.width * escala));
      const viewport = page.getViewport({ scale: escala * dpr });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      tarea = page.render({ canvas, viewport });
      await tarea.promise.catch(() => undefined);
    })();
    return () => { vivo = false; tarea?.cancel(); };
  }, [doc, numero, medida, zoom]);

  return (
    <div
      ref={caja}
      className={`ent-lienzo${zoom > 1 ? " is-zoom" : ""}`}
      onDoubleClick={() => setZoom(zoom > 1 ? 1 : 2)}
      onTouchStart={tocar}
      onTouchMove={mover}
      onTouchEnd={soltar}
      onTouchCancel={soltar}
    >
      <div className="ent-pagina"><canvas ref={lienzo} /></div>
    </div>
  );
}

// --- Notas de la página ---------------------------------------------------------------

function Notas({ entregable, notas, pagina, irA, ent, modo, autor }: {
  entregable: Entregable; notas: NotaEntregable[]; pagina: number; irA: (p: number) => void;
  ent: Entregables; modo: Modo; autor?: string;
}) {
  const [texto, setTexto] = useState("");
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const enRevision = entregable.estado === "revision";
  // El cliente escribe mientras está en revisión; el equipo responde siempre.
  const puedeEscribir = modo === "admin" || enRevision;
  const dePagina = notas.filter((n) => n.pagina === pagina);
  const otras = notas.filter((n) => n.pagina !== pagina);
  const porPagina = [...new Set(otras.map((n) => n.pagina))].sort((a, b) => a - b);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    const err = await ent.anotar({
      entregable_id: entregable.id, programa_id: entregable.programa_id, pagina, texto: t,
      autor: modo === "admin" ? "equipo" : "cliente", autor_nombre: modo === "admin" ? autor ?? "Holman" : null,
    });
    setError(err);
    if (!err) setTexto("");
  }

  return (
    <aside className="ent-notas" aria-label="Notas">
      <div className="ent-notas-head">
        <h3>Página {pagina}</h3>
        <span className="rp-fecha">{dePagina.length ? `${dePagina.length} ${dePagina.length === 1 ? "nota" : "notas"}` : "Sin notas"}</span>
      </div>

      {dePagina.length > 0 && (
        <ul className="ent-notas-lista">
          {dePagina.map((n) => {
            const mia = modo === "cliente" ? n.autor === "cliente" : n.autor === "equipo";
            const editable = mia && !n.resuelta && (modo === "admin" || enRevision);
            return (
              <li key={n.id} className={`ent-nota is-${n.autor}${n.resuelta ? " is-resuelta" : ""}`}>
                <span className="ent-nota-quien">{n.autor === "equipo" ? n.autor_nombre ?? "Equipo HGG" : modo === "cliente" ? "Tú" : "Cliente"} · {fechaCorta(n.created_at)}{n.resuelta && " · Resuelta"}</span>
                {editando?.id === n.id ? (
                  <form className="ent-nota-editar" onSubmit={async (e) => { e.preventDefault(); setError(await ent.cambiarNota(n.id, { texto: editando.texto.trim() })); setEditando(null); }}>
                    <textarea rows={3} value={editando.texto} onChange={(e) => setEditando({ id: n.id, texto: e.target.value })} autoFocus />
                    <div className="rp-form-acciones">
                      <button type="submit" className="rp-btn rp-btn-oro" disabled={!editando.texto.trim()}>Guardar</button>
                      <button type="button" className="rp-btn" onClick={() => setEditando(null)}>Cancelar</button>
                    </div>
                  </form>
                ) : <p>{n.texto}</p>}
                {editando?.id !== n.id && (
                  <div className="ent-nota-acciones">
                    {editable && <button type="button" className="rp-link" onClick={() => setEditando({ id: n.id, texto: n.texto })}>Corregir</button>}
                    {editable && <button type="button" className="rp-link" onClick={async () => setError(await ent.borrarNota(n.id))}>Borrar</button>}
                    {modo === "admin" && n.autor === "cliente" && (
                      <button type="button" className="rp-link" onClick={async () => setError(await ent.cambiarNota(n.id, { resuelta: !n.resuelta }))}>
                        {n.resuelta ? "Volver a abrir" : "Marcar resuelta"}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {puedeEscribir ? (
        <form className="ent-nueva" onSubmit={guardar}>
          <label htmlFor="ent-texto" className="rp-fecha">{modo === "admin" ? "Responder en esta página" : "Tu nota sobre esta página"}</label>
          <textarea
            id="ent-texto"
            rows={4}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={modo === "admin" ? "Ya lo cambiamos en la versión 2…" : "Me gusta el logo B. El café lo quisiera más claro…"}
          />
          <button type="submit" className="rp-btn rp-btn-oro" disabled={!texto.trim()}>Guardar nota</button>
        </form>
      ) : (
        <p className="rp-muted">{entregable.estado === "aprobado" ? `Aprobaste esta versión${entregable.aprobado_at ? ` el ${fechaCorta(entregable.aprobado_at)}` : ""}.` : "Esta versión ya no recibe notas."}</p>
      )}
      {error && <p className="rp-error" role="alert">{error}</p>}

      {porPagina.length > 0 && (
        <div className="ent-otras">
          <span className="rp-fecha">Notas en otras páginas</span>
          <div className="rp-chips">
            {porPagina.map((p) => (
              <button key={p} type="button" className="rp-chip" onClick={() => irA(p)}>Pág. {p} · {otras.filter((n) => n.pagina === p).length}</button>
            ))}
          </div>
        </div>
      )}

      {modo === "cliente" && enRevision && (
        <div className="ent-aprobar">
          {confirmar ? (
            <>
              <p className="rp-muted">¿Apruebas «{entregable.version}» tal como está? Después ya no se le pueden dejar notas.</p>
              <div className="rp-form-acciones">
                <button type="button" className="rp-btn rp-btn-oro" onClick={async () => { setError(await ent.aprobar(entregable.id)); setConfirmar(false); }}>Sí, la apruebo</button>
                <button type="button" className="rp-btn" onClick={() => setConfirmar(false)}>Todavía no</button>
              </div>
            </>
          ) : (
            <button type="button" className="rp-btn" onClick={() => setConfirmar(true)}>Apruebo esta versión</button>
          )}
        </div>
      )}
    </aside>
  );
}
