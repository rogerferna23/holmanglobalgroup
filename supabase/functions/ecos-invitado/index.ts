// ecos-invitado — registro a la masterclass abierta (el lead magnet del sitio).
//
// Acciones (POST, cuerpo JSON con «accion»), públicas:
//   · proxima    { session_id? } → la masterclass abierta a invitados: la pedida
//                o, sin id, la próxima que venga
//   · registrar  { session_id?, nombre, email, whatsapp, by?, zona? }
//                → guarda su lugar (ligado al miembro que lo invitó, si trae
//                  su código) y, desde el 2 dic 2026, lo deja DENTRO de ECOS en
//                  el plan Básico: si el correo no tiene cuenta, se la crea sin
//                  contraseña (user_metadata.plan = 'basico' → ecos_inscribir le
//                  guarda la prueba VIP sin arrancarla). Le manda la
//                  confirmación con el botón para entrar a su panel y la
//                  invitación de calendario. Si ya estaba registrado, no
//                  duplica nada.
//
// Los avisos de después (día antes, 1 hora antes, en punto con el Zoom) los
// manda ecos-clases. Aquí NUNCA va el enlace de Zoom.
//
// Cada registro nuevo le avisa a Holman por correo (nombre, WhatsApp, quién lo
// invitó y cuántos van). Va al correo de avisos de la agenda
// (hgg_agenda_ajustes.correo_avisos) o a MASTERCLASS_AVISO_A si está puesto.
//
// Variables: RESEND_API_KEY, SITE_URL, ALLOWED_ORIGINS (+ las de Supabase).
//            MASTERCLASS_REMITENTE y MASTERCLASS_AVISO_A (opcionales).
// Verify JWT: NO (la usan visitantes sin cuenta).

import { adminClient, env, json, preflight } from "../_shared/ecos.ts";
import { faltaColumnaCampana, limpiarCampana } from "../_shared/campana.ts";

const db = adminClient();
const MIAMI = "America/New_York";

type Clase = { id: string; title: string; starts_at: string; teacher: string | null; description: string | null };

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function zonaValida(tz: unknown): string | null {
  if (typeof tz !== "string" || !tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

const dia = (iso: string, tz: string) =>
  new Date(iso).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: tz });
