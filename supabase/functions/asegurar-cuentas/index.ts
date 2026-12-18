// asegurar-cuentas — que nadie registre antes un correo al que ya le dimos algo.
//
// Varias puertas del sitio se abren por correo: el programa de un cliente
// (hgg_programas.email), el equipo de redes (hgg_programa_equipo.email), el
// tablero de pendientes (hgg_tablero_equipo.email) y «Mi agenda» del equipo
// (hgg_agenda_anfitriones.correo_panel). Como el registro no pide confirmar el
// correo, si ese correo aún no tenía cuenta, otra persona podría crearla
// primero con su propia contraseña y ver lo que no es suyo.
//
// Por eso, cada vez que se guarda uno de esos correos, un trigger de la base
// (migración 20261218_hgg_asegurar_cuentas.sql) llama aquí por pg_net, y esta
// función le crea la cuenta sin contraseña si no la tiene, como hace
// ecos-invitado con la masterclass. La persona entra después con su enlace de
// un toque (ecos-acceso); nadie más puede registrar ese correo.
//
// POST { emails: string[], origen?: string } con cabecera x-ecos-cron (el
// secreto de las tareas, ecos_privado) o JWT de un admin.
//
// Variables: las de Supabase. Verify JWT: NO (la llama la base con el secreto).

import { adminClient, json, preflight } from "../_shared/ecos.ts";

const db = adminClient();
const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ORIGENES = ["programa", "equipo-redes", "tablero", "agenda", "torre"];

async function secretoValido(cabecera: string | null): Promise<boolean> {
  const recibido = (cabecera ?? "").trim();
  if (!recibido) return false;
  const deEnv = (Deno.env.get("ECOS_CRON_SECRET") ?? "").trim();
  if (deEnv && recibido === deEnv) return true;
  const { data } = await db.from("ecos_privado").select("value").eq("key", "cron_secret").maybeSingle();
  return !!data?.value && recibido === String(data.value).trim();
}

async function esAdmin(req: Request): Promise<boolean> {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) return false;
  const { data } = await db.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
  return ["super", "admin"].includes(String(data?.role ?? ""));
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  if (!(await secretoValido(req.headers.get("x-ecos-cron"))) && !(await esAdmin(req))) {
    return json(req, { error: "No autorizado" }, 401);
  }

  const cuerpo = (await req.json().catch(() => ({}))) as { emails?: unknown; origen?: unknown };
  const origen = ORIGENES.includes(String(cuerpo.origen)) ? String(cuerpo.origen) : "torre";
  const lista = Array.isArray(cuerpo.emails) ? cuerpo.emails : [];
  const emails = [...new Set(lista.map((e) => String(e ?? "").trim().toLowerCase()).filter((e) => CORREO.test(e) && e.length <= 200))]
    .slice(0, 50);

  const creadas: string[] = [];
  for (const email of emails) {
    const patron = email.replace(/[\\%_]/g, "\\$&");
    const { data: perfil } = await db.from("profiles").select("id").ilike("email", patron).limit(1).maybeSingle();
    if (perfil) continue;
    const { error } = await db.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { plan: "basico", origen: `asignacion-${origen}` },
    });
    // «ya existe» (cuenta sin perfil) no es un error para nosotros: el correo ya está tomado por su dueño.
    if (error && !/already|registered|exists/i.test(error.message)) {
      console.error("[asegurar-cuentas] crear", email.replace(/^(.).*@/, "$1***@"), error.message);
    } else if (!error) {
      creadas.push(email);
    }
  }
  return json(req, { ok: true, revisados: emails.length, creadas: creadas.length });
});
