import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  MARCAS, PLANTILLAS, apunteComoTexto, armarPersonas, borrarRespaldo, leerRespaldo, lineasEscritas, mismoNombre, nuevaLinea, personaDe, respaldar,
  type Apunte, type Contenido, type DatosSesiones, type DuenoApunte, type Linea, type Persona, type PlantillaId, type SeccionId,
} from "@/lib/apuntes";
import { fechaCorta, newId } from "@/lib/proceso";

type Guardado = "guardado" | "guardando" | "error";

/**
 * Cuaderno de sesión: hoja a pantalla completa para tener al lado de Zoom.
 * A la izquierda la guía del cliente (arriba y plegable si la ventana es
 * angosta) y en el centro la plantilla. Son apuntes privados de Holman.
 * Con `elegible` se escoge de quién es la sesión, antes, durante o al final.
 */
export function CuadernoSesion({ inicial, datos, elegible = false, guardar, cerrar }: {
  inicial: Apunte; datos: DatosSesiones; elegible?: boolean;
  guardar: (a: Apunte) => Promise<string | null>; cerrar: () => void;
}) {
  // Si la vez pasada quedó algo sin subir (se fue el internet), se retoma de ahí.
  const [apunte, setApunte] = useState<Apunte>(() => {
    const copia = leerRespaldo(inicial.id);
    return copia ? { ...inicial, ...copia } : inicial;
  });
  const [estado, setEstado] = useState<Guardado>("guardado");
  const [error, setError] = useState<string | null>(null);
  const [final, setFinal] = useState(false);
  const [copiado, setCopiado] = useState<"si" | "no" | null>(null);
  const [propia, setPropia] = useState("");
  const [enfocar, setEnfocar] = useState<string | null>(null);

  const c = apunte.contenido;
  const plantilla = PLANTILLAS[c.plantilla];
  const p = datos.programas.find((x) => x.id === apunte.programa_id) ?? null;
  const nombre = p?.nombre ?? apunte.persona;
  const pendientes = datos.compromisos.filter((x) => p && x.programa_id === p.id && !x.hecho);
  const personas = useMemo(() => armarPersonas(datos), [datos]);
  const texto = apunteComoTexto(apunte, p, pendientes);

  // --- Guardado: solo, un segundo después de escribir, y siempre a la vista ---
  const ultimo = useRef(apunte);
  const subido = useRef(inicial);
  const enCurso = useRef<Promise<boolean> | null>(null);

  const subir = useCallback((): Promise<boolean> => {
    if (enCurso.current) return enCurso.current;
    const correr = async () => {
      while (subido.current !== ultimo.current) {
        setEstado("guardando");
        const v = ultimo.current;
        const err = await guardar(v);
        if (err) { setError(err); setEstado("error"); return false; }
        subido.current = v;
      }
      borrarRespaldo(ultimo.current.id);
      setError(null); setEstado("guardado");
      return true;
    };
    enCurso.current = correr().finally(() => { enCurso.current = null; });
    return enCurso.current;
  }, [guardar]);

  useEffect(() => {
    ultimo.current = apunte;
    if (apunte === subido.current) return;
    respaldar(apunte);
    setEstado((e) => (e === "error" ? e : "guardando"));
    const t = setTimeout(() => void subir(), 1000);
    return () => clearTimeout(t);
  }, [apunte, subir]);

  // Sin internet: reintenta solo hasta que quede arriba.
  useEffect(() => {
    if (estado !== "error") return;
    const t = setInterval(() => void subir(), 10000);
    return () => clearInterval(t);
  }, [estado, subir]);

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, []);

  async function salir() {
    if (await subir()) { cerrar(); return; }
    if (confirm("Todavía no se pudo guardar en la nube. Tus apuntes quedan en este computador y se suben cuando vuelvas a abrir el cuaderno. ¿Salir?")) cerrar();
  }

  async function terminar() {
    const listo: Apunte = { ...ultimo.current, estado: "terminado" };
    ultimo.current = listo;
    respaldar(listo);
    setApunte(listo);
    setFinal(true);
    await subir();
  }

  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setCopiado("si"); } catch { setCopiado("no"); }
  }

  // --- Cambios ---
  function asignar(d: DuenoApunte) {
    const quien = personaDe(personas, d, datos.programas);
    const n = (quien?.encuentros.filter((e) => e.apunte?.id !== apunte.id).length ?? 0) + 1;
    // Solo se numera si él no le ha puesto título.
    setApunte((a) => ({ ...a, ...d, titulo: /^Sesión( \d+)?$/.test(a.titulo) ? `Sesión ${n}` : a.titulo }));
  }
  const cambiar = (f: (x: Contenido) => Contenido) => setApunte((a) => ({ ...a, contenido: f(a.contenido) }));
  const cambiarLineas = (s: SeccionId, f: (xs: Linea[]) => Linea[]) =>
    cambiar((x) => ({ ...x, secciones: { ...x.secciones, [s]: f(x.secciones[s] ?? []) } }));
  const alternarVista = (q: string) =>
    cambiar((x) => ({ ...x, vistas: x.vistas.includes(q) ? x.vistas.filter((v) => v !== q) : [...x.vistas, q] }));

  function agregarPropia() {
    const t = propia.trim();
    if (!t) return;
    cambiar((x) => ({ ...x, preguntas: [...x.preguntas, { id: newId("preg"), texto: t, hecha: false }] }));
    setPropia("");
  }

  function quitarMarca(id: string) {
    cambiar((x) => ({
      ...x,
      secciones: Object.fromEntries(Object.entries(x.secciones).map(([k, ls]) => [k, ls.map((l) => (l.id === id ? { ...l, marca: null } : l))])),
    }));
  }

  const volver = lineasEscritas(c).filter((l) => l.marca === "volver");
  const ultima = personaDe(personas, apunte, datos.programas)?.encuentros.find((e) => e.apunte?.id !== apunte.id && e.fecha <= apunte.fecha) ?? null;
  const quedoPendiente = ultima?.volver ?? [];
  const angosta = typeof window !== "undefined" && window.innerWidth < 960;

  return createPortal(
    <div className="cu" role="dialog" aria-modal="true" aria-label={nombre ? `Cuaderno de sesión de ${nombre}` : "Cuaderno de sesión"}>
      <header className="cu-top">
        <div className="cu-top-info">
          {elegible ? <ElegirPersona dueno={apunte} personas={personas} asignar={asignar} /> : <strong>{nombre}</strong>}
          <input aria-label="Título de la sesión" value={apunte.titulo} onChange={(e) => setApunte((a) => ({ ...a, titulo: e.target.value }))} />
          <input type="date" className="cu-fecha" aria-label="Fecha de la sesión" value={apunte.fecha} onChange={(e) => { const fecha = e.target.value; if (fecha) setApunte((a) => ({ ...a, fecha })); }} />
        </div>
        <span className={`cu-estado is-${estado}`} role="status">
          {estado === "guardado" ? "✓ Guardado" : estado === "guardando" ? "Guardando…" : "Sin conexión: guardado en este computador"}
        </span>
        <div className="cu-acciones">
          <button type="button" className="cu-btn" onClick={() => void salir()}>Salir</button>
          <button type="button" className="cu-btn cu-btn-oro" onClick={() => void terminar()}>Terminar sesión</button>
        </div>
      </header>
      {error && <p className="cu-error">{error}</p>}

      <div className="cu-cuerpo">
        <details className="cu-guia" open={!angosta}>
          <summary>{nombre ? `Guía de ${nombre.split(" ")[0]}` : "Mi guía"}</summary>
          {!nombre && <p className="cu-suave cu-sin">Cuando elijas la persona, aquí aparece lo que hablaron la última vez.</p>}
          {p && <section>
            <h3>Su meta a 90 días</h3>
            <p>{p.meta || "Todavía no tiene meta escrita."}</p>
            {p.sentido && <p className="cu-suave">Su para qué: {p.sentido}</p>}
          </section>}
          {p && <section>
            <h3>Compromisos pendientes</h3>
            {pendientes.length ? (
              <ul>{pendientes.map((x) => <li key={x.id}>{x.texto}{x.fecha_limite && <small> para el {fechaCorta(x.fecha_limite)}</small>}</li>)}</ul>
            ) : <p className="cu-suave">Ninguno.</p>}
          </section>}
          {ultima && (
            <section>
              <h3>La última vez</h3>
              <p>{ultima.titulo}, {fechaCorta(ultima.fecha)}</p>
              {ultima.resumen && <p className="cu-suave cu-resumen">{ultima.resumen}</p>}
              {ultima.claves.length > 0 && <ul>{ultima.claves.map((t, i) => <li key={i}>{t}</li>)}</ul>}
              {!p && ultima.compromisos.length > 0 && <><h3 className="cu-sub">Se comprometió a</h3><ul>{ultima.compromisos.map((x, i) => <li key={i}>{x.texto}</li>)}</ul></>}
            </section>
          )}
          {quedoPendiente.length > 0 && (
            <section>
              <h3>Quedó por retomar</h3>
              <ul>{quedoPendiente.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          )}
          <section>
            <h3>Mis preguntas para hoy</h3>
            {c.preguntas.map((q) => (
              <div key={q.id} className="cu-propia">
                <label className={`cu-preg${q.hecha ? " is-hecha" : ""}`}>
                  <input type="checkbox" checked={q.hecha} onChange={() => cambiar((x) => ({ ...x, preguntas: x.preguntas.map((y) => (y.id === q.id ? { ...y, hecha: !y.hecha } : y)) }))} />
                  <span>{q.texto}</span>
                </label>
                <button type="button" className="cu-quitar" aria-label={`Quitar «${q.texto}»`} onClick={() => cambiar((x) => ({ ...x, preguntas: x.preguntas.filter((y) => y.id !== q.id) }))}>×</button>
              </div>
            ))}
            <form className="cu-nueva" onSubmit={(e) => { e.preventDefault(); agregarPropia(); }}>
              <input aria-label="Nueva pregunta" value={propia} onChange={(e) => setPropia(e.target.value)} placeholder="Escribe una pregunta" />
              <button type="submit" className="cu-btn">Agregar</button>
            </form>
          </section>
          {volver.length > 0 && (
            <section className="cu-volver">
              <h3>Volver a esto</h3>
              {volver.map((l) => (
                <label key={l.id} className="cu-preg">
                  <input type="checkbox" checked={false} onChange={() => quitarMarca(l.id)} />
                  <span>{l.texto}</span>
                </label>
              ))}
              <p className="cu-suave">Márcalo cuando ya lo hayan hablado.</p>
            </section>
          )}
        </details>

        <main className="cu-hoja">
          <div className="cu-plantillas" role="group" aria-label="Plantilla">
            {(Object.keys(PLANTILLAS) as PlantillaId[]).map((id) => (
              <button key={id} type="button" aria-pressed={c.plantilla === id} className={`cu-chip${c.plantilla === id ? " is-on" : ""}`} onClick={() => cambiar((x) => ({ ...x, plantilla: id }))}>{PLANTILLAS[id].label}</button>
            ))}
          </div>
          {plantilla.secciones.map((s, i) => (
            <section key={s.id} className="cu-seccion">
              <h2><span>{i + 1}</span>{s.titulo}</h2>
              <div className="cu-pregs">
                {s.preguntas.map((q) => (
                  <label key={q} className={`cu-preg${c.vistas.includes(q) ? " is-hecha" : ""}`}>
                    <input type="checkbox" checked={c.vistas.includes(q)} onChange={() => alternarVista(q)} />
                    <span>{q}</span>
                  </label>
                ))}
              </div>
              <Lineas titulo={s.titulo} lineas={c.secciones[s.id] ?? []} cambiar={(f) => cambiarLineas(s.id, f)} enfocar={enfocar} setEnfocar={setEnfocar} />
            </section>
          ))}
        </main>
      </div>

      {final && (
        <div className="cu-final">
          <div className="cu-final-caja" role="dialog" aria-modal="true" aria-label="Sesión terminada">
            <h2>Sesión terminada</h2>
            {elegible && !nombre && <div className="cu-final-quien"><p>¿Con quién fue esta sesión?</p><ElegirPersona dueno={apunte} personas={personas} asignar={asignar} /></div>}
            <p>{estado === "guardado" ? "✓ Tus apuntes quedaron guardados." : estado === "guardando" ? "Guardando tus apuntes…" : "Tus apuntes están en este computador; se suben apenas vuelva la conexión."} Cópialos y pégaselos a Jarvis con la transcripción de Zoom para hacer el acta.</p>
            <textarea readOnly value={texto} aria-label="Tus apuntes en texto" onFocus={(e) => e.target.select()} />
            {copiado && <p className="cu-copiado">{copiado === "si" ? "✓ Copiado. Ya lo puedes pegar." : "El navegador no dejó copiar: selecciona el texto de arriba y cópialo con ⌘C."}</p>}
            <div className="cu-acciones">
              <button type="button" className="cu-btn" onClick={() => setFinal(false)}>Seguir escribiendo</button>
              <button type="button" className="cu-btn" onClick={() => void salir()}>Cerrar</button>
              <button type="button" className="cu-btn cu-btn-oro" onClick={() => void copiar()}>Copiar mis apuntes</button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** De quién es la sesión: alguien con ficha, alguien ya anotado o un nombre nuevo. */
export function ElegirPersona({ dueno, personas, asignar }: { dueno: DuenoApunte; personas: Persona[]; asignar: (d: DuenoApunte) => void }) {
  const [escribiendo, setEscribiendo] = useState(false);
  const [nombre, setNombre] = useState("");
  const porNombre = [...personas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const conFicha = porNombre.filter((x) => x.programa);
  const sinFicha = porNombre.filter((x) => !x.programa).map((x) => x.nombre);
  if (dueno.persona && !sinFicha.includes(dueno.persona)) sinFicha.push(dueno.persona);
  // El programa del apunte puede no ser el vigente: su persona es la misma.
  const actual = dueno.programa_id
    ? conFicha.find((x) => x.programa!.id === dueno.programa_id || x.encuentros.some((e) => (e.apunte ?? e.sesion)?.programa_id === dueno.programa_id))?.clave ?? ""
    : dueno.persona ? `s:${dueno.persona}` : "";

  function elegir(v: string) {
    if (v === "otra") { setEscribiendo(true); return; }
    if (v.startsWith("s:")) asignar({ programa_id: null, persona: v.slice(2) });
    else asignar({ programa_id: conFicha.find((x) => x.clave === v)?.programa!.id ?? null, persona: null });
  }

  if (escribiendo) {
    return (
      <form className="cu-quien" onSubmit={(e) => {
        e.preventDefault();
        const n = nombre.trim().replace(/\s+/g, " ");
        if (!n) return;
        // Si ya estaba, se usa la misma persona en vez de crear otra.
        const ya = personas.find((x) => mismoNombre(x.nombre, n));
        asignar(ya?.programa ? { programa_id: ya.programa.id, persona: null } : { programa_id: null, persona: ya?.nombre ?? n });
        setEscribiendo(false); setNombre("");
      }}>
        <input autoFocus aria-label="Nombre de la persona" placeholder="Nombre y apellido" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button type="submit" className="cu-btn">Listo</button>
        <button type="button" className="cu-btn" onClick={() => setEscribiendo(false)}>Cancelar</button>
      </form>
    );
  }
  return (
    <select className={`cu-select${actual ? "" : " is-vacio"}`} aria-label="¿Con quién es la sesión?" value={actual} onChange={(e) => elegir(e.target.value)}>
      <option value="">¿Con quién es?</option>
      <option value="otra">+ Alguien nuevo</option>
      {conFicha.length > 0 && <optgroup label="Mis clientes">{conFicha.map((x) => <option key={x.clave} value={x.clave}>{x.nombre}</option>)}</optgroup>}
      {sinFicha.length > 0 && <optgroup label="Sin ficha todavía">{sinFicha.map((n) => <option key={n} value={`s:${n}`}>{n}</option>)}</optgroup>}
    </select>
  );
}

/** Enter abre otra línea; borrar en una línea vacía la quita. */
function Lineas({ titulo, lineas, cambiar, enfocar, setEnfocar }: {
  titulo: string; lineas: Linea[]; cambiar: (f: (xs: Linea[]) => Linea[]) => void;
  enfocar: string | null; setEnfocar: (id: string | null) => void;
}) {
  // Siempre hay una línea lista para escribir, aunque no se haya guardado nada.
  const [vacia] = useState(nuevaLinea);
  const visibles = lineas.length ? lineas : [vacia];
  const editar = (id: string, cambio: Partial<Linea>) =>
    cambiar((xs) => (xs.length ? xs : [vacia]).map((l) => (l.id === id ? { ...l, ...cambio } : l)));

  function tecla(e: KeyboardEvent<HTMLTextAreaElement>, l: Linea, i: number) {
    if (e.nativeEvent.isComposing) return; // tilde o acento a medio escribir
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!l.texto.trim()) return;
      const n = nuevaLinea();
      const { selectionStart: a, selectionEnd: b } = e.currentTarget;
      cambiar((xs) => xs.flatMap((x) => (x.id === l.id ? [{ ...x, texto: x.texto.slice(0, a) }, { ...n, texto: x.texto.slice(b) }] : [x])));
      setEnfocar(n.id);
    } else if (e.key === "Backspace" && !l.texto && visibles.length > 1) {
      e.preventDefault();
      setEnfocar((visibles[i - 1] ?? visibles[i + 1]).id);
      cambiar((xs) => xs.filter((x) => x.id !== l.id));
    }
  }

  return (
    <ul className="cu-lineas">
      {visibles.map((l, i) => (
        <li key={l.id} className={l.marca ? `es-${l.marca}` : ""}>
          <Hoja etiqueta={`${titulo}, línea ${i + 1}`} valor={l.texto} vacia={i === 0 && visibles.length === 1} foco={enfocar === l.id} alEnfocar={() => setEnfocar(null)} alEscribir={(texto) => editar(l.id, { texto })} alTeclear={(e) => tecla(e, l, i)} />
          {l.texto.trim() && (
            <div className="cu-marcas">
              {MARCAS.map((m) => (
                <button key={m.id} type="button" aria-pressed={l.marca === m.id} className={l.marca === m.id ? "is-on" : ""} onClick={() => editar(l.id, { marca: l.marca === m.id ? null : m.id })}>{m.label}</button>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Hoja({ etiqueta, valor, vacia, foco, alEnfocar, alEscribir, alTeclear }: {
  etiqueta: string; valor: string; vacia: boolean; foco: boolean; alEnfocar: () => void;
  alEscribir: (t: string) => void; alTeclear: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ajustar = useCallback(() => {
    const t = ref.current;
    if (t) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; }
  }, []);
  useLayoutEffect(ajustar, [valor, ajustar]);
  useEffect(() => { window.addEventListener("resize", ajustar); return () => window.removeEventListener("resize", ajustar); }, [ajustar]);
  useEffect(() => {
    if (!foco || !ref.current) return;
    ref.current.focus();
    alEnfocar();
  }, [foco, alEnfocar]);
  return <textarea ref={ref} rows={1} aria-label={etiqueta} value={valor} placeholder={vacia ? "Escribe aquí" : ""} onChange={(e) => alEscribir(e.target.value)} onKeyDown={alTeclear} />;
}

/** La lista de cuadernos en la ficha del cliente. */
export function ListaCuadernos({ apuntes, loading, error, empezar, abrir, borrar }: {
  apuntes: Apunte[]; loading: boolean; error: string | null;
  empezar: () => void; abrir: (a: Apunte) => void; borrar: (id: string) => void;
}) {
  const abierto = apuntes.some((a) => a.estado === "abierto");
  return (
    <div className="adm-card adm-card-pad">
      <div className="adm-card-head">
        <div className="adm-card-titlerow"><h2 className="adm-card-title">Mis apuntes</h2></div>
        <span className="adm-card-sub">privados: solo se ven en la Torre</span>
      </div>
      {error && <p className="adm-ecos-error">{error}</p>}
      {loading ? <p className="adm-tx-empty">Cargando…</p> : apuntes.length === 0 ? (
        <p className="adm-ecos-sub">Abre el cuaderno antes de la llamada para preparar tus preguntas y escribe ahí durante la sesión.</p>
      ) : (
        <ul className="cu-lista">
          {apuntes.map((a) => (
            <li key={a.id}>
              <button type="button" className="cu-lista-abrir" onClick={() => abrir(a)}>
                <strong>{a.titulo}</strong>
                <small>{fechaCorta(a.fecha)} · {a.estado === "abierto" ? "sin terminar" : "terminada"}</small>
              </button>
              <button type="button" className="adm-ecos-del" onClick={() => { if (confirm(`¿Borrar los apuntes de «${a.titulo}»? No se pueden recuperar.`)) borrar(a.id); }}>Borrar</button>
            </li>
          ))}
        </ul>
      )}
      {!loading && !abierto && <button type="button" className="adm-add-btn" onClick={empezar}>Empezar sesión</button>}
    </div>
  );
}
