/**
 * Cuaderno de sesión (dic 2026): los apuntes privados de Holman mientras
 * atiende a un cliente. La hoja va dividida en cuatro bloques de texto libre,
 * como un cuaderno: objetivo, contenido, creencias y cierre.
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

export type BloqueId = "objetivo" | "contenido" | "creencias" | "cierre";
export type Contenido = Record<BloqueId, string>;

export const BLOQUES: { id: BloqueId; titulo: string; ayuda: string }[] = [
  { id: "objetivo", titulo: "Objetivo", ayuda: "Para qué es esta sesión" },
  { id: "contenido", titulo: "Contenido", ayuda: "Tus anotaciones" },
  { id: "creencias", titulo: "Creencias", ayuda: "Lo que cree de sí y de su situación" },
  { id: "cierre", titulo: "Cierre", ayuda: "Con qué se va y a qué se compromete" },
];

const hojaVacia = (): Contenido => ({ objetivo: "", contenido: "", creencias: "", cierre: "" });

/** Una línea que empieza con estrella es un punto importante. */
export const ESTRELLA = "★ ";

/** Pone o quita la estrella en la línea donde está el cursor. */
export function alternarEstrella(texto: string, cursor: number): { texto: string; cursor: number } {
  const ini = texto.lastIndexOf("\n", cursor - 1) + 1;
  return texto.startsWith(ESTRELLA, ini)
    ? { texto: texto.slice(0, ini) + texto.slice(ini + ESTRELLA.length), cursor: Math.max(ini, cursor - ESTRELLA.length) }
    : { texto: texto.slice(0, ini) + ESTRELLA + texto.slice(ini), cursor: cursor + ESTRELLA.length };
}

/** Las líneas de un bloque, sin guiones, viñetas ni estrella. */
export const lineasDe = (t: string) => t.split("\n").map((l) => l.replace(/^\s*[-•*★]\s*/, "").trim()).filter(Boolean);
const importantes = (c: Contenido) =>
  c.contenido.split("\n").filter((l) => l.trim().startsWith("★")).flatMap(lineasDe);

/** La primera versión de la hoja (28 dic 2026): líneas marcadas dentro de siete secciones. */
type HojaVieja = {
  secciones: Record<string, { texto: string; marca: "compromiso" | "clave" | "volver" | null }[] | undefined>;
  preguntas?: { texto: string }[];
};

/** Lee cualquier hoja guardada; las de la primera versión pasan a los cuatro bloques sin perder texto. */
export function leerContenido(c: unknown): Contenido {
  if (!c || typeof c !== "object") return hojaVacia();
  if (!("secciones" in c)) return { ...hojaVacia(), ...(c as Partial<Contenido>) };
  const { secciones, preguntas = [] } = c as HojaVieja;
  const out: Record<BloqueId, string[]> = { objetivo: [], contenido: [], creencias: [], cierre: [] };
  for (const s of ["llegada", "repaso", "tema", "exploracion", "hallazgos", "compromisos", "cierre"]) {
    const bloque: BloqueId = s === "tema" ? "objetivo" : s === "compromisos" || s === "cierre" ? "cierre" : "contenido";
    for (const l of secciones[s] ?? []) {
      const t = l.texto.trim();
      if (!t) continue;
      if (l.marca === "compromiso") out.cierre.push(t);
      else if (l.marca === "volver") out.cierre.push(`Por retomar: ${t}`);
      else out[bloque].push(l.marca === "clave" && bloque === "contenido" ? ESTRELLA + t : t);
    }
  }
  for (const q of preguntas) if (q.texto.trim()) out.contenido.push(`Pregunta: ${q.texto.trim()}`);
  return { objetivo: out.objetivo.join("\n"), contenido: out.contenido.join("\n"), creencias: out.creencias.join("\n"), cierre: out.cierre.join("\n") };
}
const leerApunte = (a: Apunte): Apunte => ({ ...a, contenido: leerContenido(a.contenido) });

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

/** La fecha de hoy en la hora del computador (de noche, la de UTC ya es mañana). */
function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Los apuntes como texto, para pegarlos junto a la transcripción. */
export function apunteComoTexto(a: Apunte, p: Programa | null, pendientes: Compromiso[]): string {
  const c = a.contenido;
  const out = [
    "APUNTES DE SESIÓN (privados de Holman)",
    `Persona: ${p?.nombre ?? a.persona ?? "por asignar"}`,
    ...(p ? [`Programa: ${p.titulo}`] : []),
    `Sesión: ${a.titulo}, ${fechaCorta(a.fecha)} de ${a.fecha.slice(0, 4)}`,
  ];
  if (p?.meta) out.push(`Meta a 90 días: ${p.meta}`);
  if (pendientes.length) {
    out.push("", "COMPROMISOS QUE TRAÍA PENDIENTES");
    for (const x of pendientes) out.push(`- ${x.texto}${x.fecha_limite ? ` (para el ${fechaCorta(x.fecha_limite)})` : ""}`);
  }
  for (const b of BLOQUES) if (c[b.id].trim()) out.push("", b.titulo.toUpperCase(), c[b.id].trim());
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
  /** Las líneas con estrella. */
  claves: string[];
  /** Los del acta. Lo que anotó él está en el cierre. */
  compromisos: { texto: string; hecho: boolean }[];
  hoja: Contenido;
};

function armarEncuentros(sesiones: SesionPrograma[], compromisos: Compromiso[], apuntes: Apunte[]): Encuentro[] {
  const libres = [...apuntes];
  const armar = (sesion: SesionPrograma | null, apunte: Apunte | null): Encuentro => {
    const hoja = apunte?.contenido ?? hojaVacia();
    return {
      clave: sesion?.id ?? apunte!.id, fecha: sesion?.fecha ?? apunte!.fecha, titulo: sesion?.titulo ?? apunte!.titulo,
      resumen: sesion?.resumen || apunte?.resumen || null, sesion, apunte, claves: importantes(hoja), hoja,
      compromisos: sesion ? compromisos.filter((c) => c.sesion_id === sesion.id).map((c) => ({ texto: c.texto, hecho: c.hecho })) : [],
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
    return t ? leerApunte(JSON.parse(t) as Apunte) : null;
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
  const [apuntes, setApuntes] = useState<Apunte[]>(() => (mock ? ejemplo.filter((a) => !programaId || a.programa_id === programaId).map(leerApunte) : []));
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
        setApuntes(((data ?? []) as Apunte[]).map(leerApunte));
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (vivo) setLoading(false);
      }
    })();
    return () => { vivo = false; };
  }, [mock, programaId]);

  const crear = useCallback(async (titulo: string, de: DuenoApunte = { programa_id: programaId, persona: null }): Promise<Apunte | null> => {
    const a: Apunte = {
      id: newId("apu"), ...de, resumen: null, fecha: hoyLocal(), titulo, estado: "abierto",
      contenido: hojaVacia(),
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
