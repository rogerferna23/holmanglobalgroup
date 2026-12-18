import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import {
  ESTADOS_TAREA,
  PRIORIDADES,
  diasPara,
  fechaTarea,
  labelEstadoTarea,
  ordenTareas,
  useTareas,
  type EstadoTarea,
  type NuevaTarea,
  type Prioridad,
  type Tarea,
} from "@/lib/tareas";

/**
 * Pendientes del equipo: el tablero de lo que falta entregarle a cada
 * cliente. Lo usan Holman (Torre) y Sol (su panel del club); `admin` suma
 * el bloque de quién ve el tablero.
 */

const SIN_CLIENTE = "Interno";
const SIGUIENTE: Partial<Record<EstadoTarea, { a: EstadoTarea; label: string }>> = {
  pendiente: { a: "en_curso", label: "Empezar" },
  en_curso: { a: "revision", label: "A revisión" },
  revision: { a: "hecho", label: "Marcar hecha" },
};
/** Lo hecho se queda a la vista dos semanas; lo demás, con «Ver todo lo hecho». */
const DIAS_HECHO_VISIBLE = 14;

type Vista = "tablero" | "clientes";

export function TareasTablero({ email, nombre, admin = false }: { email?: string | null; nombre: string; admin?: boolean }) {
  const { tareas, notas, equipo, loading, error, escribir, preview } = useTareas();
  // El nombre con que aparece en el tablero: el que le puso Holman al
  // agregarlo («Sol»), no el de su cuenta («Marisol Alarcón»).
  const yo = equipo.find((m) => email && m.email.toLowerCase() === email.toLowerCase())?.nombre ?? nombre;
  const [vista, setVista] = useState<Vista>("tablero");
  const [quien, setQuien] = useState<string>("todos");
  const [cliente, setCliente] = useState<string>("todos");
  const [buscar, setBuscar] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const [nueva, setNueva] = useState<EstadoTarea | null>(null);
  const [verHechas, setVerHechas] = useState(false);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<EstadoTarea | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const personas = useMemo(() => {
    const n = ["Holman", ...equipo.map((e) => e.nombre), ...tareas.map((t) => t.responsable ?? "")];
    return [...new Set(n.filter(Boolean))];
  }, [equipo, tareas]);
  const clientes = useMemo(
    () => [...new Set(tareas.map((t) => t.cliente?.trim() || SIN_CLIENTE))].sort((a, b) => a.localeCompare(b, "es")),
    [tareas],
  );

  const filtradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return tareas
      .filter((t) => quien === "todos" || (quien === "nadie" ? !t.responsable : t.responsable === quien))
      .filter((t) => cliente === "todos" || (t.cliente?.trim() || SIN_CLIENTE) === cliente)
      .filter((t) => !q || `${t.titulo} ${t.detalle ?? ""} ${t.cliente ?? ""}`.toLowerCase().includes(q))
      .sort(ordenTareas);
  }, [tareas, quien, cliente, buscar]);

  const abiertas = tareas.filter((t) => t.estado !== "hecho");
  const resumen = {
    abiertas: abiertas.length,
    vencidas: abiertas.filter((t) => (diasPara(t.fecha_limite) ?? 1) < 0).length,
    semana: abiertas.filter((t) => { const d = diasPara(t.fecha_limite); return d != null && d >= 0 && d <= 7; }).length,
    mias: abiertas.filter((t) => t.responsable === yo).length,
    revision: abiertas.filter((t) => t.estado === "revision").length,
  };

  const notasDe = (id: string) => notas.filter((n) => n.tarea_id === id);
  const tareaAbierta = tareas.find((t) => t.id === abierta) ?? null;

  async function mover(t: Tarea, estado: EstadoTarea) {
    if (t.estado === estado) return;
    const e = await escribir("tareas", { actualizar: { id: t.id, cambios: { estado } } });
    setAviso(e ? `No se pudo mover: ${e}` : null);
  }

  function soltar(ev: DragEvent, estado: EstadoTarea) {
    ev.preventDefault();
    const id = ev.dataTransfer.getData("text/plain") || arrastrando;
    const t = tareas.find((x) => x.id === id);
    setArrastrando(null);
    setSobre(null);
    if (t) void mover(t, estado);
  }

  const visiblesHechas = (lista: Tarea[]) => {
    if (verHechas) return lista;
    const limite = Date.now() - DIAS_HECHO_VISIBLE * 86400000;
    return lista.filter((t) => !t.hecho_at || new Date(t.hecho_at).getTime() >= limite);
  };

  return (
    <div className="tr">
      <div className="tr-resumen">
        <Dato n={resumen.abiertas} label="Pendientes" />
        <Dato n={resumen.vencidas} label="Vencidas" tono={resumen.vencidas ? "rojo" : undefined} onClick={() => { setQuien("todos"); setCliente("todos"); }} />
        <Dato n={resumen.semana} label="Para esta semana" />
        <Dato n={resumen.revision} label="En revisión" tono={resumen.revision ? "oro" : undefined} />
        <Dato n={resumen.mias} label="A mi nombre" onClick={() => setQuien(quien === yo ? "todos" : yo)} activo={quien === yo} />
      </div>

      <div className="tr-barra">
        <div className="tr-chips" role="group" aria-label="Quién la lleva">
          <Chip on={quien === "todos"} onClick={() => setQuien("todos")}>Todas</Chip>
          {personas.map((p) => <Chip key={p} on={quien === p} onClick={() => setQuien(p)}>{p === yo ? `${p} (yo)` : p}</Chip>)}
          <Chip on={quien === "nadie"} onClick={() => setQuien("nadie")}>Sin asignar</Chip>
        </div>
        <div className="tr-barra-der">
          <select className="tr-input" value={cliente} onChange={(e) => setCliente(e.target.value)} aria-label="Cliente">
            <option value="todos">Todos los clientes</option>
            {clientes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className="tr-input" type="search" placeholder="Buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          <div className="tr-vista" role="group" aria-label="Vista">
            <button type="button" className={vista === "tablero" ? "is-on" : ""} onClick={() => setVista("tablero")}>Tablero</button>
            <button type="button" className={vista === "clientes" ? "is-on" : ""} onClick={() => setVista("clientes")}>Por cliente</button>
          </div>
          <button type="button" className="tr-btn tr-btn-oro" onClick={() => setNueva("pendiente")}>+ Nueva tarea</button>
        </div>
      </div>

      {preview && <p className="tr-muted">Vista previa: los cambios no se guardan.</p>}
      {error && <p className="tr-error">No se pudo leer el tablero ({error}). ¿Ya se corrió la migración 20261218_hgg_tareas.sql?</p>}
      {aviso && <p className="tr-error">{aviso}</p>}
      {loading && <p className="tr-muted">Cargando…</p>}

      {!loading && vista === "tablero" && (
        <div className="tr-cols">
          {ESTADOS_TAREA.map((col) => {
            let lista = filtradas.filter((t) => t.estado === col.id);
            const total = lista.length;
            if (col.id === "hecho") lista = visiblesHechas(lista).sort((a, b) => (b.hecho_at ?? "").localeCompare(a.hecho_at ?? ""));
            return (
              <section
                key={col.id}
                className={`tr-col is-${col.id}${sobre === col.id ? " is-sobre" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setSobre(col.id); }}
                onDragLeave={() => setSobre((s) => (s === col.id ? null : s))}
                onDrop={(e) => soltar(e, col.id)}
                aria-label={col.label}
              >
                <header className="tr-col-head">
                  <h3>{col.label} <span>{total}</span></h3>
                  <button type="button" className="tr-mas" onClick={() => setNueva(col.id)} aria-label={`Nueva tarea en ${col.label}`} title="Nueva tarea aquí">+</button>
                </header>
                <div className="tr-col-lista">
                  {lista.map((t) => (
                    <Tarjeta
                      key={t.id}
                      t={t}
                      notas={notasDe(t.id).length}
                      yo={yo}
                      onAbrir={() => setAbierta(t.id)}
                      onSiguiente={SIGUIENTE[t.estado] ? () => mover(t, SIGUIENTE[t.estado]!.a) : undefined}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", t.id); e.dataTransfer.effectAllowed = "move"; setArrastrando(t.id); }}
                      onDragEnd={() => { setArrastrando(null); setSobre(null); }}
                      arrastrando={arrastrando === t.id}
                    />
                  ))}
                  {lista.length === 0 && <p className="tr-vacio">{col.id === "pendiente" ? "Nada por hacer aquí." : "—"}</p>}
                  {col.id === "hecho" && total > lista.length && (
                    <button type="button" className="tr-link" onClick={() => setVerHechas(true)}>Ver todo lo hecho ({total})</button>
                  )}
                  {col.id === "hecho" && verHechas && (
                    <button type="button" className="tr-link" onClick={() => setVerHechas(false)}>Solo las dos últimas semanas</button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {!loading && vista === "clientes" && (
        <PorCliente tareas={filtradas} notasDe={(id) => notasDe(id).length} yo={yo} onAbrir={setAbierta} onNueva={(c) => { setCliente(c); setNueva("pendiente"); }} />
      )}

      {admin && <EquipoTablero equipo={equipo} escribir={escribir} />}

      {nueva && (
        <Modal onCerrar={() => setNueva(null)} titulo="Nueva tarea">
          <FormTarea
            inicial={{ titulo: "", detalle: null, cliente: cliente !== "todos" && cliente !== SIN_CLIENTE ? cliente : null, estado: nueva, prioridad: "normal", responsable: quien !== "todos" && quien !== "nadie" ? quien : yo, fecha_limite: null }}
            personas={personas}
            clientes={clientes.filter((c) => c !== SIN_CLIENTE)}
            boton="Crear tarea"
            onGuardar={async (v) => {
              const e = await escribir("tareas", { insertar: { ...v, creado_por: yo } });
              if (!e) setNueva(null);
              return e;
            }}
            onCancelar={() => setNueva(null)}
          />
        </Modal>
      )}

      {tareaAbierta && (
        <Modal onCerrar={() => setAbierta(null)} titulo={tareaAbierta.cliente?.trim() || SIN_CLIENTE}>
          <DetalleTarea
            key={tareaAbierta.id}
            t={tareaAbierta}
            notas={notasDe(tareaAbierta.id)}
            personas={personas}
            clientes={clientes.filter((c) => c !== SIN_CLIENTE)}
            yo={yo}
            escribir={escribir}
            onCerrar={() => setAbierta(null)}
          />
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Dato({ n, label, tono, onClick, activo }: { n: number; label: string; tono?: "rojo" | "oro"; onClick?: () => void; activo?: boolean }) {
  const cls = `tr-dato${tono ? ` is-${tono}` : ""}${activo ? " is-activo" : ""}`;
  const cuerpo = <><strong>{n}</strong><span>{label}</span></>;
  return onClick ? <button type="button" className={cls} onClick={onClick}>{cuerpo}</button> : <div className={cls}>{cuerpo}</div>;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className={`tr-chip${on ? " is-on" : ""}`} onClick={onClick}>{children}</button>;
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Fecha({ t }: { t: Tarea }) {
  if (!t.fecha_limite) return null;
  const d = diasPara(t.fecha_limite)!;
  const tono = t.estado === "hecho" ? "" : d < 0 ? " is-vencida" : d <= 1 ? " is-pronto" : "";
  return <span className={`tr-fecha${tono}`}>{fechaTarea(t.fecha_limite)}</span>;
}

function Tarjeta({
  t, notas, yo, onAbrir, onSiguiente, onDragStart, onDragEnd, arrastrando,
}: {
  t: Tarea; notas: number; yo: string; onAbrir: () => void; onSiguiente?: () => void;
  onDragStart: (e: DragEvent) => void; onDragEnd: () => void; arrastrando: boolean;
}) {
  return (
    <article
      className={`tr-card is-${t.prioridad}${arrastrando ? " is-arrastrando" : ""}${t.estado === "hecho" ? " is-hecha" : ""}`}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="tr-card-cuerpo" onClick={onAbrir}>
        <span className="tr-card-cliente">{t.cliente?.trim() || SIN_CLIENTE}</span>
        <strong>{t.titulo}</strong>
        <span className="tr-card-pie">
          {t.prioridad === "alta" && <span className="tr-urgente">Urgente</span>}
          <Fecha t={t} />
          {notas > 0 && <span className="tr-notas-n" title="Notas">{notas} {notas === 1 ? "nota" : "notas"}</span>}
          {t.responsable && (
            <span className={`tr-avatar${t.responsable === yo ? " is-yo" : ""}`} title={t.responsable}>{iniciales(t.responsable)}</span>
          )}
        </span>
      </button>
      {onSiguiente && (
        <button type="button" className="tr-siguiente" onClick={onSiguiente}>{SIGUIENTE[t.estado]!.label}</button>
      )}
    </article>
  );
}

function PorCliente({
  tareas, notasDe, yo, onAbrir, onNueva,
}: { tareas: Tarea[]; notasDe: (id: string) => number; yo: string; onAbrir: (id: string) => void; onNueva: (cliente: string) => void }) {
  const grupos = new Map<string, Tarea[]>();
  for (const t of tareas) {
    const c = t.cliente?.trim() || SIN_CLIENTE;
    grupos.set(c, [...(grupos.get(c) ?? []), t]);
  }
  // Primero los clientes con más cosas abiertas.
  const orden = [...grupos.entries()].sort((a, b) => {
    const abiertas = (l: Tarea[]) => l.filter((t) => t.estado !== "hecho").length;
    return abiertas(b[1]) - abiertas(a[1]) || a[0].localeCompare(b[0], "es");
  });
  if (!orden.length) return <p className="tr-muted">No hay tareas con ese filtro.</p>;
  return (
    <div className="tr-clientes">
      {orden.map(([c, lista]) => {
        const hechas = lista.filter((t) => t.estado === "hecho").length;
        const abiertas = lista.filter((t) => t.estado !== "hecho");
        const pct = Math.round((hechas / lista.length) * 100);
        return (
          <section key={c} className="tr-cliente">
            <header className="tr-cliente-head">
              <div>
                <h3>{c}</h3>
                <p className="tr-muted">{abiertas.length ? `Faltan ${abiertas.length}` : "Todo entregado"} · {hechas} de {lista.length} hechas</p>
              </div>
              <button type="button" className="tr-btn" onClick={() => onNueva(c)}>+ Tarea</button>
            </header>
            <div className="tr-barra-avance" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
            <ul className="tr-filas">
              {abiertas.map((t) => (
                <li key={t.id}>
                  <button type="button" className="tr-fila" onClick={() => onAbrir(t.id)}>
                    <span className={`tr-estado is-${t.estado}`}>{labelEstadoTarea(t.estado)}</span>
                    <strong>{t.titulo}</strong>
                    <span className="tr-fila-der">
                      {t.prioridad === "alta" && <span className="tr-urgente">Urgente</span>}
                      <Fecha t={t} />
                      {notasDe(t.id) > 0 && <span className="tr-notas-n">{notasDe(t.id)}</span>}
                      {t.responsable && <span className={`tr-avatar${t.responsable === yo ? " is-yo" : ""}`} title={t.responsable}>{iniciales(t.responsable)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {hechas > 0 && (
              <details className="tr-hechas">
                <summary>Lo entregado ({hechas})</summary>
                <ul className="tr-filas">
                  {lista.filter((t) => t.estado === "hecho").map((t) => (
                    <li key={t.id}><button type="button" className="tr-fila is-hecha" onClick={() => onAbrir(t.id)}><span className="tr-estado is-hecho">Hecho</span><strong>{t.titulo}</strong></button></li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Modal({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);
  return (
    <div className="tr-modal-fondo" onClick={onCerrar} role="presentation">
      <div className="tr-modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <header className="tr-modal-head">
          <p className="tr-eyebrow">{titulo}</p>
          <button type="button" className="tr-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
        </header>
        {children}
      </div>
    </div>
  );
}

function FormTarea({
  inicial, personas, clientes, boton, onGuardar, onCancelar, extra,
}: {
  inicial: NuevaTarea; personas: string[]; clientes: string[]; boton: string;
  onGuardar: (v: NuevaTarea) => Promise<string | null>; onCancelar?: () => void; extra?: React.ReactNode;
}) {
  const [v, setV] = useState<NuevaTarea>(inicial);
  const [guardando, setGuardando] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cambio = JSON.stringify(v) !== JSON.stringify(inicial);
  const set = <K extends keyof NuevaTarea>(k: K, val: NuevaTarea[K]) => setV((x) => ({ ...x, [k]: val }));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!v.titulo.trim()) { setErr("Escribe qué hay que hacer."); return; }
    setGuardando(true);
    const r = await onGuardar({
      ...v,
      titulo: v.titulo.trim(),
      cliente: v.cliente?.trim() || null,
      detalle: v.detalle?.trim() || null,
      responsable: v.responsable || null,
      fecha_limite: v.fecha_limite || null,
    });
    setGuardando(false);
    setErr(r);
  }

  return (
    <form className="tr-form" onSubmit={enviar}>
      <label className="tr-span2">
        Qué hay que hacer
        <input value={v.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ej.: Pasar la página de inicio a código" autoFocus={!inicial.titulo} />
      </label>
      <label>
        Cliente
        <input value={v.cliente ?? ""} onChange={(e) => set("cliente", e.target.value)} list="tr-clientes" placeholder="Ej.: Arelis Visión (vacío = interno)" />
        <datalist id="tr-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label>
        Quién la lleva
        <select value={v.responsable ?? ""} onChange={(e) => set("responsable", e.target.value)}>
          <option value="">Sin asignar</option>
          {personas.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label>
        Para cuándo
        <input type="date" value={v.fecha_limite ?? ""} onChange={(e) => set("fecha_limite", e.target.value)} />
      </label>
      <label>
        Prioridad
        <select value={v.prioridad} onChange={(e) => set("prioridad", e.target.value as Prioridad)}>
          {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      <div className="tr-span2 tr-estados" role="group" aria-label="Estado">
        {ESTADOS_TAREA.map((s) => (
          <button key={s.id} type="button" className={`tr-estado-btn is-${s.id}${v.estado === s.id ? " is-on" : ""}`} onClick={() => set("estado", s.id)} title={s.ayuda}>{s.label}</button>
        ))}
      </div>
      <label className="tr-span2">
        Detalle
        <textarea rows={4} value={v.detalle ?? ""} onChange={(e) => set("detalle", e.target.value)} placeholder="Lo que hace falta saber: enlaces, lo que pidió el cliente, qué falta de su parte…" />
      </label>
      {err && <p className="tr-error tr-span2">{err}</p>}
      <div className="tr-span2 tr-form-acciones">
        <button type="submit" className="tr-btn tr-btn-oro" disabled={guardando || (!cambio && !!inicial.titulo)}>{guardando ? "Guardando…" : boton}</button>
        {onCancelar && <button type="button" className="tr-btn" onClick={onCancelar}>Cancelar</button>}
        {extra}
      </div>
    </form>
  );
}

function DetalleTarea({
  t, notas, personas, clientes, yo, escribir, onCerrar,
}: {
  t: Tarea; notas: { id: string; texto: string; autor: string | null; created_at: string }[];
  personas: string[]; clientes: string[]; yo: string;
  escribir: ReturnType<typeof useTareas>["escribir"]; onCerrar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function nota(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    const r = await escribir("notas", { insertar: { tarea_id: t.id, texto: texto.trim(), autor: yo } });
    if (r) setErr(r); else { setTexto(""); setErr(null); }
  }

  async function borrar() {
    if (!window.confirm(`¿Borrar la tarea «${t.titulo}» y sus notas? No se puede deshacer.`)) return;
    const r = await escribir("tareas", { borrar: t.id });
    if (r) setErr(r); else onCerrar();
  }

  return (
    <div className="tr-detalle">
      <FormTarea
        inicial={{ titulo: t.titulo, detalle: t.detalle, cliente: t.cliente, estado: t.estado, prioridad: t.prioridad, responsable: t.responsable, fecha_limite: t.fecha_limite }}
        personas={personas}
        clientes={clientes}
        boton="Guardar cambios"
        onGuardar={(v) => escribir("tareas", { actualizar: { id: t.id, cambios: v } })}
        extra={<button type="button" className="tr-link tr-borrar" onClick={borrar}>Borrar tarea</button>}
      />
      <p className="tr-muted tr-meta">
        {t.creado_por ? `La creó ${t.creado_por}` : "Creada"} el {new Date(t.created_at).toLocaleDateString("es-US", { day: "numeric", month: "long" })}
        {t.hecho_at ? ` · hecha el ${new Date(t.hecho_at).toLocaleDateString("es-US", { day: "numeric", month: "long" })}` : ""}
      </p>

      <section className="tr-conversa">
        <h4>Notas del equipo</h4>
        {notas.length === 0 && <p className="tr-muted">Todavía no hay notas. Aquí va cómo va, qué falta del cliente o lo que haya que decirse.</p>}
        <ul>
          {notas.map((n) => (
            <li key={n.id} className={n.autor === yo ? "is-mia" : ""}>
              <span className="tr-nota-autor">{n.autor ?? "Equipo"} · {new Date(n.created_at).toLocaleDateString("es-US", { day: "numeric", month: "short" })}</span>
              <p>{n.texto}</p>
            </li>
          ))}
        </ul>
        <form className="tr-nota-form" onSubmit={nota}>
          <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe una nota…" />
          <button type="submit" className="tr-btn" disabled={!texto.trim()}>Agregar nota</button>
        </form>
        {err && <p className="tr-error">{err}</p>}
      </section>
    </div>
  );
}

function EquipoTablero({ equipo, escribir }: { equipo: { email: string; nombre: string }[]; escribir: ReturnType<typeof useTareas>["escribir"] }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function agregar(e: FormEvent) {
    e.preventDefault();
    const correo = email.trim().toLowerCase();
    if (!nombre.trim() || !/^\S+@\S+\.\S+$/.test(correo)) { setErr("Escribe el nombre y un correo válido."); return; }
    const r = await escribir("equipo", { insertar: { nombre: nombre.trim(), email: correo } });
    if (r) setErr(r); else { setNombre(""); setEmail(""); setErr(null); }
  }

  return (
    <details className="tr-equipo">
      <summary>Quién ve este tablero ({equipo.length + 1})</summary>
      <p className="tr-muted">
        Tú y los demás admins lo ven siempre. A alguien del equipo se le agrega con el correo con el que entra al club:
        lo encuentra en su panel, en Perfil → Pendientes del equipo.
      </p>
      <ul className="tr-equipo-lista">
        {equipo.map((m) => (
          <li key={m.email}>
            <span><strong>{m.nombre}</strong> <span className="tr-muted">{m.email}</span></span>
            <button type="button" className="tr-link tr-borrar" onClick={() => { if (window.confirm(`¿Quitarle el tablero a ${m.nombre}?`)) void escribir("equipo", { borrar: m.email }); }}>Quitar</button>
          </li>
        ))}
      </ul>
      <form className="tr-equipo-form" onSubmit={agregar}>
        <input className="tr-input" placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <input className="tr-input" type="email" placeholder="Correo con el que entra al club" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="tr-btn">Agregar</button>
      </form>
      {err && <p className="tr-error">{err}</p>}
    </details>
  );
}
