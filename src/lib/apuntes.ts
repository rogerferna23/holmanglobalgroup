/**
 * Cuaderno de sesión (dic 2026): los apuntes privados de Holman mientras
 * atiende a un cliente, con una plantilla que le da orden a la sesión.
 *
 * Solo los ve la Torre (RLS de administrador en hgg_apuntes_sesion); el cliente
 * nunca. Al terminar se copian como texto y, junto con la transcripción de
 * Zoom, sirven para hacer el acta.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import {
  ProcesoMockContext, fechaCorta, newId, programaPrincipal,
  type Compromiso, type Programa, type ProcesoData, type SesionPrograma,
} from "@/lib/proceso";

export type Marca = "compromiso" | "clave" | "volver";
export type Linea = { id: string; texto: string; marca: Marca | null };
export type PreguntaPropia = { id: string; texto: string; hecha: boolean };

export type SeccionId = "llegada" | "repaso" | "tema" | "exploracion" | "hallazgos" | "compromisos" | "cierre";
export type PlantillaId = "primera" | "seguimiento" | "final";

export type Contenido = {
  plantilla: PlantillaId;
  secciones: Partial<Record<SeccionId, Linea[]>>;
  /** Preguntas de la plantilla que ya hizo. */
  vistas: string[];
  /** Las que él preparó para esta sesión. */
  preguntas: PreguntaPropia[];
};

export type Apunte = {
  id: string;
  /** null = la persona no tiene ficha de cliente, o la sesión está por asignar. */
  programa_id: string | null;
  /** El nombre, cuando no hay ficha. */
  persona: string | null;
  /** Resumen de la sesión de alguien sin ficha (con ficha vive en hgg_programa_sesiones). */
  resumen: string | null;
  fecha: string;
  titulo: string;
  estado: "abierto" | "terminado";
  contenido: Contenido;
};

/** De quién es un apunte: su ficha, o solo el nombre. Los dos en null = por asignar. */
export type DuenoApunte = Pick<Apunte, "programa_id" | "persona">;

export const MARCAS: { id: Marca; label: string }[] = [
  { id: "compromiso", label: "Compromiso" },
  { id: "clave", label: "Frase clave" },
  { id: "volver", label: "Volver a esto" },
];

type Seccion = { id: SeccionId; titulo: string; preguntas: string[] };

/**
 * Las tres plantillas usan las mismas secciones con otras preguntas: así se
 * puede cambiar de plantilla a mitad de sesión sin perder nada de lo escrito.
 */
