import { useMemo, useState } from "react";
import { CuadernoSesion, ElegirPersona } from "@/components/admin/cuaderno-sesion";
import { armarPersonas, lineasDe, useApuntes, type Apunte, type DatosSesiones, type Encuentro, type Persona } from "@/lib/apuntes";
import { enlaceActa, fechaCorta, useProcesosAdmin } from "@/lib/proceso";

const cuantas = (n: number) => (n === 1 ? "1 sesión" : `${n} sesiones`);
const buscable = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Torre → Sesiones. Se empieza a escribir de una vez y la persona se elige
 * cuando se quiera; al abrir a alguien está lo que hablaron en cada sesión.
 */
export function SesionesView() {
  const admin = useProcesosAdmin();
  const cuaderno = useApuntes(null);
  const [personaSel, setPersonaSel] = useState<string | null>(null);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [busca, setBusca] = useState("");

  const datos: DatosSesiones = useMemo(
    () => ({ programas: admin.programas, sesiones: admin.sesiones, compromisos: admin.compromisos, apuntes: cuaderno.apuntes }),
    [admin.programas, admin.sesiones, admin.compromisos, cuaderno.apuntes],
  );
  const personas = useMemo(() => armarPersonas(datos), [datos]);
  const persona = personas.find((p) => p.clave === personaSel) ?? null;
  const abierto = cuaderno.apuntes.find((a) => a.id === abiertoId) ?? null;
  const porAsignar = cuaderno.apuntes.filter((a) => !a.programa_id && !a.persona);
  const visibles = personas.filter((p) => buscable(p.nombre).includes(buscable(busca.trim())));
  const cargando = admin.loading || cuaderno.loading;
  const error = admin.error ?? cuaderno.error;

  async function empezar(p: Persona | null) {
    // Si con esa persona quedó una a medias, se retoma.
    const aMedias = p?.encuentros.find((e) => e.apunte?.estado === "abierto")?.apunte;
    if (aMedias) { setAbiertoId(aMedias.id); return; }
    setCreando(true);
    const n = (p?.encuentros.length ?? 0) + 1;
    const a = await cuaderno.crear(p ? `Sesión ${n}` : "Sesión",
      { programa_id: p?.programa?.id ?? null, persona: p && !p.programa ? p.nombre : null });
    setCreando(false);
    if (a) setAbiertoId(a.id);
  }

  const ver = (clave: string | null) => { setPersonaSel(clave); window.scrollTo({ top: 0 }); };
  const borrar = (a: Apunte) => {
    if (confirm(`¿Borrar los apuntes de «${a.titulo}» del ${fechaCorta(a.fecha)}? No se pueden recuperar.`)) void cuaderno.borrar(a.id);
  };

  return (
    <div className="adm-page">
      {abierto && (
        <CuadernoSesion key={abierto.id} inicial={abierto} datos={datos} elegible guardar={cuaderno.guardar} cerrar={() => setAbiertoId(null)} />
      )}
      {error && <p className="adm-ecos-error">{error}</p>}

      {persona ? (
        <Historial key={persona.clave} persona={persona} personas={personas} creando={creando} volver={() => ver(null)}
          empezar={() => void empezar(persona)} abrir={(a) => setAbiertoId(a.id)} borrar={borrar} guardar={cuaderno.guardar} irA={ver} />
      ) : (
        <>
          <header className="adm-page-head cs-head">
            <div>
              <h1>Sesiones</h1>
              <p>Empieza a escribir y elige la persona cuando quieras. Toca a alguien para recordar lo que han hablado. Solo lo ves tú.</p>
            </div>
            <button type="button" className="adm-add-btn" disabled={cargando || creando} onClick={() => void empezar(null)}>{creando ? "Abriendo…" : "+ Nueva sesión"}</button>
          </header>

          {porAsignar.length > 0 && (
            <section className="cs-bloque">
              <h2>Por asignar</h2>
              {porAsignar.map((a) => (
                <div key={a.id} className="cs-suelta">
                  <button type="button" className="cs-suelta-abrir" onClick={() => setAbiertoId(a.id)}>
                    <strong>{a.titulo}</strong><small>{fechaCorta(a.fecha)}{a.estado === "abierto" ? " · sin terminar" : ""}</small>
                  </button>
                  <ElegirPersona dueno={a} personas={personas} asignar={(d) => void cuaderno.guardar({ ...a, ...d }).then((e) => { if (e) alert(e); })} />
                  <button type="button" className="adm-ecos-del" onClick={() => borrar(a)}>Borrar</button>
                </div>
              ))}
            </section>
          )}

          <section className="cs-bloque">
            <h2>Personas</h2>
            <input type="search" className="cs-busca" aria-label="Buscar persona" placeholder="Buscar por nombre" value={busca} onChange={(e) => setBusca(e.target.value)} />
            {cargando ? <p className="cs-vacio">Cargando…</p> : visibles.length === 0 ? (
              <p className="cs-vacio">{busca ? "Nadie con ese nombre." : "Todavía no hay nadie. Empieza una sesión y ponle el nombre."}</p>
            ) : (
              <div className="cs-personas">
                {visibles.map((p) => (
                  <button key={p.clave} type="button" className="cs-persona" onClick={() => ver(p.clave)}>
                    <strong>{p.nombre}</strong>
                    <span>{p.encuentros.length ? `${cuantas(p.encuentros.length)}, la última el ${fechaCorta(p.encuentros[0].fecha)}` : "Sin sesiones todavía"}</span>
                    <small>{p.programa?.titulo ?? "Sin ficha todavía"}</small>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Historial({ persona: p, personas, creando, volver, empezar, abrir, borrar, guardar, irA }: {
  persona: Persona; personas: Persona[]; creando: boolean; volver: () => void; empezar: () => void;
  abrir: (a: Apunte) => void; borrar: (a: Apunte) => void; guardar: (a: Apunte) => Promise<string | null>; irA: (clave: string) => void;
}) {
  const aMedias = p.encuentros.some((e) => e.apunte?.estado === "abierto");
  const fichas = personas.filter((x) => x.programa);

  /** Ya compró su programa: sus sesiones pasan a la ficha. */
  async function pasarAFicha(clave: string) {
    const destino = fichas.find((x) => x.clave === clave);
    if (!destino || !confirm(`¿Pasar las sesiones de ${p.nombre} a la ficha de ${destino.nombre}?`)) return;
    for (const e of p.encuentros) {
      const error = e.apunte && await guardar({ ...e.apunte, programa_id: destino.programa!.id, persona: null });
      if (error) { alert(error); return; }
    }
    irA(destino.clave);
  }

  return (
    <>
      <button type="button" className="cf-volver" onClick={volver}>← Todas las personas</button>
      <header className="adm-page-head cs-head">
        <div>
          <h1>{p.nombre}</h1>
          <p>{p.programa?.titulo ?? "Sin ficha todavía"} · {cuantas(p.encuentros.length)}</p>
        </div>
        <button type="button" className="adm-add-btn" disabled={creando} onClick={empezar}>{creando ? "Abriendo…" : aMedias ? "Seguir con la sesión" : "Empezar sesión"}</button>
      </header>
      {p.programa?.meta && <p className="cs-meta"><strong>Su meta a 90 días:</strong> {p.programa.meta}</p>}

      {p.encuentros.length === 0 && <p className="cs-vacio">Todavía no han tenido sesiones.</p>}
      <div className="cs-linea">
        {p.encuentros.map((e) => <Tarjeta key={e.clave} encuentro={e} abrir={abrir} borrar={borrar} guardar={guardar} />)}
      </div>

      {!p.programa && fichas.length > 0 && (
        <label className="cs-pasar">
          ¿Ya es cliente? Pasa sus sesiones a su ficha:
          <select className="cu-select" value="" onChange={(e) => void pasarAFicha(e.target.value)}>
            <option value="">Elegir ficha</option>
            {fichas.map((x) => <option key={x.clave} value={x.clave}>{x.nombre}</option>)}
          </select>
        </label>
      )}
    </>
  );
}

function Tarjeta({ encuentro: e, abrir, borrar, guardar }: {
  encuentro: Encuentro; abrir: (a: Apunte) => void; borrar: (a: Apunte) => void; guardar: (a: Apunte) => Promise<string | null>;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const apunte = e.apunte;
  // Con acta, el resumen se cambia en la ficha del cliente.
  const editable = apunte && !e.sesion ? apunte : null;

  async function guardarResumen() {
    if (!editable) return;
    setBusy(true);
    const err = await guardar({ ...editable, resumen: texto.trim() || null });
    setBusy(false); setError(err);
    if (!err) setEditando(false);
  }

  async function verActa(path: string) {
    const v = window.open("", "_blank"); // antes de esperar, o Safari la bloquea
    const url = await enlaceActa(path).catch(() => null);
    if (url && v) v.location.href = url;
    else { v?.close(); setError("No se pudo abrir el acta."); }
  }

  return (
    <article className="cs-sesion">
      <header>
        <h2>{e.titulo}</h2>
        <span>{fechaCorta(e.fecha)} de {e.fecha.slice(0, 4)}{apunte?.estado === "abierto" ? " · sin terminar" : ""}</span>
      </header>

      {editando ? (
        <div className="cs-editar">
          <textarea autoFocus rows={6} aria-label="Resumen de la sesión" placeholder="Pega o escribe el resumen de la sesión" value={texto} onChange={(x) => setTexto(x.target.value)} />
          <div className="cu-acciones">
            <button type="button" className="adm-add-btn" disabled={busy} onClick={() => void guardarResumen()}>{busy ? "Guardando…" : "Guardar resumen"}</button>
            <button type="button" className="cs-btn" onClick={() => setEditando(false)}>Cancelar</button>
          </div>
        </div>
      ) : e.resumen ? <p className="cs-resumen">{e.resumen}</p>
        : e.hoja.contenido.trim() ? <p className="cs-resumen es-notas">{e.hoja.contenido.trim()}</p>
        : <p className="cs-vacio">Sin resumen todavía.</p>}

      <div className="cs-puntos">
        <Puntos titulo="Puntos importantes" items={e.claves} />
        <Puntos titulo="Compromisos" items={e.compromisos.map((c) => (c.hecho ? `✓ ${c.texto}` : c.texto))} />
        <Puntos titulo="Objetivo" items={lineasDe(e.hoja.objetivo)} />
        <Puntos titulo="Creencias" items={lineasDe(e.hoja.creencias)} />
        <Puntos titulo="Cierre" items={lineasDe(e.hoja.cierre)} />
      </div>

      {error && <p className="adm-ecos-error">{error}</p>}
      <footer>
        {apunte && <button type="button" className="cs-btn" onClick={() => abrir(apunte)}>Abrir mis apuntes</button>}
        {e.sesion?.acta_path && <button type="button" className="cs-btn" onClick={() => void verActa(e.sesion!.acta_path!)}>Ver acta</button>}
        {editable && !editando && <button type="button" className="cs-btn" onClick={() => { setTexto(editable.resumen ?? ""); setEditando(true); }}>{e.resumen ? "Editar resumen" : "Agregar resumen"}</button>}
        {apunte && <button type="button" className="adm-ecos-del" onClick={() => borrar(apunte)}>Borrar apuntes</button>}
      </footer>
    </article>
  );
}

function Puntos({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null;
  return <div><h3>{titulo}</h3><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>;
}
