import { leerCampana } from "@/lib/campana";
import { leerReferido } from "@/lib/referido";
import { getSupabase } from "@/lib/supabase";

/**
 * ECOS Academy, en «Próximamente». Cuando Holman defina las certificaciones se
 * agregan aquí. Son PRIVADAS de Holman Global Group LLC: en la página nunca van
 * las palabras acreditado, oficial, título, universitario, licencia ni ICF.
 */

/** Las áreas en las que se está trabajando, sin prometer programas ni fechas. */
export const AREAS = ["Ventas", "Oratoria", "Marketing digital"] as const;

export type DatosLista = { nombre: string; email: string; whatsapp: string };

/** Anota a la persona en la lista de aviso. Devuelve `true` si ya estaba. */
export async function unirseListaAcademy(d: DatosLista): Promise<boolean> {
  const { error } = await getSupabase()
    .from("hgg_academy_lista")
    .insert({
      nombre: d.nombre.trim(),
      email: d.email.trim().toLowerCase(),
      whatsapp: d.whatsapp.trim(),
      ref: leerReferido(),
      campana: leerCampana(),
    });
  if (!error) return false;
  if (error.code === "23505") return true;
  throw new Error("No pudimos anotarte. Intenta de nuevo en un momento.");
}