export const PLANTILLAS: Record<PlantillaId, { label: string; secciones: Seccion[] }> = {
  seguimiento: {
    label: "Seguimiento",
    secciones: [
      { id: "llegada", titulo: "Cómo llega hoy", preguntas: ["¿Cómo estás llegando a esta sesión?", "¿Qué fue lo mejor desde la última vez?"] },
      { id: "repaso", titulo: "Repaso de compromisos", preguntas: ["¿Qué cumpliste y qué aprendiste al hacerlo?", "¿Qué quedó pendiente y qué lo frenó?"] },
      { id: "tema", titulo: "Tema de hoy", preguntas: ["¿Qué quieres trabajar hoy?", "¿Cómo sabrás que esta sesión te sirvió?"] },
      { id: "exploracion", titulo: "Exploración", preguntas: ["¿Qué está pasando de verdad con esto?", "¿Qué has intentado hasta ahora?", "¿Qué estás creyendo sobre ti en esa situación?", "¿Qué harías si supieras que va a salir bien?"] },
      { id: "hallazgos", titulo: "Lo que descubrió", preguntas: ["¿De qué te das cuenta?", "¿Qué cambia ahora que lo ves así?"] },
      { id: "compromisos", titulo: "Compromisos nuevos", preguntas: ["¿Qué vas a hacer y para qué día?", "¿Cómo sabremos que lo cumpliste?"] },
      { id: "cierre", titulo: "Cierre", preguntas: ["¿Con qué te vas hoy?", "¿Cuándo es la próxima sesión?"] },
    ],
  },
  primera: {
    label: "Primera sesión",
    secciones: [
      { id: "llegada", titulo: "Quién es y cómo llega", preguntas: ["¿Qué te trajo hasta aquí?", "¿Por qué ahora?"] },
      { id: "repaso", titulo: "Su punto de partida", preguntas: ["¿Cómo está hoy tu vida y tu negocio?", "¿Qué área te pide más atención?"] },
      { id: "tema", titulo: "Su meta a 90 días", preguntas: ["¿Qué quieres lograr en 90 días?", "¿Para qué lo quieres?", "¿Cómo se ve ese resultado, en algo que podamos medir?"] },
      { id: "exploracion", titulo: "Mentalidad y habilidades", preguntas: ["¿Qué te ha frenado hasta hoy?", "¿Qué piensas de ti cuando te imaginas lográndolo?", "¿Qué necesitas aprender para llegar?"] },
      { id: "hallazgos", titulo: "Lo que descubrió", preguntas: ["¿De qué te das cuenta?"] },
      { id: "compromisos", titulo: "Primeros compromisos", preguntas: ["¿Cuál es el primer paso y para qué día?", "¿Cómo sabremos que lo cumpliste?"] },
      { id: "cierre", titulo: "Cierre", preguntas: ["¿Con qué te vas hoy?", "¿Cuándo es la próxima sesión?"] },
    ],
  },
  final: {
    label: "Cierre del programa",
    secciones: [
      { id: "llegada", titulo: "Cómo llega hoy", preguntas: ["¿Cómo te sientes al llegar al final de este camino?"] },
      { id: "repaso", titulo: "Lo que logró", preguntas: ["¿Qué de tu meta lograste?", "¿Qué lograste que no esperabas?"] },
      { id: "tema", titulo: "Antes y ahora", preguntas: ["¿Qué es distinto en ti frente al primer día?", "¿Cómo está hoy tu Rueda de la Vida?"] },
      { id: "exploracion", titulo: "Lo que sigue", preguntas: ["¿Cuál es tu próxima meta?", "¿Qué necesitas para sostener lo que ya lograste?"] },
      { id: "hallazgos", titulo: "Lo que descubrió", preguntas: ["¿Qué fue lo más importante que aprendiste?"] },
      { id: "compromisos", titulo: "Compromisos para seguir", preguntas: ["¿Qué hábitos se quedan contigo?", "¿Qué vas a hacer en los próximos 30 días?"] },
      { id: "cierre", titulo: "Cierre", preguntas: ["¿Me regalas unas palabras sobre tu experiencia?", "¿A quién conoces que le serviría este proceso?"] },
    ],
  },
};

export const nuevaLinea = (): Linea => ({ id: newId("lin"), texto: "", marca: null });

/** La fecha de hoy en la hora del computador (de noche, la de UTC ya es mañana). */
function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Todas las líneas con algo escrito, en el orden de la plantilla. */
export function lineasEscritas(c: Contenido): Linea[] {
  return PLANTILLAS[c.plantilla].secciones.flatMap((s) => c.secciones[s.id] ?? []).filter((l) => l.texto.trim());
}

