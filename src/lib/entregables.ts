/**
 * Entregables del cliente con notas por página (dic 2026).
 *
 * Lo que se le entrega a un cliente (manual de marca, propuesta, maqueta) se
 * sube a su «Mi progreso»: lo ve página por página y deja sus notas al lado.
 * Holman las lee en Torre → Clientes → ficha → Entregables, las resuelve y
 * sube la versión nueva.
 *
 * Datos: hgg_entregables y hgg_entregable_notas (migración
 * 20261217_hgg_entregables.sql). El PDF va al bucket privado «procesos».
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { newId } from "@/lib/admin-store";

export type EstadoEntregable = "revision" | "aprobado" | "archivado";

export type Entregable = {
  id: string;
  programa_id: string;
  titulo: string;
  version: string;
  archivo_path: string;
  paginas: number | null;
  estado: EstadoEntregable;
  aprobado_at: string | null;
  created_at: string;
};

export type NotaEntregable = {
  id: string;
  entregable_id: string;
  programa_id: string;
  pagina: number;
  texto: string;
  autor: "cliente" | "equipo";
  autor_nombre: string | null;
  resuelta: boolean;
  created_at: string;
};

export type EntregablesData = { entregables: Entregable[]; notas: NotaEntregable[] };

/** Un mismo título con sus versiones (claro / oscuro, borrador 1 / 2…). */
export type GrupoEntregable = { titulo: string; versiones: Entregable[] };

const VACIO: EntregablesData = { entregables: [], notas: [] };

/** Agrupa por título: el grupo más reciente primero, sus versiones en el orden en que se subieron. */
export function agrupar(entregables: Entregable[]): GrupoEntregable[] {
  const grupos = new Map<string, Entregable[]>();
  for (const e of [...entregables].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    grupos.set(e.titulo, [...(grupos.get(e.titulo) ?? []), e]);
  }
  return [...grupos.entries()]
    .map(([titulo, versiones]) => ({ titulo, versiones }))
    .sort((a, b) => b.versiones[b.versiones.length - 1].created_at.localeCompare(a.versiones[a.versiones.length - 1].created_at));
}

// ---------------------------------------------------------------------------
// Vista previa (sin Supabase): `archivos` lleva la URL de cada PDF de ejemplo.
// ---------------------------------------------------------------------------

export type EntregablesMock = EntregablesData & { archivos: Record<string, string> };
export const EntregablesMockContext = createContext<EntregablesMock | null>(null);

/**
 * Los entregables de un programa. RLS decide qué devuelve: el admin ve todo,
 * el cliente solo los suyos (sin los archivados).
 */
