import { getSupabase } from "@/lib/supabase";
import type { Campana } from "@/lib/campana";

/**
 * La masterclass abierta: el lead magnet del sitio. La página pública
 * `/masterclass` (y el enlace de invitado de los miembros, `/ecos/invitado`)
 * registran por la función `ecos-invitado`, que manda la confirmación. Los
 * avisos de después los manda `ecos-clases`.
 */

export type Masterclass = {
  id: string;
  title: string;
  starts_at: string;
  teacher: string | null;
  description: string | null;
};

/**
 * Lo que se lleva quien asiste a la masterclass de este mes. Va igual en la
 * página, en el correo de confirmación (`ecos-invitado`) y en los flyers.
 * 4 dic 2026: «Música que sana» (temario en docs/masterclass/2026-12-04-musica/).
 */
export const APRENDES = [
  "Calma la ansiedad respirando al ritmo de la música.",
  "Suelta el estrés que se guarda en el cuerpo.",
  "Levanta tu ánimo con tu propia escalera musical.",
];

/** Color de acento de la masterclass de este mes (clase `tema-<nombre>` en src/styles/masterclass.css). */
export const TEMA = "vino";

/** El recurso para ir calentando motores mientras llega el día (página y correo). */
export const MIENTRAS = {
  texto: "Mientras tanto: escucha Sueño Consciente",
  url: "https://youtu.be/bBENiFwpB7I",
};

async function llamar<T>(accion: string, datos: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await getSupabase().functions.invoke("ecos-invitado", { body: { accion, ...datos } });
  if (error) {
    let msg = "No pudimos conectar. Intenta de nuevo en un momento.";
    try {
      const ctx = (error as { context?: Response }).context;
      const body = ctx ? await ctx.json() : null;
      if (body?.error) msg = body.error;
    } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

/** La masterclass pedida o, sin id, la próxima abierta a invitados. null si no hay. */
export async function proximaMasterclass(sessionId = ""): Promise<Masterclass | null> {
  const r = await llamar<{ clase: Masterclass | null }>("proxima", { session_id: sessionId });
  return r.clase;
}

export async function registrarMasterclass(datos: {
  session_id: string; nombre: string; email: string; whatsapp: string; by: string; zona: string;
  campana?: Campana | null;
}): Promise<{ ya_estaba: boolean; cuenta_nueva?: boolean }> {
  return await llamar("registrar", datos);
}
