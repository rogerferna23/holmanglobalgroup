// academy-aviso — le avisa a Holman por correo cuando alguien se anota en /academy.
//
// La llama la base (trigger hgg_academy_lista_avisar, migración
// 20261225_hgg_academy_aviso.sql) con el id de la fila y la cabecera
// x-ecos-cron. Los datos se leen de la tabla, nunca del cuerpo. Cada persona se
// avisa una sola vez (avisado_en); si Resend falla, la marca se quita.
//
// POST { id }. Va al correo de avisos de la agenda
// (hgg_agenda_ajustes.correo_avisos), igual que los registros de la masterclass.
//
// Variables: RESEND_API_KEY, SITE_URL (+ las de Supabase).
// Verify JWT: SÍ (la base manda la llave pública del sitio y además el secreto).

import { adminClient, env, json, preflight } from "../_shared/ecos.ts";

const db = adminClient();
/** Más de esto en una hora no es gente: la lista los guarda, pero no llena el correo. */
const TOPE_POR_HORA = 30;

type Fila = {
  id: string; nombre: string; email: string; whatsapp: string;
  ref: string | null; campana: Record<string, unknown> | null;
};

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function secretoValido(cabecera: string | null): Promise<boolean> {
  const recibido = (cabecera ?? "").trim();
  if (!recibido) return false;
  const deEnv = (Deno.env.get("ECOS_CRON_SECRET") ?? "").trim();
  if (deEnv && recibido === deEnv) return true;
  const { data } = await db.from("ecos_privado").select("value").eq("key", "cron_secret").maybeSingle();
  return !!data?.value && recibido === String(data.value).trim();
}

/** De dónde llegó: quién la invitó, la campaña o directo. */
async function origen(f: Fila): Promise<string> {
  if (f.ref) {
    const { data: miembro } = await db.rpc("ecos_resolve_referral", { code: f.ref });
    if (miembro) {
      const { data } = await db.from("ecos_members").select("name").eq("id", miembro).maybeSingle();
      return `Por el enlace de <strong>${esc((data as { name?: string } | null)?.name ?? f.ref)}</strong>`;
    }
    return `Por el enlace con código <strong>${esc(f.ref)}</strong>`;
  }
  const fuente = f.campana?.utm_source ?? f.campana?.utm_campaign;
  return fuente ? `Llegó por la campaña <strong>${esc(fuente)}</strong>` : "Llegó directo";
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  if (!(await secretoValido(req.headers.get("x-ecos-cron")))) return json(req, { error: "No autorizado" }, 401);

  const cuerpo = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = String(cuerpo.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json(req, { error: "Falta el id." }, 400);

  const { count: recientes } = await db.from("hgg_academy_lista").select("id", { count: "exact", head: true })
    .gte("avisado_en", new Date(Date.now() - 3_600_000).toISOString());
  if ((recientes ?? 0) >= TOPE_POR_HORA) return json(req, { ok: true, omitido: "tope por hora" });

  // Marcar y leer en un solo paso: dos llamadas a la vez no mandan dos correos.
  const { data, error } = await db.from("hgg_academy_lista")
    .update({ avisado_en: new Date().toISOString() })
    .eq("id", id).is("avisado_en", null)
    .select("id, nombre, email, whatsapp, ref, campana").maybeSingle();
  if (error) {
    console.error("[academy-aviso] leer", error.message);
    return json(req, { error: "No se pudo leer la lista." }, 500);
  }
  if (!data) return json(req, { ok: true, omitido: "ya avisado o no existe" });
  const f = data as Fila;

  try {
    const [{ data: aj }, { count }, llego] = await Promise.all([
      db.from("hgg_agenda_ajustes").select("correo_avisos").eq("id", 1).maybeSingle(),
      db.from("hgg_academy_lista").select("id", { count: "exact", head: true }),
      origen(f),
    ]);
    const destino = (aj as { correo_avisos?: string } | null)?.correo_avisos || "equipo@holmanglobalgroup.com";
    const total = count ?? 1;
    const wa = f.whatsapp.replace(/\D/g, "");
    const site = env("SITE_URL", "https://holmanglobalgroup.com");
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#333333;max-width:520px;">
    <p style="margin:0 0 6px;font-size:13px;color:#8a6508;">ECOS Academy</p>
    <h1 style="margin:0 0 16px;font-size:22px;font-weight:normal;color:#111111;">${esc(f.nombre)} se anotó en la lista</h1>
    <p style="margin:0 0 16px;padding:14px 16px;background:#faf7ef;border-radius:6px;">
      ${esc(f.email)}<br/>
      <a href="https://wa.me/${wa}" style="color:#111111;">${esc(f.whatsapp)}</a> (WhatsApp)<br/>
      ${llego}
    </p>
    <p>${total === 1 ? "Es la primera persona de la lista." : `Ya van <strong>${total}</strong> personas en la lista.`}</p>
    <p><a href="${esc(site)}/torre/ecos?ver=academy" style="color:#8a6508;">Ver la lista en la Torre</a></p>
  </div>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env("MASTERCLASS_REMITENTE", "Holman Orjuela <holman@mkt.holmanglobalgroup.com>"),
        to: [destino],
        reply_to: f.email,
        subject: `Academy: ${f.nombre.replace(/[\r\n]+/g, " ")} se anotó (van ${total})`,
        html,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return json(req, { ok: true, avisado: true });
  } catch (e) {
    console.error("[academy-aviso] enviar", e);
    await db.from("hgg_academy_lista").update({ avisado_en: null }).eq("id", id);
    return json(req, { error: "No se pudo mandar el aviso." }, 500);
  }
});
