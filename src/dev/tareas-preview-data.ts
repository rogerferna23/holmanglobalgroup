import type { Tarea, TareasData } from "@/lib/tareas";

/** Pendientes de ejemplo para /ecos/preview/tareas y /ecos/preview/sol/tareas. */
const dia = (n: number) => {
  const d = new Date(Date.now() + n * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const hace = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

const t = (id: string, x: Partial<Tarea> & Pick<Tarea, "titulo">): Tarea => ({
  id, detalle: null, cliente: null, estado: "pendiente", prioridad: "normal", responsable: null,
  fecha_limite: null, creado_por: "Holman", hecho_at: null, created_at: hace(5), updated_at: hace(1), ...x,
});

export const TAREAS_MOCK: TareasData = {
  equipo: [{ email: "sol@ejemplo.com", nombre: "Sol", created_at: hace(1) }],
  tareas: [
    t("a1", { cliente: "Arelis Visión", titulo: "Pasar la página de inicio de WordPress a código", responsable: "Holman", estado: "en_curso", fecha_limite: dia(2), prioridad: "alta", detalle: "El contenido ya está bajado. Falta montar inicio, servicios y contacto." }),
    t("a2", { cliente: "Arelis Visión", titulo: "Conectar el formulario de contacto a DelegaWork", responsable: "Holman", fecha_limite: dia(5) }),
    t("a3", { cliente: "Arelis Visión", titulo: "Pedirle fotos nuevas del equipo", responsable: "Sol", fecha_limite: dia(-1), prioridad: "alta" }),
    t("a4", { cliente: "Arelis Visión", titulo: "Configurar a Sofía con sus preguntas frecuentes", responsable: "Sol", estado: "revision", fecha_limite: dia(3) }),
    t("a5", { cliente: "Arelis Visión", titulo: "Cobro del primer mes", responsable: "Holman", estado: "hecho", hecho_at: hace(3) }),
    t("i1", { cliente: "Ida Ríos", titulo: "Manual de marca, versión 2 con sus notas", responsable: "Holman", estado: "revision", fecha_limite: dia(1) }),
    t("i2", { cliente: "Ida Ríos", titulo: "Plantillas de Instagram (5 posts)", responsable: "Sol", fecha_limite: dia(9) }),
    t("g1", { cliente: "Genaro Aviles 7", titulo: "Borrador 2 del manual", responsable: "Holman", fecha_limite: dia(6), prioridad: "baja" }),
    t("g2", { cliente: "Genaro Aviles 7", titulo: "Logo final en vector", responsable: "Holman", estado: "hecho", hecho_at: hace(6) }),
    t("x1", { titulo: "Grabar el podcast con Ingrid", responsable: "Holman", fecha_limite: dia(4) }),
    t("x2", { titulo: "Lista de prospectos para enero", responsable: "Sol", estado: "en_curso" }),
  ],
  notas: [
    { id: "n1", tarea_id: "a1", texto: "Ya quedó el encabezado. Mañana sigo con servicios.", autor: "Holman", created_at: hace(1) },
    { id: "n2", tarea_id: "a3", texto: "Le escribí el martes, dice que esta semana las manda.", autor: "Sol", created_at: hace(2) },
  ],
};