/** Los apuntes como texto, para pegarlos junto a la transcripción. */
export function apunteComoTexto(a: Apunte, p: Programa | null, pendientes: Compromiso[]): string {
  const c = a.contenido;
  const plantilla = PLANTILLAS[c.plantilla];
  const out = [
    "APUNTES DE SESIÓN (privados de Holman)",
    `Persona: ${p?.nombre ?? a.persona ?? "por asignar"}`,
    ...(p ? [`Programa: ${p.titulo}`] : []),
    `Sesión: ${a.titulo}, ${fechaCorta(a.fecha)} de ${a.fecha.slice(0, 4)} (${plantilla.label})`,
  ];
  if (p?.meta) out.push(`Meta a 90 días: ${p.meta}`);
  if (pendientes.length) {
    out.push("", "COMPROMISOS QUE TRAÍA PENDIENTES");
    for (const x of pendientes) out.push(`- ${x.texto}${x.fecha_limite ? ` (para el ${fechaCorta(x.fecha_limite)})` : ""}`);
  }
  for (const s of plantilla.secciones) {
    const lineas = (c.secciones[s.id] ?? []).filter((l) => l.texto.trim());
    if (!lineas.length) continue;
    out.push("", s.titulo.toUpperCase());
    for (const l of lineas) {
      const marca = MARCAS.find((m) => m.id === l.marca);
      out.push(`- ${marca ? `[${marca.label}] ` : ""}${l.texto.trim()}`);
    }
  }
  const propias = c.preguntas.filter((q) => q.texto.trim());
  if (propias.length) {
    out.push("", "PREGUNTAS QUE PREPARÉ");
    for (const q of propias) out.push(`- ${q.texto.trim()} (${q.hecha ? "hecha" : "sin hacer"})`);
  }
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// Las personas y su historial (Torre → Sesiones)
// ---------------------------------------------------------------------------

export const mismoNombre = (a: string, b: string) => normal(a) === normal(b);
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();

/** Lo que el historial necesita de la base. */
export type DatosSesiones = Pick<ProcesoData, "programas" | "sesiones" | "compromisos"> & { apuntes: Apunte[] };

export type Persona = {
  clave: string;
  nombre: string;
  /** El programa vigente, o null si todavía no tiene ficha. */
  programa: Programa | null;
  encuentros: Encuentro[];
};

/** Una sesión con todo lo que se sabe de ella: el acta, los apuntes o ambos. */
export type Encuentro = {
  clave: string;
  fecha: string;
  titulo: string;
  resumen: string | null;
  sesion: SesionPrograma | null;
  apunte: Apunte | null;
  claves: string[];
  compromisos: { texto: string; hecho: boolean }[];
  volver: string[];
};

function armarEncuentros(sesiones: SesionPrograma[], compromisos: Compromiso[], apuntes: Apunte[]): Encuentro[] {
  const libres = [...apuntes];
  const armar = (sesion: SesionPrograma | null, apunte: Apunte | null): Encuentro => {
    const lineas = apunte ? lineasEscritas(apunte.contenido) : [];
    const de = (m: Marca) => lineas.filter((l) => l.marca === m).map((l) => l.texto.trim());
    // Los del acta mandan; los del cuaderno se muestran mientras no haya acta.
    const oficiales = sesion ? compromisos.filter((c) => c.sesion_id === sesion.id) : [];
    return {
      clave: sesion?.id ?? apunte!.id, fecha: sesion?.fecha ?? apunte!.fecha, titulo: sesion?.titulo ?? apunte!.titulo,
      resumen: sesion?.resumen || apunte?.resumen || null, sesion, apunte, claves: de("clave"), volver: de("volver"),
      compromisos: oficiales.length ? oficiales.map((c) => ({ texto: c.texto, hecho: c.hecho })) : de("compromiso").map((texto) => ({ texto, hecho: false })),
    };
  };
  const conActa = sesiones.map((s) => {
    const i = libres.findIndex((a) => a.programa_id === s.programa_id && a.fecha === s.fecha);
    return armar(s, i < 0 ? null : libres.splice(i, 1)[0]);
  });
  return [...conActa, ...libres.map((a) => armar(null, a))].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Clientes con ficha y personas sin ella, con sus sesiones; primero a quien vio hace menos. */
export function armarPersonas({ programas, sesiones, compromisos, apuntes }: DatosSesiones): Persona[] {
  const personas: Persona[] = [];
  // Quien ha tenido varios programas es una sola persona: se junta por correo.
  for (const email of new Set(programas.map((p) => p.email.toLowerCase()))) {
    const suyos = programas.filter((p) => p.email.toLowerCase() === email);
    const ids = new Set(suyos.map((p) => p.id));
    const programa = programaPrincipal(suyos)!;
    personas.push({
      clave: `f:${email}`, nombre: programa.nombre, programa,
      encuentros: armarEncuentros(sesiones.filter((s) => ids.has(s.programa_id)), compromisos, apuntes.filter((a) => a.programa_id && ids.has(a.programa_id))),
    });
  }
  const sueltos = apuntes.filter((a) => !a.programa_id && a.persona);
  for (const n of new Set(sueltos.map((a) => normal(a.persona!)))) {
    const suyos = sueltos.filter((a) => normal(a.persona!) === n);
    personas.push({ clave: `n:${n}`, nombre: suyos[0].persona!, programa: null, encuentros: armarEncuentros([], [], suyos) });
  }
  return personas.sort((a, b) => (b.encuentros[0]?.fecha ?? "").localeCompare(a.encuentros[0]?.fecha ?? "") || a.nombre.localeCompare(b.nombre, "es"));
}

/** La persona dueña de un apunte, o null si está por asignar. */
export function personaDe(personas: Persona[], a: DuenoApunte, programas: Programa[]): Persona | null {
  if (a.programa_id) {
    const email = programas.find((p) => p.id === a.programa_id)?.email.toLowerCase();
    return personas.find((p) => p.clave === `f:${email}`) ?? null;
  }
  return a.persona ? personas.find((p) => !p.programa && mismoNombre(p.nombre, a.persona!)) ?? null : null;
}

// Copia de respaldo en el navegador: existe solo mientras haya algo sin subir.
const claveLocal = (id: string) => `hgg-apunte-${id}`;
export function respaldar(a: Apunte) {
  try { localStorage.setItem(claveLocal(a.id), JSON.stringify(a)); } catch { /* sin espacio o bloqueado */ }
}
export function leerRespaldo(id: string): Apunte | null {
  try {
    const t = localStorage.getItem(claveLocal(id));
    return t ? (JSON.parse(t) as Apunte) : null;
  } catch { return null; }
}
export function borrarRespaldo(id: string) {
  try { localStorage.removeItem(claveLocal(id)); } catch { /* bloqueado */ }
}

const explicar = (m: string) =>
  m.includes("does not exist") || m.includes("schema cache") ? "Falta correr las migraciones 20261228_hgg_apuntes_*.sql." : m;

/** Apuntes de ejemplo para la vista previa. */
export const ApuntesMockContext = createContext<Apunte[]>([]);

/** Los cuadernos, el más reciente primero: los de un programa, o todos con `null`. */
export function useApuntes(programaId: string | null) {
  const mock = useContext(ProcesoMockContext);
  const ejemplo = useContext(ApuntesMockContext);
  const [apuntes, setApuntes] = useState<Apunte[]>(() => (mock ? ejemplo.filter((a) => !programaId || a.programa_id === programaId) : []));
  const [loading, setLoading] = useState(!mock);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mock) return;
    let vivo = true;
    void (async () => {
      try {
        const q = getSupabase().from("hgg_apuntes_sesion").select("id, programa_id, persona, resumen, fecha, titulo, estado, contenido");
        const { data, error: e } = await (programaId ? q.eq("programa_id", programaId) : q)
          .order("fecha", { ascending: false }).order("created_at", { ascending: false });
        if (!vivo) return;
        setError(e ? explicar(e.message) : null);
        setApuntes((data ?? []) as Apunte[]);
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (vivo) setLoading(false);
      }
    })();
    return () => { vivo = false; };
  }, [mock, programaId]);

  const crear = useCallback(async (titulo: string, plantilla: PlantillaId, de: DuenoApunte = { programa_id: programaId, persona: null }): Promise<Apunte | null> => {
    const a: Apunte = {
      id: newId("apu"), ...de, resumen: null, fecha: hoyLocal(), titulo, estado: "abierto",
      contenido: { plantilla, secciones: {}, vistas: [], preguntas: [] },
    };
    if (!mock) {
      const { error: e } = await getSupabase().from("hgg_apuntes_sesion").insert(a);
      if (e) { setError(explicar(e.message)); return null; }
    }
    setError(null);
    setApuntes((xs) => [a, ...xs]);
    return a;
  }, [mock, programaId]);

  const guardar = useCallback(async (a: Apunte): Promise<string | null> => {
    if (!mock) {
      try {
        // .select() para notar si no se guardó ninguna fila (sesión vencida, por ejemplo).
        const { data, error: e } = await getSupabase().from("hgg_apuntes_sesion")
          .update({ programa_id: a.programa_id, persona: a.persona, resumen: a.resumen, titulo: a.titulo, fecha: a.fecha, estado: a.estado, contenido: a.contenido }).eq("id", a.id).select("id");
        if (e) return explicar(e.message);
        if (!data?.length) return "No se guardó: entra otra vez a la Torre.";
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    }
    setApuntes((xs) => xs.map((x) => (x.id === a.id ? a : x)));
    return null;
  }, [mock]);

  const borrar = useCallback(async (id: string) => {
    if (!mock) {
      const { error: e } = await getSupabase().from("hgg_apuntes_sesion").delete().eq("id", id);
      if (e) { setError(explicar(e.message)); return; }
    }
    borrarRespaldo(id);
    setApuntes((xs) => xs.filter((x) => x.id !== id));
  }, [mock]);

  return { apuntes, loading, error, crear, guardar, borrar };
}
