import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BLOQUES, alternarEstrella, apunteComoTexto, armarPersonas, borrarRespaldo, leerRespaldo, lineasDe, mismoNombre, personaDe, respaldar,
  type Apunte, type BloqueId, type DatosSesiones, type DuenoApunte, type Persona,
} from "@/lib/apuntes";
import { fechaCorta } from "@/lib/proceso";

type Guardado = "guardado" | "guardando" | "error";

/**
 * Cuaderno de sesión: hoja a pantalla completa para tener al lado de Zoom.
 * Cuatro bloques de texto libre, como un cuaderno; lo que hablaron la última
 * vez se abre a un lado solo cuando lo pide. Son apuntes privados de Holman.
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
  const [guia, setGuia] = useState(false);

  const c = apunte.contenido;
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
  const escribir = (b: BloqueId, t: string) => setApunte((a) => ({ ...a, contenido: { ...a.contenido, [b]: t } }));

  const ultima = personaDe(personas, apunte, datos.programas)?.encuentros.find((e) => e.apunte?.id !== apunte.id && e.fecha <= apunte.fecha) ?? null;
  const primerNombre = nombre?.split(" ")[0];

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
          {nombre && <button type="button" className="cu-btn" aria-expanded={guia} onClick={() => setGuia((g) => !g)}>{guia ? "Ocultar repaso" : "Repaso"}</button>}
          <button type="button" className="cu-btn" onClick={() => void salir()}>Salir</button>
          <button type="button" className="cu-btn cu-btn-oro" onClick={() => void terminar()}>Terminar sesión</button>
        </div>
      </header>
      {error && <p className="cu-error">{error}</p>}

      <div className={`cu-cuerpo${guia && nombre ? " con-guia" : ""}`}>
        {guia && nombre && (
          <aside className="cu-guia" aria-label={`Repaso de ${primerNombre}`}>
            {p?.meta && <section><h3>Su meta a 90 días</h3><p>{p.meta}</p></section>}
            {pendientes.length > 0 && (
              <section>
                <h3>Compromisos pendientes</h3>
                <ul>{pendientes.map((x) => <li key={x.id}>{x.texto}{x.fecha_limite && <small> para el {fechaCorta(x.fecha_limite)}</small>}</li>)}</ul>
              </section>
            )}
            {ultima ? (
              <section>
                <h3>La última vez, {fechaCorta(ultima.fecha)}</h3>
                {ultima.resumen && <p>{ultima.resumen}</p>}
                <Repaso titulo="Puntos importantes" items={ultima.claves} />
                <Repaso titulo="Creencias" items={lineasDe(ultima.hoja.creencias)} />
                <Repaso titulo="Cierre" items={lineasDe(ultima.hoja.cierre)} />
              </section>
            ) : <section><p className="cu-suave">Esta es su primera sesión.</p></section>}
          </aside>
        )}

        <main className="cu-hoja">
          <div className="cu-papel">
            {BLOQUES.map((b) => <Bloque key={b.id} {...b} valor={c[b.id]} escribir={(t) => escribir(b.id, t)} foco={b.id === "objetivo" && !c.objetivo} />)}
          </div>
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

function Repaso({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null;
  return <><h4>{titulo}</h4><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></>;
}

/** Un bloque de la hoja: texto libre que crece con lo que escribe. */
function Bloque({ id, titulo, ayuda, valor, foco, escribir }: {
  id: BloqueId; titulo: string; ayuda: string; valor: string; foco: boolean; escribir: (t: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const cursor = useRef<number | null>(null);
  // Al poner la estrella, el cursor se queda donde iba.
  useLayoutEffect(() => {
    if (cursor.current === null || !ref.current) return;
    ref.current.focus();
    ref.current.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [valor]);

  function estrella() {
    const r = alternarEstrella(valor, ref.current?.selectionStart ?? valor.length);
    cursor.current = r.cursor;
    escribir(r.texto);
  }

  return (
    <section className={`cu-bloque es-${id}`}>
      <header>
        <h2><label htmlFor={`cu-${id}`}>{titulo}</label></h2>
        {id === "contenido" && <button type="button" className="cu-estrella" title="Marca la línea donde está el cursor" onMouseDown={(e) => e.preventDefault()} onClick={estrella}>★ Importante</button>}
      </header>
      {/* La copia invisible le da la altura al texto. */}
      <div className="cu-texto" data-copia={`${valor}\n`}>
        <textarea ref={ref} id={`cu-${id}`} rows={1} autoFocus={foco} value={valor} placeholder={ayuda} onChange={(e) => escribir(e.target.value)} />
      </div>
    </section>
  );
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
        <p className="adm-ecos-sub">Abre el cuaderno antes de la llamada para dejar listo el objetivo y escribe ahí durante la sesión.</p>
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