export function useEntregables(programaId: string) {
  const mock = useContext(EntregablesMockContext);
  const filtrar = useCallback(
    (d: EntregablesData): EntregablesData => ({
      entregables: d.entregables.filter((e) => e.programa_id === programaId),
      notas: d.notas.filter((n) => n.programa_id === programaId),
    }),
    [programaId],
  );
  const [data, setData] = useState<EntregablesData>(mock ? filtrar(mock) : VACIO);
  const [loading, setLoading] = useState(!mock);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (mock) { setLoading(false); return; }
    const sb = getSupabase();
    const [e, n] = await Promise.all([
      sb.from("hgg_entregables").select("*").eq("programa_id", programaId).order("created_at", { ascending: true }),
      sb.from("hgg_entregable_notas").select("*").eq("programa_id", programaId).order("created_at", { ascending: true }),
    ]);
    // Sin la migración todavía: nada que mostrar, sin romper la página.
    const err = e.error ?? n.error;
    setError(err ? err.message : null);
    setData({ entregables: (e.data ?? []) as Entregable[], notas: (n.data ?? []) as NotaEntregable[] });
    setLoading(false);
  }, [mock, programaId]);

  useEffect(() => {
    cargar().catch((e: unknown) => { setError(e instanceof Error ? e.message : String(e)); setLoading(false); });
  }, [cargar]);

  /** Nota nueva (del cliente o del equipo). */
  const anotar = useCallback(async (nota: Omit<NotaEntregable, "id" | "created_at" | "resuelta">): Promise<string | null> => {
    if (mock) {
      setData((d) => ({ ...d, notas: [...d.notas, { ...nota, id: newId("n"), resuelta: false, created_at: new Date().toISOString() }] }));
      return null;
    }
    const { error: e } = await getSupabase().from("hgg_entregable_notas").insert(nota);
    if (e) return e.message;
    await cargar();
    return null;
  }, [mock, cargar]);

  const cambiarNota = useCallback(async (id: string, cambios: Partial<Pick<NotaEntregable, "texto" | "resuelta">>): Promise<string | null> => {
    setData((d) => ({ ...d, notas: d.notas.map((n) => (n.id === id ? { ...n, ...cambios } : n)) }));
    if (mock) return null;
    const { error: e } = await getSupabase().from("hgg_entregable_notas").update(cambios).eq("id", id);
    if (e) { await cargar(); return e.message; }
    return null;
  }, [mock, cargar]);

  const borrarNota = useCallback(async (id: string): Promise<string | null> => {
    setData((d) => ({ ...d, notas: d.notas.filter((n) => n.id !== id) }));
    if (mock) return null;
    const { error: e } = await getSupabase().from("hgg_entregable_notas").delete().eq("id", id);
    if (e) { await cargar(); return e.message; }
    return null;
  }, [mock, cargar]);

  /** El cliente aprueba una versión. */
  const aprobar = useCallback(async (id: string): Promise<string | null> => {
    setData((d) => ({ ...d, entregables: d.entregables.map((x) => (x.id === id ? { ...x, estado: "aprobado", aprobado_at: new Date().toISOString() } : x)) }));
    if (mock) return null;
    const { error: e } = await getSupabase().rpc("hgg_entregable_aprobar", { p_id: id });
    if (e) { await cargar(); return e.message; }
    return null;
  }, [mock, cargar]);

  /** Holman sube una versión nueva (PDF al bucket + fila). */
  const subir = useCallback(async (datos: { titulo: string; version: string; archivo: File; paginas: number | null }): Promise<string | null> => {
    const path = `${programaId}/${newId("entregable")}.pdf`;
    const fila = { programa_id: programaId, titulo: datos.titulo, version: datos.version, archivo_path: path, paginas: datos.paginas };
    if (mock) {
      const url = URL.createObjectURL(datos.archivo);
      mock.archivos[path] = url;
      setData((d) => ({ ...d, entregables: [...d.entregables, { ...fila, id: newId("e"), estado: "revision", aprobado_at: null, created_at: new Date().toISOString() }] }));
      return null;
    }
    const sb = getSupabase();
    const up = await sb.storage.from("procesos").upload(path, datos.archivo, { contentType: "application/pdf" });
    if (up.error) return up.error.message;
    const { error: e } = await sb.from("hgg_entregables").insert(fila);
    if (e) { await sb.storage.from("procesos").remove([path]); return e.message; }
    await cargar();
    return null;
  }, [mock, programaId, cargar]);

  /** Holman cambia el estado (archivar, volver a revisión) o el nombre de la versión. */
  const cambiarEntregable = useCallback(async (id: string, cambios: Partial<Pick<Entregable, "estado" | "version" | "titulo">>): Promise<string | null> => {
    setData((d) => ({ ...d, entregables: d.entregables.map((x) => (x.id === id ? { ...x, ...cambios } : x)) }));
    if (mock) return null;
    const { error: e } = await getSupabase().from("hgg_entregables").update(cambios).eq("id", id);
    if (e) { await cargar(); return e.message; }
    return null;
  }, [mock, cargar]);

  /** Enlace temporal (1 hora) al PDF. */
  const enlace = useCallback(async (path: string): Promise<string | null> => {
    if (mock) return mock.archivos[path] ?? null;
    const { data: d, error: e } = await getSupabase().storage.from("procesos").createSignedUrl(path, 3600);
    if (e) { console.error("[entregables]", e); return null; }
    return d.signedUrl;
  }, [mock]);

  return { ...data, loading, error, anotar, cambiarNota, borrarNota, aprobar, subir, cambiarEntregable, enlace, recargar: cargar, preview: !!mock };
}

export type Entregables = ReturnType<typeof useEntregables>;

// ---------------------------------------------------------------------------
// PDF en el navegador (pdf.js se carga solo al abrir un entregable)
// ---------------------------------------------------------------------------

type PdfDoc = import("pdfjs-dist").PDFDocumentProxy;

async function pdfjs() {
  const lib = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  return lib;
}

/** Abre un PDF por URL o desde un archivo local. */
export async function abrirPdf(fuente: string | ArrayBuffer): Promise<PdfDoc> {
  const lib = await pdfjs();
  return lib.getDocument(typeof fuente === "string" ? { url: fuente } : { data: new Uint8Array(fuente) }).promise;
}

/** Cuántas páginas tiene (al subir, para guardarlo con la fila). */
export async function contarPaginas(archivo: File): Promise<number | null> {
  try {
    const doc = await abrirPdf(await archivo.arrayBuffer());
    const n = doc.numPages;
    await doc.loadingTask.destroy();
    return n;
  } catch {
    return null;
  }
}
