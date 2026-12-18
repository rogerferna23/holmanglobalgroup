/**
 * Pendientes del equipo (dic 2026): el tablero donde Holman y Sol anotan lo
 * que falta entregarle a cada cliente, quién lo lleva y en qué va.
 *
 * Holman lo abre en Torre → Clientes → Pendientes (ADMIN.tareas); Sol en su
 * panel del club, Perfil → Pendientes del equipo (CLUB.tareas). Es el mismo
 * tablero: lo que mueve uno lo ve el otro.
 *
 * Datos: hgg_tareas, hgg_tarea_notas y hgg_tablero_equipo (migración
 * 20261218_hgg_tareas.sql). RLS: admins + quien esté en hgg_tablero_equipo.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { newId } from "@/lib/admin-store";

export type EstadoTarea = "pendiente" | "en_curso" | "revision" | "hecho";
export type Prioridad = "alta" | "normal" | "baja";

export const ESTADOS_TAREA: { id: EstadoTarea; label: string; ayuda: string }[] = [
  { id: "pendiente", label: "Por hacer", ayuda: "Nadie la ha empezado" },
  { id: "en_curso", label: "En curso", ayuda: "Alguien ya está en esto" },
  { id: "revision", label: "En revisión", ayuda: "Lista para mirar o para que el cliente apruebe" },
  { id: "hecho", label: "Hecho", ayuda: "Entregado" },
];

export const PRIORIDADES: { id: Prioridad; label: string }[] = [
  { id: "alta", label: "Urgente" },
  { id: "normal", label: "Normal" },
  { id: "baja", label: "Cuando se pueda" },
];

export type Tarea = {
  id: string;
  titulo: string;
  detalle: string | null;
  cliente: string | null;
  estado: EstadoTarea;
  prioridad: Prioridad;
  responsable: string | null;
  fecha_limite: string | null;
  creado_por: string | null;
  hecho_at: string | null;
  created_at: string;
  updated_at: string;
};

export type NotaTarea = {
  id: string;
  tarea_id: string;
  texto: string;
  autor: string | null;
  created_at: string;
};

export type MiembroTablero = { email: string; nombre: string; created_at: string };

export type TareasData = { tareas: Tarea[]; notas: NotaTarea[]; equipo: MiembroTablero[] };

export type NuevaTarea = Pick<Tarea, "titulo" | "detalle" | "cliente" | "estado" | "prioridad" | "responsable" | "fecha_limite">;

const VACIO: TareasData = { tareas: [], notas: [], equipo: [] };

export const labelEstadoTarea = (id: EstadoTarea) => ESTADOS_TAREA.find((e) => e.id === id)?.label ?? id;
export const labelPrioridad = (id: Prioridad) => PRIORIDADES.find((p) => p.id === id)?.label ?? id;

/** Fecha de hoy en el navegador, YYYY-MM-DD. */
export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Días que faltan (negativo = vencida). null sin fecha. */
export function diasPara(fecha: string | null): number | null {
  if (!fecha) return null;
  const a = new Date(`${hoyISO()}T12:00:00`).getTime();
  const b = new Date(`${fecha}T12:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

/** «hoy», «mañana», «vencida hace 3 días», «vie 20 dic». */
export function fechaTarea(fecha: string | null): string {
  const n = diasPara(fecha);
  if (n == null || !fecha) return "";
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  if (n === -1) return "Venció ayer";
  if (n < 0) return `Venció hace ${-n} días`;
  const d = new Date(`${fecha}T12:00:00`);
  return d.toLocaleDateString("es-US", { weekday: "short", day: "numeric", month: "short" });
}

/** Lo más urgente primero: vencidas, con fecha más cercana, prioridad. */
export function ordenTareas(a: Tarea, b: Tarea): number {
  const peso = { alta: 0, normal: 1, baja: 2 } as const;
  const fa = a.fecha_limite ?? "9999-12-31";
  const fb = b.fecha_limite ?? "9999-12-31";
  if (fa !== fb) return fa < fb ? -1 : 1;
  if (a.prioridad !== b.prioridad) return peso[a.prioridad] - peso[b.prioridad];
  return a.created_at < b.created_at ? -1 : 1;
}

// ---------------------------------------------------------------------------
// Vista previa (sin Supabase)
// ---------------------------------------------------------------------------

export const TareasMockContext = createContext<TareasData | null>(null);

// ---------------------------------------------------------------------------
// El tablero
// ---------------------------------------------------------------------------

type Tabla = keyof TareasData;
const TABLA: Record<Tabla, string> = { tareas: "hgg_tareas", notas: "hgg_tarea_notas", equipo: "hgg_tablero_equipo" };

export function useTareas() {
  const mock = useContext(TareasMockContext);
  const [data, setData] = useState<TareasData>(mock ?? VACIO);
  const [loading, setLoading] = useState(!mock);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (mock) { setLoading(false); return; }
    const sb = getSupabase();
    const [t, n, e] = await Promise.all([
      sb.from(TABLA.tareas).select("*").order("created_at", { ascending: true }),
      sb.from(TABLA.notas).select("*").order("created_at", { ascending: true }),
      sb.from(TABLA.equipo).select("*").order("nombre"),
    ]);
    const err = t.error ?? n.error ?? e.error;
    setError(err ? err.message : null);
    setData({
      tareas: (t.data ?? []) as Tarea[],
      notas: (n.data ?? []) as NotaTarea[],
      equipo: (e.data ?? []) as MiembroTablero[],
    });
    setLoading(false);
  }, [mock]);

  useEffect(() => {
    cargar().catch((e: unknown) => { setError(e instanceof Error ? e.message : String(e)); setLoading(false); });
    if (mock) return;
    // Son dos personas moviendo el mismo tablero: al volver a la pestaña y
    // cada minuto se trae lo que haya cambiado el otro.
    const alVolver = () => { if (document.visibilityState === "visible") cargar().catch(() => {}); };
    document.addEventListener("visibilitychange", alVolver);
    const t = window.setInterval(alVolver, 60_000);
    return () => { document.removeEventListener("visibilitychange", alVolver); window.clearInterval(t); };
  }, [cargar, mock]);

  /** Inserta, actualiza o borra; en la vista previa, solo en memoria. */
  const escribir = useCallback(
    async <K extends Tabla>(
      clave: K,
      op: { insertar?: Partial<TareasData[K][number]>; actualizar?: { id: string; cambios: Partial<TareasData[K][number]> }; borrar?: string },
    ): Promise<string | null> => {
      const idDe = (f: Record<string, unknown>) => (clave === "equipo" ? f.email : f.id) as string;
      // Se pinta al instante; si la base dice que no, se vuelve a leer.
      setData((d) => {
        let filas = d[clave] as Array<Record<string, unknown>>;
        const ahora = new Date().toISOString();
        if (op.insertar) {
          const extra: Record<string, unknown> = clave === "tareas" ? { updated_at: ahora, hecho_at: null } : {};
          filas = [...filas, { id: newId("t"), created_at: ahora, ...extra, ...op.insertar }];
        }
        if (op.actualizar) {
          filas = filas.map((f) => {
            if (idDe(f) !== op.actualizar!.id) return f;
            const nueva: Record<string, unknown> = { ...f, ...op.actualizar!.cambios };
            if (clave === "tareas" && "estado" in op.actualizar!.cambios) nueva.hecho_at = nueva.estado === "hecho" ? ahora : null;
            return nueva;
          });
        }
        if (op.borrar) filas = filas.filter((f) => idDe(f) !== op.borrar);
        return { ...d, [clave]: filas };
      });
      if (mock) return null;
      const t = getSupabase().from(TABLA[clave]);
      const llave = clave === "equipo" ? "email" : "id";
      const { error: e } = op.insertar
        ? await t.insert(op.insertar as Record<string, unknown>)
        : op.actualizar
          ? await t.update(op.actualizar.cambios as Record<string, unknown>).eq(llave, op.actualizar.id)
          : await t.delete().eq(llave, op.borrar!);
      if (e) { await cargar(); return e.message; }
      if (op.insertar) await cargar();
      return null;
    },
    [mock, cargar],
  );

  return { ...data, loading, error, escribir, recargar: cargar, preview: !!mock };
}

/**
 * ¿Quien entró ve el tablero? Para mostrar el acceso en su Perfil del club.
 * null mientras se pregunta. En la vista previa, sí.
 */
export function useEsDelTablero(): boolean | null {
  const mock = useContext(TareasMockContext);
  const [si, setSi] = useState<boolean | null>(mock ? true : null);
  useEffect(() => {
    if (mock) return;
    let vivo = true;
    getSupabase().rpc("hgg_es_del_tablero").then(
      ({ data, error }) => { if (vivo) setSi(!error && data === true); },
      () => { if (vivo) setSi(false); },
    );
    return () => { vivo = false; };
  }, [mock]);
  return si;
}