const hora = (iso: string, tz: string) =>
  new Date(iso).toLocaleTimeString("es-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
const lugar = (tz: string) => {
  const c = tz.split("/").pop() ?? tz;
  const nombres: Record<string, string> = { Bogota: "Bogotá", Mexico_City: "Ciudad de México", New_York: "Miami" };
  return nombres[c] ?? c.replace(/_/g, " ");
};

/** La masterclass pedida, o la próxima abierta a invitados. */
async function buscar(sessionId: string): Promise<Clase | null> {
  let q = db.from("ecos_sessions").select("id, title, starts_at, teacher, description")
    .eq("published", true).eq("open_to_guests", true).gt("starts_at", new Date().toISOString());
  // Sin id es la página /masterclass: desde el plan gratis (nov 2026) también
  // hay una clase abierta por semana, así que se busca la masterclass.
  q = sessionId ? q.eq("id", sessionId) : q.eq("kind", "masterclass").order("starts_at").limit(1);
  const { data } = await q.maybeSingle();
  return (data as Clase | null) ?? null;
}

function base64(texto: string): string {
  let bin = "";
  for (const b of new TextEncoder().encode(texto)) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Invitación de calendario, sin Zoom: el enlace llega por correo a la hora. */
function ics(c: Clase): string {
  const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ini = new Date(c.starts_at).getTime();
  const linea = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Holman Global Group//Masterclass//ES", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:masterclass-${c.id}@holmanglobalgroup.com`,
    `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(ini)}`, `DTEND:${f(ini + 2 * 3_600_000)}`,
    `SUMMARY:${linea(`Masterclass: ${c.title}`)}`,
    `DESCRIPTION:${linea("Masterclass gratuita de Holman Orjuela por Zoom. El enlace para entrar te llega por correo a la hora de empezar.")}`,
    "LOCATION:Zoom (el enlace llega por correo)",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

/** Color de la masterclass del mes (igual que TEMA en src/lib/masterclass.ts). Dic 2026: vino. */
const ACENTO = { fuerte: "#7a1e2c", suave: "#f8eef0" };

function correoConfirmacion(c: Clase, primer: string, tz: string, acceso: string | null, cuentaNueva: boolean): string {
  const site = env("SITE_URL", "https://holmanglobalgroup.com");
  const suHora = tz === MIAMI
    ? `${dia(c.starts_at, MIAMI)} · <strong>${hora(c.starts_at, MIAMI)}</strong> (hora de Miami)`
    : `${dia(c.starts_at, tz)} · <strong>${hora(c.starts_at, tz)}</strong> (hora de ${esc(lugar(tz))})<br/><span style="color:#999999;font-size:13px;">${hora(c.starts_at, MIAMI)} en Miami</span>`;
  const boton = (href: string, texto: string) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;background:${ACENTO.fuerte};color:#ffffff;text-decoration:none;border-radius:999px;font-weight:bold;">${texto}</a>`;
  const club = cuentaNueva
    ? `<h2 style="margin:28px 0 8px;font-size:19px;font-weight:normal;color:#111111;">Y ya eres parte de ECOS Business Club</h2>
    <p style="margin:0 0 10px;">Con tu registro entraste gratis al <strong>plan Básico</strong> de la comunidad:</p>
    <ul style="margin:0 0 14px;padding-left:20px;">
      <li>La <strong>masterclass de cada mes</strong>, en vivo.</li>
      <li>Una <strong>clase en vivo de regalo</strong> cada mes con uno de los profesores.</li>
      <li>El <strong>grupo de WhatsApp</strong> de la comunidad, con información de valor cada semana para crecer.</li>
    </ul>
    <p style="margin:0 0 14px;padding:14px 16px;background:${ACENTO.suave};border-radius:8px;">Además tienes <strong>7 días VIP gratis guardados</strong>: todas las clases de la semana, las grabaciones, los cursos y la comunidad completa. Los empiezas desde tu panel cuando quieras: registras tu tarjeta, hoy no pagas nada y el primer cobro llega al terminar los 7 días. Si cancelas antes, no se te cobra.</p>`
    : `<p style="margin:24px 0 10px;">Esta masterclass también aparece en tu panel de ECOS.</p>`;
  const entrar = acceso
    ? `<p style="margin:18px 0 6px;">${boton(acceso, "Entrar a mi panel")}</p>
    <p style="margin:0 0 18px;font-size:13px;color:#777777;">El botón sirve una vez y durante la próxima hora. Después entras cuando quieras en <a href="${esc(site)}/panel" style="color:#777777;">holmanglobalgroup.com/panel</a> con tu correo, sin contraseña.</p>`
    : "";
  return `<div style="margin:0;padding:32px 16px;background:#f4f2ee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;color:#333333;font-size:15px;line-height:1.7;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;color:${ACENTO.fuerte};text-transform:uppercase;">Masterclass gratuita</p>
    <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#111111;font-weight:normal;">${primer ? `${esc(primer)}, tu lugar` : "Tu lugar"} está reservado</h1>
    <p style="margin:0 0 20px;padding:16px 18px;background:${ACENTO.suave};border-left:3px solid ${ACENTO.fuerte};border-radius:6px;">
      <strong>${esc(c.title)}</strong><br/>
      <span style="color:#444444;">${suHora}</span><br/>
      <span style="color:#666666;">En vivo por Zoom · con Holman Orjuela</span>
    </p>
    <p><strong>Lo que te llevas:</strong></p>
    <ul style="margin:0 0 18px;padding-left:20px;">
      <li>Calma la ansiedad respirando al ritmo de la música.</li>
      <li>Suelta el estrés que se guarda en el cuerpo.</li>
      <li>Levanta tu ánimo con tu propia escalera musical.</li>
    </ul>
    <p>El día de la clase te escribo en la tarde y otra vez a la hora de empezar, <strong>con tu enlace para entrar</strong>. Adjunto va la invitación para tu calendario. Ten a mano tus audífonos: vamos a practicar con música.</p>
    ${club}
    ${entrar}
    <p>Mientras tanto, regálate unos minutos con una de mis composiciones: <a href="https://youtu.be/bBENiFwpB7I" style="color:${ACENTO.fuerte};">Sueño Consciente</a>.</p>
    <p>Nos vemos en vivo,<br/>Holman</p>
    <p style="margin:28px 0 0;font-size:12px;color:#999999;">Holman Global Group · <a href="${esc(site)}" style="color:#999999;">holmanglobalgroup.com</a><br/>Recibes este correo porque te registraste a la masterclass.</p>
  </div>
</div>`;
}

/**
 * Deja a la persona dentro de ECOS en el plan Básico. Si el correo no tiene
 * cuenta, la crea sin contraseña (el trigger de auth.users llama a
 * ecos_inscribir, que con plan = 'basico' le guarda la prueba VIP sin
 * arrancarla). Si ya tenía cuenta, no se toca su plan. En los dos casos
 * devuelve el enlace de un toque para entrar a su panel (como ecos-acceso).
 * Si algo falla, el registro a la masterclass sigue igual.
 */
async function cuentaBasico(g: { nombre: string; email: string; whatsapp: string; by: string; campana: Record<string, string> | null }):
  Promise<{ nueva: boolean; acceso: string | null }> {
  let nueva = false;
  try {
    const patron = g.email.replace(/[\\%_]/g, "\\$&");
    const { data: perfil } = await db.from("profiles").select("id").ilike("email", patron).limit(1).maybeSingle();
    if (!perfil) {
      const { error } = await db.auth.admin.createUser({
        email: g.email,
        email_confirm: true,
        user_metadata: {
          name: g.nombre,
          whatsapp: g.whatsapp,
          plan: "basico",
          origen: "masterclass",
          ...(g.by ? { ref: g.by } : {}),
          ...(g.campana ? { campana: g.campana } : {}),
        },
      });
      if (error) console.error("[ecos-invitado] crear cuenta", error.message);
      else nueva = true;
    }
    const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: g.email });
    const token = data?.properties?.hashed_token;
    if (error || !token) {
      console.error("[ecos-invitado] enlace de acceso", error);
      return { nueva, acceso: null };
    }
    const site = env("SITE_URL", "https://holmanglobalgroup.com");
    return { nueva, acceso: `${site}/ecos/entrar?acceso=${encodeURIComponent(token)}` };
  } catch (e) {
    console.error("[ecos-invitado] cuenta Básico", e);
    return { nueva, acceso: null };
  }
}

async function enviar(to: string, subject: string, html: string, adjunto?: string): Promise<string | null> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("MASTERCLASS_REMITENTE", "Holman Orjuela <holman@mkt.holmanglobalgroup.com>"),
      reply_to: env("ECOS_RESPONDER_A", "equipo@holmanglobalgroup.com"),
      to: [to],
      subject,
      html,
      ...(adjunto ? { attachments: [{ filename: "masterclass.ics", content: base64(adjunto), content_type: "text/calendar; charset=utf-8" }] } : {}),
    }),
  });
  if (res.ok) return null;
  return `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`;
}

