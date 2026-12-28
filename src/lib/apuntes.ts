/**
 * Cuaderno de sesión (dic 2026): los apuntes privados de Holman mientras
 * atiende a un cliente, con una plantilla que le da orden a la sesión.
 *
 * Solo los ve la Torre (RLS de administrador en hgg_apuntes_sesion); el cliente
 * nunca. Al terminar se copian como texto y, junto con la transcripción de
 * Zoom, sirven para hacer el acta.
 */
import { useCallback, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { ProcesoMockContext, fechaCorta, newId, type Compromiso, type Programa } from "@/lib/proceso";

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
  programa_id: string;
  fecha: string;
  titulo: string;
  estado: "abierto" | "terminado";
  contenido: Contenido;
};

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
export function apunteComoTexto(a: Apunte, p: Programa, pendientes: Compromiso[]): string {
  const c = a.contenido;
  const plantilla = PLANTILLAS[c.plantilla];
  const out = [
    "APUNTES DE SESIÓN (privados de Holman)",
    `Cliente: ${p.nombre}`,
    `Programa: ${p.titulo}`,
    `Sesión: ${a.titulo}, ${fechaCorta(a.fecha)} de ${a.fecha.slice(0, 4)} (${plantilla.label})`,
  ];
  if (p.meta) out.push(`Meta a 90 días: ${p.meta}`);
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
  m.includes("does not exist") || m.includes("schema cache") ? "Falta correr la migración 20261228_hgg_apuntes_sesion.sql." : m;

/** Los cuadernos de un cliente, el más reciente primero. */
export function useApuntes(programaId: string) {
  const mock = useContext(ProcesoMockContext);
  const [apuntes, setApuntes] = useState<Apunte[]>([]);
  const [loading, setLoading] = useState(!mock);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mock) return;
    let vivo = true;
    void (async () => {
      try {
        const { data, error: e } = await getSupabase().from("hgg_apuntes_sesion")
          .select("id, programa_id, fecha, titulo, estado, contenido").eq("programa_id", programaId)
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

  const crear = useCallback(async (titulo: string, plantilla: PlantillaId): Promise<Apunte | null> => {
    const a: Apunte = {
      id: newId("apu"), programa_id: programaId, fecha: hoyLocal(), titulo, estado: "abierto",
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
          .update({ titulo: a.titulo, fecha: a.fecha, estado: a.estado, contenido: a.contenido }).eq("id", a.id).select("id");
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