/** El aviso a Holman de cada registro nuevo. Si falla, el registro sigue igual. */
async function avisarAHolman(c: Clase, g: { nombre: string; email: string; whatsapp: string | null; invitedBy: string | null; campana: string | null }) {
  let destino = Deno.env.get("MASTERCLASS_AVISO_A") ?? "";
  if (!destino) {
    const { data } = await db.from("hgg_agenda_ajustes").select("correo_avisos").eq("id", 1).maybeSingle();
    destino = (data as { correo_avisos?: string } | null)?.correo_avisos ?? "equipo@holmanglobalgroup.com";
  }
  let quien = "";
  if (g.invitedBy) {
    const { data } = await db.from("ecos_members").select("name").eq("id", g.invitedBy).maybeSingle();
    quien = (data as { name?: string } | null)?.name ?? "un miembro del club";
  }
  const { count } = await db.from("ecos_guests").select("id", { count: "exact", head: true }).eq("session_id", c.id);
  const total = count ?? 0;
  const wa = (g.whatsapp ?? "").replace(/\D/g, "");
  const origen = quien ? `Invitado por <strong>${esc(quien)}</strong>` : g.campana ? `Llegó por la campaña <strong>${esc(g.campana)}</strong>` : "Llegó directo";
  const site = env("SITE_URL", "https://holmanglobalgroup.com");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#333333;max-width:520px;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;color:#b8860b;text-transform:uppercase;">Nuevo registro · masterclass</p>
    <h1 style="margin:0 0 16px;font-size:22px;font-weight:normal;color:#111111;">${esc(g.nombre)} se registró</h1>
    <p style="margin:0 0 16px;padding:14px 16px;background:#faf7ef;border-left:3px solid #e8b923;border-radius:6px;">
      ${esc(g.email)}<br/>
      ${wa ? `<a href="https://wa.me/${wa}" style="color:#111111;">${esc(g.whatsapp)}</a> (WhatsApp)<br/>` : ""}
      ${origen}
    </p>
    <p>Ya van <strong>${total}</strong> ${total === 1 ? "persona registrada" : "personas registradas"} a «${esc(c.title)}» (${dia(c.starts_at, MIAMI)}).</p>
    <p style="font-size:13px;color:#999999;">La lista completa está en la Torre → ECOS → Clases. <a href="${esc(site)}" style="color:#999999;">holmanglobalgroup.com</a></p>
  </div>`;
  const e = await enviar(destino, `Nuevo registro a la masterclass: ${g.nombre} (van ${total})`, html);
  if (e) console.error("[ecos-invitado] aviso a Holman", e);
}

async function registrar(req: Request, cuerpo: Record<string, unknown>) {
  const nombre = String(cuerpo.nombre ?? "").trim().slice(0, 120);
  const email = String(cuerpo.email ?? "").trim().toLowerCase().slice(0, 200);
  const whatsapp = String(cuerpo.whatsapp ?? "").trim().slice(0, 40) || null;
  const zona = zonaValida(cuerpo.zona) ?? MIAMI;
  if (nombre.length < 2) return json(req, { error: "Escribe tu nombre." }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(req, { error: "Revisa tu correo." }, 400);
  if (!whatsapp || whatsapp.replace(/\D/g, "").length < 8) {
    return json(req, { error: "Escribe tu WhatsApp con el código de país, por ejemplo +57 300 000 0000." }, 400);
  }

  const clase = await buscar(String(cuerpo.session_id ?? ""));
  if (!clase) return json(req, { error: "Esta masterclass ya no está abierta." }, 404);

  let invitedBy: string | null = null;
  const by = String(cuerpo.by ?? "").trim().toUpperCase().slice(0, 40);
  if (by) {
    const { data } = await db.rpc("ecos_resolve_referral", { code: by });
    invitedBy = (data as string | null) ?? null;
  }

  const { data: previo } = await db.from("ecos_guests").select("id")
    .eq("session_id", clase.id).eq("email", email).maybeSingle();
  // Ya registrado: no se reenvía el correo. Si no, cualquiera podría mandar
  // correos sin límite a cualquier dirección y gastar el cupo diario de Resend.
  if (previo) {
    return json(req, { ok: true, ya_estaba: true, clase: { id: clase.id, title: clase.title, starts_at: clase.starts_at } });
  }
  // Freno contra bots: más de 40 registros nuevos en 10 minutos no es gente.
  const { count: recientes } = await db.from("ecos_guests").select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());
  if ((recientes ?? 0) > 40) {
    return json(req, { error: "Hay muchos registros en este momento. Intenta de nuevo en unos minutos." }, 429);
  }
  const fila = { session_id: clase.id, name: nombre, email, whatsapp, invited_by: invitedBy, zona };
  // La campaña por la que llegó (tablero de /torre). Si la columna aún no
  // existe, el registro se guarda igual sin ese dato.
  const campana = limpiarCampana(cuerpo.campana);
  let { error } = await db.from("ecos_guests").insert(campana ? { ...fila, campana } : fila);
  if (error && campana && faltaColumnaCampana(error)) {
    ({ error } = await db.from("ecos_guests").insert(fila));
  }
  // Dos clics seguidos: el índice único frena el segundo, y ese no reenvía.
  const repetido = error?.code === "23505";
  if (error && !repetido) throw error;

  let cuenta: { nueva: boolean; acceso: string | null } = { nueva: false, acceso: null };
  if (!repetido) {
    cuenta = await cuentaBasico({ nombre, email, whatsapp, by, campana });
    const primer = nombre.split(/\s+/)[0] ?? "";
    const e = await enviar(email, `Tu lugar en la masterclass: ${clase.title}`, correoConfirmacion(clase, primer, zona, cuenta.acceso, cuenta.nueva), ics(clase));
    if (e) console.error("[ecos-invitado] confirmación", e);
    await aListas(email, nombre).catch((err) => console.error("[ecos-invitado] listas de Resend", err));
    await avisarAHolman(clase, { nombre, email, whatsapp, invitedBy, campana: campana ? (campana.utm_source ?? campana.utm_campaign ?? null) : null })
      .catch((err) => console.error("[ecos-invitado] aviso a Holman", err));
  }
  return json(req, {
    ok: true, ya_estaba: repetido, cuenta_nueva: cuenta.nueva,
    clase: { id: clase.id, title: clase.title, starts_at: clase.starts_at },
  });
}

/**
 * Suma a quien se registra a las listas de Resend: General (Bitácora del
 * Elefante, podcast) y Masterclass. El formulario promete «sin spam, te puedes
 * dar de baja cuando quieras»: quien ya se dio de baja no se vuelve a suscribir.
 */
async function aListas(email: string, nombre: string): Promise<void> {
  const clave = Deno.env.get("RESEND_MARKETING_KEY");
  if (!clave) return;
  const { data: bloq } = await db.from("hgg_correos_bloqueados").select("email").eq("email", email).maybeSingle();
  if (bloq) return;
  const api = async (metodo: string, ruta: string, cuerpo?: unknown) => {
    const res = await fetch(`https://api.resend.com${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json", "User-Agent": "hgg-masterclass/1.0" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const texto = await res.text();
    return { ok: res.ok, status: res.status, data: texto ? JSON.parse(texto) : null };
  };
  const segs = await api("GET", "/segments?limit=100");
  const lista = (segs.data?.data ?? []) as { id: string; name: string }[];
  const ids = ["general", "masterclass"]
    .map((n) => lista.find((x) => x.name.trim().toLowerCase() === n)?.id)
    .filter((x): x is string => !!x);
  if (!ids.length) return;
  const first = nombre.trim().split(/\s+/)[0] || undefined;
  const nuevo = await api("POST", "/contacts", { email, first_name: first, unsubscribed: false, segments: ids.map((id) => ({ id })) });
  if (nuevo.ok) return;
  // Ya existía: solo se suma a las listas (su baja, si la tiene, se respeta).
  for (const id of ids) await api("POST", `/contacts/${encodeURIComponent(email)}/segments/${id}`);
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    switch (cuerpo.accion) {
      case "proxima": return json(req, { clase: await buscar(String(cuerpo.session_id ?? "")) });
      case "registrar": return await registrar(req, cuerpo);
      default: return json(req, { error: "Acción no válida." }, 400);
    }
  } catch (e) {
    console.error("[ecos-invitado]", e);
    return json(req, { error: "Algo falló de nuestro lado. Intenta de nuevo en un momento." }, 500);
  }
});
