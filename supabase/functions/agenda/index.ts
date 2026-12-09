// agenda — la agenda propia de HGG (reemplaza a DelegaMeet, oct 2026).
//
// Acciones (POST, cuerpo JSON con «accion»):
//   · horarios      { tipo, con? }                 → las horas libres de los próximos días (público);
//                   con = id de un anfitrión (/agendar?con=zack): solo sus horas.
//                   Si ese anfitrión va siempre junto a otro (`junto_a`, hoy Sol
//                   con Holman), solo las horas en que LOS DOS están libres; la
//                   cita es del otro (su Zoom) y ella va de `acompanante`.
//                   Sin «con», el turno general: solo quien tiene `en_turno`
//                   (desde dic 2026, Holman; Zack entra cuando haya campañas).
//                   individual = true (/agendar?con=sol&individual=1): solo las
//                   horas de ella, con su sala fija (su Meet).
//   · reservar      { tipo, inicio, nombre, email, whatsapp?, motivo?, zona?, ref?, campana?, con? } (público)
//                   → aparta la hora, crea la reunión de Zoom y manda los correos
//   · cancelar      { token }  (público, desde el correo)   o   { id } con JWT de admin (Torre)
//   · cambio        { token }  (público, desde el correo) → la reserva y las horas a las que se puede mover
//   · reagendar     { token, inicio } (público) → la mueve a esa hora (mismo Zoom si se puede) y avisa
//                   (si alguien intenta reservar con un correo que ya tiene cita, se le manda este enlace)
//   · zoom          { id } con JWT de admin → vuelve a intentar crear el Zoom de una cita
//   · asignar       { id, anfitrion } con JWT de admin → pasa la cita a Holman o a Zack
//                   (Zoom nuevo en la cuenta del nuevo, aviso a la persona y a él)
//   · zoom_estado   con JWT de admin → qué anfitriones tienen su Zoom conectado
//   · zoom_ecos     { session_id, duracion? } (cabecera x-ecos-cron) → crea un Zoom
//                   propio para una clase de ECOS (p. ej. la masterclass con
//                   invitados, que no debe usar el Zoom fijo del club)
//   · GET ?calendario=<AGENDA_FEED_TOKEN> → calendario .ics para suscribirse (Apple Calendar)
//   · recordatorios (tarea programada, cabecera x-ecos-cron) → aviso del día (8 a. m.
//                   de la persona, o la noche antes si la sesión es temprano) y
//                   aviso 15 min antes con el Zoom
//
// El horario lo pone cada anfitrión en SU zona (Holman en hgg_agenda_ajustes, Bogotá;
// Zack en hgg_agenda_anfitriones.zona, Buenos Aires);
// aquí se convierte a instantes reales. La persona ve las horas en la suya.
// La base impide que dos citas del mismo anfitrión se pisen (hgg_citas_sin_choque).
// La Claridad la da Holman o alguien del equipo (hgg_agenda_anfitriones): se
// ofrece toda hora en la que uno de ellos esté libre.
//
// Zoom: cada anfitrión, su propia cuenta con una app «Server-to-Server OAuth».
// Sin sus variables la reserva igual se hace (con su sala fija si la tiene);
// si no, el correo dice que el enlace llega aparte y Holman lo pega en la Torre.
//
// Variables: RESEND_API_KEY, SITE_URL, ALLOWED_ORIGINS (+ las de Supabase).
//            ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET (Holman, opcionales).
//            ZOOM_ZACK_ACCOUNT_ID, ZOOM_ZACK_CLIENT_ID, ZOOM_ZACK_CLIENT_SECRET (Zack;
//            igual para cualquier otro anfitrión, con su id en mayúsculas).
//            AGENDA_REMITENTE (opcional).
// Verify JWT: NO (la usan visitantes sin cuenta).

import { adminClient, callerFrom, env, json, preflight } from "../_shared/ecos.ts";
import { faltaColumnaCampana, limpiarCampana } from "../_shared/campana.ts";

const db = adminClient();
const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

type TipoId = "claridad" | "sesion" | "reunion";
type TipoCfg = { nombre: string; duracion: number; bloque: number; activo: boolean };
type Ajustes = {
  zona: string;
  horario: Record<string, [string, string][]>;
  aviso_horas: number;
  dias_adelante: number;
  tipos: Record<TipoId, TipoCfg>;
  correo_avisos: string;
};
type Cita = {
  id: string; tipo: TipoId; inicio: string; fin: string; bloque_fin: string;
  nombre: string; email: string; whatsapp: string | null; zona_cliente: string | null;
  motivo: string | null; ref_code: string | null; estado: string;
  zoom_id: string | null; zoom_url: string | null; token: string;
  anfitrion: string;
  /** Quien acompaña la cita (Sol en las de Sol + Holman); null = nadie. */
  acompanante?: string | null;
  // aviso_24h = el aviso del día; aviso_1h = el de 15 minutos antes (los
  // nombres vienen de la primera versión, cuando eran 24 h y 1 h).
  aviso_24h: boolean; aviso_1h: boolean; created_at: string;
};

/** Quien da la sesión (hgg_agenda_anfitriones). Holman usa el horario de los ajustes. */
type Anfitrion = {
  id: string; nombre: string; correo: string; tipos: string[];
  horario: Record<string, [string, string][]> | null;
  zoom_fijo: string | null; orden: number; activo: boolean;
  /** La zona en la que escribe su horario (Zack: Buenos Aires); null = la de la agenda. */
  zona?: string | null;
  /** «Mis citas siempre son con él» (Sol → holman): su enlace cruza los dos horarios. */
  junto_a?: string | null;
  /** false = no entra al turno general de /agendar; solo por su enlace (?con=). */
  en_turno?: boolean | null;
};

/** La hora de quien da la sesión: su zona, o la de la agenda. */
const zonaDe = (x: Anfitrion | null | undefined, a: Ajustes) => (x?.zona && zonaValida(x.zona)) || a.zona;

const esTipo = (t: unknown): t is TipoId => t === "claridad" || t === "sesion" || t === "reunion";

/** Lo que viene de la persona va dentro de un correo HTML: se escapa. */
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

// ---------------------------------------------------------------------------
// Horas: el horario está escrito en la zona de Holman; se pasa a instantes.
// ---------------------------------------------------------------------------

/** Cuántos ms va la zona por delante de UTC en ese instante. */
function desfase(ms: number, tz: string): number {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms));
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - ms;
}

/** «2026-10-20» + «14:30» en la zona `tz` → instante (ms). */
function instante(fecha: string, hhmm: string, tz: string): number {
  const [y, m, d] = fecha.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const pared = Date.UTC(y, m - 1, d, h, mi);
  let ms = pared - desfase(pared, tz);
  ms = pared - desfase(ms, tz); // segunda pasada por si cambia la hora ese día
  return ms;
}

/** Fecha «YYYY-MM-DD» y día de la semana ISO de un instante en una zona. */
function fechaEn(ms: number, tz: string): { fecha: string; dow: number } {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).formatToParts(new Date(ms));
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const dias: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return { fecha: `${v("year")}-${v("month")}-${v("day")}`, dow: dias[v("weekday")] ?? 0 };
}

async function ajustes(): Promise<Ajustes> {
  const { data, error } = await db.from("hgg_agenda_ajustes").select("*").eq("id", 1).single();
  if (error) throw error;
  return data as Ajustes;
}

/**
 * Los anfitriones activos, por orden de preferencia. Si la migración del
 * equipo aún no corrió, Holman solo, como antes.
 */
async function anfitriones(a: Ajustes): Promise<Anfitrion[]> {
  const { data, error } = await db.from("hgg_agenda_anfitriones").select("*").eq("activo", true).order("orden");
  if (error || !data?.length) {
    return [{ id: "holman", nombre: "Holman", correo: a.correo_avisos, tipos: ["claridad", "sesion", "reunion"], horario: null, zoom_fijo: null, orden: 1, activo: true }];
  }
  return data as Anfitrion[];
}

async function anfitrion(id: string, a: Ajustes): Promise<Anfitrion | null> {
  const { data } = await db.from("hgg_agenda_anfitriones").select("*").eq("id", id).maybeSingle();
  if (data) return data as Anfitrion;
  return id === "holman" ? (await anfitriones(a)).find((x) => x.id === "holman") ?? null : null;
}

const horarioDe = (x: Anfitrion, a: Ajustes) => x.horario ?? a.horario;

/**
 * Las horas de inicio libres para un tipo, de ahora a `dias_adelante`, y
 * quién está libre en cada una (en orden de preferencia). Una hora se ofrece
 * si al menos un anfitrión que atiende ese tipo la tiene libre.
 */
async function huecos(
  a: Ajustes, tipo: TipoId, opc: { ahora?: number; solo?: string; sinCita?: string; individual?: boolean } = {},
): Promise<Map<number, string[]>> {
  const ahora = opc.ahora ?? Date.now();
  const salida = new Map<number, string[]>();
  const cfg = a.tipos[tipo];
  if (!cfg?.activo) return salida;
  const todos = await anfitriones(a);
  // «individual»: quien va junto a otro, pero esta vez sola (Sol con su Meet).
  const par = opc.individual ? undefined : pareja(todos, tipo, opc.solo);
  // Cita conjunta: los dos horarios; si no, quien pidieron o todos los que se
  // ofrecen solos (quien va siempre junto a otro no da citas por su cuenta).
  const equipo = par === null
    ? []
    : par
      ? [par.da, par.acompana]
      : todos.filter((x) => x.tipos.includes(tipo) && (opc.solo ? x.id === opc.solo : !x.junto_a && x.en_turno !== false));
  if (!equipo.length) return salida;
  const bloque = Math.max(15, Number(cfg.bloque) || 60) * MIN;
  const desde = ahora + Math.max(0, a.aviso_horas) * HORA;
  const hasta = ahora + a.dias_adelante * DIA;

  const citasEn = (cols: string) => db.from("hgg_citas").select(cols).neq("estado", "cancelada")
    .lt("inicio", new Date(hasta + DIA).toISOString()).gt("bloque_fin", new Date(ahora).toISOString());
  const [citasR, { data: bloqueos }] = await Promise.all([
    citasEn("id, inicio, bloque_fin, anfitrion, acompanante"),
    db.from("hgg_agenda_bloqueos").select("*")
      .lt("desde", new Date(hasta + DIA).toISOString()).gt("hasta", new Date(ahora).toISOString()),
  ]);
  // Sin la migración de citas conjuntas no existe `acompanante`: se lee sin ella.
  const citas = citasR.error ? (await citasEn("id, inicio, bloque_fin, anfitrion")).data : citasR.data;
  type Ocupa = { i: number; f: number; de: string | null };
  type CitaOcupa = { id: string; inicio: string; bloque_fin: string; anfitrion?: string; acompanante?: string | null };
  const ocupado: Ocupa[] = [
    ...((citas ?? []) as unknown as CitaOcupa[]).filter((c) => c.id !== opc.sinCita)
      .flatMap((c) => [c.anfitrion ?? "holman", ...(c.acompanante ? [c.acompanante] : [])]
        .map((de) => ({ i: Date.parse(c.inicio), f: Date.parse(c.bloque_fin), de }))),
    ...(bloqueos ?? []).map((b: { desde: string; hasta: string; anfitrion?: string | null }) =>
      ({ i: Date.parse(b.desde), f: Date.parse(b.hasta), de: b.anfitrion ?? null })),
  ];
  const choca = (quien: string, i: number, f: number) =>
    ocupado.some((o) => (o.de === null || o.de === quien) && i < o.f && f > o.i);

  const porQuien = new Map<string, Set<number>>();
  for (const x of equipo) {
    const suyas = new Set<number>();
    porQuien.set(x.id, suyas);
    const horario = horarioDe(x, a);
    // Cada uno escribe su horario en su hora: Holman en Bogotá, Zack en Buenos Aires.
    const tz = zonaDe(x, a);
    const vistos = new Set<string>();
    for (let t = ahora; t <= hasta + DIA; t += DIA) {
      const { fecha, dow } = fechaEn(t, tz);
      if (vistos.has(fecha)) continue;
      vistos.add(fecha);
      for (const [ini, fin] of horario[String(dow)] ?? []) {
        const tramoFin = instante(fecha, fin, tz);
        for (let s = instante(fecha, ini, tz); s + bloque <= tramoFin; s += bloque) {
          if (s < desde || s > hasta || choca(x.id, s, s + bloque)) continue;
          if (!par) salida.set(s, [...(salida.get(s) ?? []), x.id]);
          suyas.add(s);
        }
      }
    }
  }
  // Conjunta: solo las horas libres de los dos, y la cita es de quien da.
  if (par) {
    const deAcomp = porQuien.get(par.acompana.id) ?? new Set<number>();
    for (const s of porQuien.get(par.da.id) ?? []) if (deAcomp.has(s)) salida.set(s, [par.da.id]);
  }
  return salida;
}

/**
 * «?con=sol»: si ese anfitrión va siempre junto a otro, la cita es de los dos
 * (da = el de la cuenta de Zoom, acompana = quien pidió). undefined = no es
 * conjunta; null = es conjunta pero el otro no está activo para ese tipo (no
 * se ofrece nada: nunca una cita «con Sol y Holman» sin Holman).
 */
function pareja(
  todos: Anfitrion[], tipo: TipoId, solo?: string,
): { da: Anfitrion; acompana: Anfitrion } | null | undefined {
  const acompana = solo ? todos.find((x) => x.id === solo) : undefined;
  if (!acompana?.junto_a) return undefined;
  const da = todos.find((x) => x.id === acompana.junto_a && x.tipos.includes(tipo));
  return da ? { da, acompana } : null;
}

async function libres(a: Ajustes, tipo: TipoId, solo?: string, individual = false): Promise<number[]> {
  return [...(await huecos(a, tipo, { solo, individual })).keys()].sort((x, y) => x - y);
}

/**
 * Las horas a las que se puede mover una cita que ya existe: conjunta, con
 * los dos; individual de quien va junto a otro (Sol con su Meet), solo con
 * ella; si no, el turno de todos, como siempre.
 */
async function anfitrionDeCita(a: Ajustes, c: Cita): Promise<{ solo?: string; individual?: boolean }> {
  if (c.acompanante) return { solo: c.acompanante };
  const anf = c.anfitrion && c.anfitrion !== "holman" ? await anfitrion(c.anfitrion, a) : null;
  if (anf?.junto_a) return { solo: anf.id, individual: true };
  // Quien no está en el turno general (Zack fuera de campañas): se mueve con él.
  return anf && anf.en_turno === false ? { solo: anf.id } : {};
}

/** «Google Meet» o «Zoom», según el enlace de la cita. */
const sala = (url?: string | null) =>
  url && /meet\.google\.com/i.test(url) ? "Google Meet"
    : url && /\bzoho\./i.test(url) ? "Zoho Meeting"
      : "Zoom";

/** «?con=zack»: el enlace de ventas de un anfitrión muestra solo sus horas. */
function conQuienPide(cuerpo: Record<string, unknown>): string | undefined {
  const con = String(cuerpo.con ?? "").trim().toLowerCase();
  return /^[a-z0-9-]{2,32}$/.test(con) ? con : undefined;
}

// ---------------------------------------------------------------------------
// Zoom (Server-to-Server OAuth)
// ---------------------------------------------------------------------------

/**
 * Cada anfitrión tiene su propia cuenta de Zoom con una app Server-to-Server
 * OAuth. Holman usa ZOOM_ACCOUNT_ID/ZOOM_CLIENT_ID/ZOOM_CLIENT_SECRET; los
 * demás, los mismos con su id: ZOOM_ZACK_ACCOUNT_ID, etc.
 */
type ZoomCred = { account: string; client: string; secret: string };

function zoomCred(anfitrionId = "holman"): ZoomCred | null {
  const pre = anfitrionId === "holman" ? "ZOOM_" : `ZOOM_${anfitrionId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_`;
  const account = Deno.env.get(`${pre}ACCOUNT_ID`);
  const client = Deno.env.get(`${pre}CLIENT_ID`);
  const secret = Deno.env.get(`${pre}CLIENT_SECRET`);
  return account && client && secret ? { account, client, secret } : null;
}

const zoomListo = () => !!zoomCred("holman");

async function zoomToken(cred: ZoomCred | null = zoomCred("holman")): Promise<string> {
  if (!cred) throw new Error("Zoom sin conectar");
  const res = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(cred.account)}`,
    { method: "POST", headers: { Authorization: `Basic ${btoa(`${cred.client}:${cred.secret}`)}` } },
  );
  if (!res.ok) throw new Error(`Zoom token ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).access_token as string;
}

/**
 * El Zoom de una cita, en la cuenta de quien la da. Sin sus secrets, su sala
 * fija (sin id: no se borra); sin nada, null y Holman lo pega en la Torre.
 * Nunca se usa la cuenta de otro: dos citas a la misma hora no deben chocar.
 */
async function crearZoom(c: Cita, a: Ajustes, anf?: Anfitrion | null): Promise<{ id: string | null; url: string } | null> {
  const quien = anf?.id ?? c.anfitrion ?? "holman";
  const cred = zoomCred(quien);
  if (!cred) return anf?.zoom_fijo ? { id: null, url: anf.zoom_fijo } : null;
  const cfg = a.tipos[c.tipo];
  const res = await fetch("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: { Authorization: `Bearer ${await zoomToken(cred)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: `${cfg?.nombre ?? "Sesión"} · ${c.nombre}`,
      type: 2,
      start_time: new Date(c.inicio).toISOString().replace(/\.\d{3}Z$/, "Z"),
      duration: Math.round((Date.parse(c.fin) - Date.parse(c.inicio)) / MIN),
      timezone: zonaDe(anf, a),
      agenda: c.motivo ?? undefined,
      settings: { join_before_host: false, waiting_room: true, mute_upon_entry: false },
    }),
  });
  if (!res.ok) throw new Error(`Zoom ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const m = await res.json();
  return { id: String(m.id), url: String(m.join_url) };
}

/** Borra la reunión en la cuenta de quien la tenía. */
async function borrarZoom(id: string | null, anfitrionId = "holman"): Promise<void> {
  const cred = zoomCred(anfitrionId);
  if (!id || !cred) return;
  const res = await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await zoomToken(cred)}` },
  });
  if (!res.ok && res.status !== 404) console.error("[agenda] borrar zoom", res.status, await res.text());
}

// ---------------------------------------------------------------------------
// Correos
// ---------------------------------------------------------------------------

const SITE = () => env("SITE_URL", "https://holmanglobalgroup.com");

/** Texto UTF-8 → base64 (los adjuntos de Resend van así). */
function base64(texto: string): string {
  let bin = "";
  for (const b of new TextEncoder().encode(texto)) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function enviar(
  to: string, subject: string, html: string, ics?: string, replyTo?: string,
): Promise<string | null> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("AGENDA_REMITENTE", "Holman Global Group <agenda@mkt.holmanglobalgroup.com>"),
      reply_to: replyTo ?? env("ECOS_RESPONDER_A", "equipo@holmanglobalgroup.com"),
      to: [to],
      subject,
      html,
      attachments: ics
        ? [{ filename: "sesion.ics", content: base64(ics), content_type: "text/calendar; charset=utf-8; method=REQUEST" }]
        : undefined,
    }),
  });
  if (res.ok) return null;
  return `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`;
}

function marco(contenido: string): string {
  return `<div style="margin:0;padding:32px 16px;background:#f4f2ee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;color:#333333;font-size:15px;line-height:1.7;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;color:#b8860b;text-transform:uppercase;">Holman Global Group</p>
    ${contenido}
    <p style="margin:28px 0 0;font-size:12px;color:#999999;">Holman Global Group · holmanglobalgroup.com</p>
  </div>
</div>`;
}

const boton = (href: string, texto: string) =>
  `<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;background:#e8b923;color:#111111;text-decoration:none;border-radius:999px;font-weight:bold;">${esc(texto)}</a>`;

/** «martes 20 de octubre · 3:00 p. m.» en una zona. */
function cuando(iso: string, tz: string): string {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: tz });
  const hora = d.toLocaleTimeString("es-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  return `${dia} · ${hora}`;
}

const CIUDADES: Record<string, string> = {
  Bogota: "Bogotá", Mexico_City: "Ciudad de México", New_York: "Nueva York", Los_Angeles: "Los Ángeles",
  Sao_Paulo: "São Paulo", Buenos_Aires: "Buenos Aires", Santo_Domingo: "Santo Domingo", Panama: "Panamá",
  Asuncion: "Asunción", Canary: "Canarias", London: "Londres", Lisbon: "Lisboa",
};

/** «Bogotá», «Madrid»… a partir de la zona, para decir de dónde es la hora. */
function lugar(tz: string): string {
  const c = tz.split("/").pop() ?? tz;
  return CIUDADES[c] ?? c.replace(/_/g, " ");
}

function bloqueSesion(c: Cita, a: Ajustes, tz: string): string {
  const cfg = a.tipos[c.tipo];
  const duracion = Math.round((Date.parse(c.fin) - Date.parse(c.inicio)) / MIN);
  const otra = tz !== a.zona ? `<br/><span style="color:#999999;font-size:13px;">${esc(cuando(c.inicio, a.zona))} en ${esc(lugar(a.zona))}</span>` : "";
  return `<p style="margin:0 0 20px;padding:16px 18px;background:#faf7ef;border-left:3px solid #e8b923;border-radius:6px;">
      <strong>${esc(cfg?.nombre ?? "Sesión")}</strong> · ${duracion} minutos por ${sala(c.zoom_url)}<br/>
      <span style="color:#444444;">${esc(cuando(c.inicio, tz))} <span style="color:#777777;">(hora de ${esc(lugar(tz))})</span></span>${otra}
    </p>`;
}

const enlaceZoom = (c: Cita) =>
  c.zoom_url
    ? `<p style="margin:24px 0 8px;">${boton(c.zoom_url, `Entrar a la sesión en ${sala(c.zoom_url)}`)}</p>
       <p style="font-size:13px;color:#777777;margin:0 0 16px;">O copia este enlace: <a href="${esc(c.zoom_url)}" style="color:#b8860b;">${esc(c.zoom_url)}</a></p>`
    : `<p>El enlace para entrar te llega en un correo aparte antes de la sesión.</p>`;

const urlCambiar = (c: Cita) => `${SITE()}/agendar/cambiar?t=${c.token}`;

const enlaceCancelar = (c: Cita) =>
  `<p style="font-size:13px;color:#777777;margin-top:24px;">¿Te surgió algo? <a href="${esc(urlCambiar(c))}" style="color:#b8860b;">Cambia la hora aquí</a> o, si lo prefieres, <a href="${esc(`${SITE()}/agendar/cancelar?t=${c.token}`)}" style="color:#b8860b;">cancela</a>.</p>`;

/**
 * Invitación de calendario: con ella la sesión entra sola a Google o Apple
 * Calendar. `secuencia` sube cuando la cita cambia de hora, para que el
 * calendario mueva el evento en vez de duplicarlo (mismo UID).
 */
function ics(c: Cita, a: Ajustes, organizador: string, secuencia = 0): string {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const linea = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const titulo = `${a.tipos[c.tipo]?.nombre ?? "Sesión"} · Holman Global Group`;
  const desc = [c.zoom_url ? `${sala(c.zoom_url)}: ${c.zoom_url}` : "El enlace para entrar llega por correo.", c.motivo ? `Tema: ${c.motivo}` : ""]
    .filter(Boolean).join("\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Holman Global Group//Agenda//ES", "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${c.id}@holmanglobalgroup.com`,
    `DTSTAMP:${f(new Date().toISOString())}`,
    `SEQUENCE:${secuencia}`,
    `DTSTART:${f(c.inicio)}`,
    `DTEND:${f(c.fin)}`,
    `SUMMARY:${linea(titulo)}`,
    `DESCRIPTION:${linea(desc)}`,
    `LOCATION:${linea(c.zoom_url ?? "Zoom")}`,
    `ORGANIZER;CN=Holman Global Group:mailto:${organizador}`,
    `ATTENDEE;CN=${linea(c.nombre)};RSVP=FALSE:mailto:${c.email}`,
    "STATUS:CONFIRMED",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

// La Sesión de Claridad la puede dar Holman o alguien de su equipo: sus correos
// hablan y firman como HGG. Las sesiones de coaching sí son con Holman.
function conQuien(tipo: string): string {
  return tipo === "claridad" ? "con Holman Global Group" : "con Holman";
}
function firma(tipo: string): string {
  return tipo === "claridad" ? "El equipo de Holman Global Group" : "Holman";
}

/** «Te acompaña Zack, del equipo…» cuando la Claridad no la da Holman. */
const quienAtiende = (anf?: Anfitrion | null, acomp?: Anfitrion | null) =>
  acomp
    ? `<p>Estarán contigo <strong>${esc(anf?.nombre ?? "Holman")}</strong> y <strong>${esc(acomp.nombre)}</strong>, de Holman Global Group.</p>`
    : anf && anf.id !== "holman"
      ? `<p>Te acompaña <strong>${esc(anf.nombre)}</strong>, del equipo de Holman Global Group.</p>`
      : "";

/** El aviso de cada cita va a quien la da, a quien acompaña y siempre a Holman. */
function destinosEquipo(a: Ajustes, anf?: Anfitrion | null, acomp?: Anfitrion | null): string[] {
  return [...new Set([anf?.correo, acomp?.correo, a.correo_avisos].filter((x): x is string => !!x).map((x) => x.trim().toLowerCase()))];
}

/** «Holman y Sol» / «Zack». */
const quienesDan = (anf?: Anfitrion | null, acomp?: Anfitrion | null) =>
  `${anf?.nombre ?? "Holman"}${acomp ? ` y ${acomp.nombre}` : ""}`;

/**
 * Agenda directa: la gente que llega por un embajador, un fundador o el enlace
 * de alguien del equipo agenda y listo, sin el paso del video de bienvenida
 * (ese es para quien llega por WhatsApp, que va con el filtro completo).
 */
const esDirecta = (c: Cita) => !!c.ref_code || !!c.acompanante;

async function correosReserva(
  c: Cita, a: Ajustes, anf?: Anfitrion | null, opc: { acomp?: Anfitrion | null; directa?: boolean } = {},
): Promise<string[]> {
  const fallos: string[] = [];
  const tz = c.zona_cliente || a.zona;
  const primer = c.nombre.trim().split(/\s+/)[0] ?? "";
  const esClaridad = c.tipo === "claridad" && !(opc.directa ?? esDirecta(c));
  const acomp = opc.acomp ?? null;
  const invitacion = ics(c, a, a.correo_avisos);

  const paraCliente = marco(`
    <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#111111;font-weight:normal;">${esc(primer)}, tu sesión quedó reservada</h1>
    ${bloqueSesion(c, a, tz)}
    ${quienAtiende(anf, acomp)}
    ${enlaceZoom(c)}
    ${esClaridad
      ? `<p>Antes de la sesión, mira el video de bienvenida: en pocos minutos Holman te cuenta cómo llegar preparado para aprovecharla al máximo.</p>
         <p style="margin:18px 0 10px;">${boton(`${SITE()}/sesion-reservada`, "Ver cómo prepararme")}</p>`
      : c.tipo === "claridad"
        ? `<p>Entra unos minutos antes con cámara y micrófono listos.</p>`
        : `<p>Llega con lo que quieras trabajar hoy. Entra unos minutos antes con cámara y micrófono listos.</p>`}
    <p>El día de la sesión te llega un recordatorio, y 15 minutos antes otro con el enlace para entrar a la mano.</p>
    <p>Nos vemos pronto,<br/>${firma(c.tipo)}</p>
    ${enlaceCancelar(c)}`);
  const e1 = await enviar(c.email, `Reservada: ${a.tipos[c.tipo]?.nombre ?? "tu sesión"} ${conQuien(c.tipo)}`, paraCliente, invitacion);
  if (e1) fallos.push(e1);

  const paraHolman = marco(`
    <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">Nueva reserva: ${esc(c.nombre)}</h1>
    ${bloqueSesion(c, a, zonaDe(anf, a))}
    <p><strong>${acomp ? "La dan" : "La da"}:</strong> ${esc(quienesDan(anf, acomp))}${acomp ? " (con el Zoom de " + esc(anf?.nombre ?? "Holman") + ")" : ""}</p>
    <p><strong>Correo:</strong> ${esc(c.email)}<br/>
       <strong>WhatsApp:</strong> ${esc(c.whatsapp || "—")}<br/>
       <strong>Su zona:</strong> ${esc(c.zona_cliente || "—")}<br/>
       ${c.ref_code ? `<strong>La trajo:</strong> código ${esc(c.ref_code)}<br/>` : ""}
       ${c.motivo ? `<strong>Qué quiere trabajar:</strong> ${esc(c.motivo)}` : ""}</p>
    ${c.zoom_url ? `<p><a href="${esc(c.zoom_url)}" style="color:#b8860b;">Enlace de ${sala(c.zoom_url)}</a></p>` : `<p style="color:#b8860b;">No se creó el Zoom: pégalo en Torre → Agenda.</p>`}
    <p style="margin:22px 0 0;">${boton(`${SITE()}/torre/agenda`, "Abrir la agenda en la Torre")}</p>`);
  for (const para of destinosEquipo(a, anf, acomp)) {
    const e2 = await enviar(para, `Nueva reserva${acomp ? ` (${quienesDan(anf, acomp)})` : ""} · ${c.nombre} · ${cuando(c.inicio, zonaDe(anf, a))}`, paraHolman, invitacion, c.email);
    if (e2) fallos.push(e2);
  }
  return fallos;
}

type Aviso = "dia" | "15min";

function correoRecordatorio(c: Cita, a: Ajustes, cual: Aviso, ahora: number): { asunto: string; html: string } {
  const tz = c.zona_cliente || a.zona;
  const primer = c.nombre.trim().split(/\s+/)[0] ?? "";
  const nombre = a.tipos[c.tipo]?.nombre ?? "tu sesión";
  if (cual === "15min") {
    return {
      asunto: `En 15 minutos: ${nombre} ${conQuien(c.tipo)}`,
      html: marco(`
        <h1 style="margin:0 0 18px;font-size:24px;color:#111111;font-weight:normal;">${esc(primer)}, en 15 minutos nos vemos</h1>
        ${bloqueSesion(c, a, tz)}
        <p>Busca un lugar tranquilo, ten a mano cámara y micrófono, y entra con este botón:</p>
        ${enlaceZoom(c)}
        <p>${c.tipo === "claridad" ? "Te esperamos" : "Te espero"},<br/>${firma(c.tipo)}</p>`),
    };
  }
  // La noche antes (sesión temprano) dice «mañana»; el mismo día, «hoy».
  const esHoy = fechaEn(ahora, tz).fecha === fechaEn(Date.parse(c.inicio), tz).fecha;
  const cuandoEs = esHoy ? "hoy" : "mañana";
  return {
    asunto: `${esHoy ? "Hoy" : "Mañana"}: ${nombre} ${conQuien(c.tipo)}`,
    html: marco(`
      <h1 style="margin:0 0 18px;font-size:24px;color:#111111;font-weight:normal;">${esc(primer)}, ${cuandoEs} es tu sesión</h1>
      ${bloqueSesion(c, a, tz)}
      ${c.tipo === "claridad" && !esDirecta(c)
        ? `<p>Si aún no lo has visto, mira el video de bienvenida: te ayuda a llegar con claridad sobre lo que quieres lograr.</p>
           <p style="margin:18px 0 10px;">${boton(`${SITE()}/sesion-reservada`, "Ver cómo prepararme")}</p>`
        : `<p>Piensa qué quieres llevarte de esta sesión: así la aprovechamos al máximo.</p>`}
      <p>15 minutos antes te llega otro correo con el enlace para entrar.</p>
      <p>Nos vemos ${cuandoEs},<br/>${firma(c.tipo)}</p>
      ${enlaceCancelar(c)}`),
  };
}

/** Hora (0–23) de un instante en una zona. */
function horaEn(ms: number, tz: string): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date(ms)));
}

/**
 * ¿Ya toca el aviso del día? A las 8 a. m. de la persona, el mismo día. Si la
 * sesión empieza antes de las 10 a. m. de su hora, sale la noche antes (desde
 * las 7 p. m.) para que no le llegue encima. Nunca a menos de 2 horas: para
 * eso está el de 15 minutos.
 */
function tocaAvisoDia(c: Cita, a: Ajustes, ahora: number): boolean {
  const tz = c.zona_cliente || a.zona;
  const inicio = Date.parse(c.inicio);
  if (inicio - ahora <= 2 * HORA) return false;
  // Quien reservó hace menos de 2 horas acaba de recibir la confirmación.
  if (ahora - Date.parse(c.created_at) < 2 * HORA) return false;
  const hoy = fechaEn(ahora, tz).fecha;
  const dia = fechaEn(inicio, tz).fecha;
  if (horaEn(inicio, tz) < 10) {
    const visperas = fechaEn(inicio - DIA, tz).fecha;
    // Si la noche antes no alcanzó (reservó tarde), sale desde las 6 a. m.
    return (hoy === visperas && horaEn(ahora, tz) >= 19) || (hoy === dia && horaEn(ahora, tz) >= 6);
  }
  return hoy === dia && horaEn(ahora, tz) >= 8;
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

async function horarios(req: Request, cuerpo: Record<string, unknown>) {
  const tipo = cuerpo.tipo;
  if (!esTipo(tipo)) return json(req, { error: "Tipo de sesión no válido." }, 400);
  const a = await ajustes();
  const cfg = a.tipos[tipo];
  const con = conQuienPide(cuerpo);
  // Un enlace de anfitrión que no existe o está apagado cae a la agenda de todos.
  const todos = await anfitriones(a);
  const anf = con ? todos.find((x) => x.id === con && x.tipos.includes(tipo)) : undefined;
  const individual = cuerpo.individual === true && !!anf?.junto_a;
  const lista = await libres(a, tipo, anf?.id, individual);
  // Sol + Holman: la página dice que la sesión es con los dos.
  const junto = anf?.junto_a && !individual ? todos.find((x) => x.id === anf.junto_a) : undefined;
  return json(req, {
    tipo: { id: tipo, nombre: cfg?.nombre, duracion: cfg?.duracion, activo: !!cfg?.activo },
    con: anf ? {
      id: anf.id, nombre: anf.nombre, ...(junto ? { junto: junto.nombre } : {}),
      ...(individual ? { individual: true, sala: sala(anf.zoom_fijo) } : {}),
    } : null,
    zonaHolman: a.zona,
    horas: lista.map((ms) => new Date(ms).toISOString()),
  });
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function reservar(req: Request, cuerpo: Record<string, unknown>) {
  const tipo = cuerpo.tipo;
  const nombre = String(cuerpo.nombre ?? "").trim().slice(0, 120);
  const email = String(cuerpo.email ?? "").trim().toLowerCase().slice(0, 200);
  const whatsapp = String(cuerpo.whatsapp ?? "").trim().slice(0, 40) || null;
  const motivo = String(cuerpo.motivo ?? "").trim().slice(0, 1000) || null;
  const zona = zonaValida(cuerpo.zona);
  const ref = String(cuerpo.ref ?? "").trim().toUpperCase().slice(0, 32) || null;
  const inicioMs = Date.parse(String(cuerpo.inicio ?? ""));

  if (!esTipo(tipo)) return json(req, { error: "Tipo de sesión no válido." }, 400);
  if (nombre.length < 2) return json(req, { error: "Escribe tu nombre." }, 400);
  if (!CORREO.test(email)) return json(req, { error: "Revisa tu correo: parece que le falta algo." }, 400);
  if (!Number.isFinite(inicioMs)) return json(req, { error: "Elige una hora." }, 400);

  const a = await ajustes();
  const cfg = a.tipos[tipo];
  // Quién está libre a esa hora, en orden de preferencia (o solo él, si
  // reservó desde el enlace de un anfitrión).
  const con = conQuienPide(cuerpo);
  const deEse = con ? (await anfitriones(a)).find((x) => x.id === con && x.tipos.includes(tipo)) : undefined;
  // Sol + Holman: la cita es de Holman y ella la acompaña; con «individual»,
  // es solo de ella (con su sala fija, su Meet).
  const individual = cuerpo.individual === true && !!deEse?.junto_a;
  const acompanante = deEse?.junto_a && !individual ? deEse.id : null;
  const quienes = (await huecos(a, tipo, { solo: deEse?.id, individual })).get(inicioMs) ?? [];
  if (!quienes.length) {
    return json(req, { error: "Esa hora acaba de ocuparse. Elige otra, por favor.", ocupada: true }, 409);
  }

  // Una persona, una reserva viva del mismo tipo por delante.
  // Si ya tiene una, se le manda a SU correo el enlace para cambiarla (el
  // navegador nunca recibe el token: solo quien lee ese correo puede moverla).
  const { data: previa } = await db.from("hgg_citas").select("*").eq("tipo", tipo)
    .eq("estado", "agendada").eq("email", email).gt("inicio", new Date().toISOString()).limit(1).maybeSingle();
  if (previa) {
    const p = previa as Cita;
    const tz = p.zona_cliente || zona || a.zona;
    const primer = p.nombre.trim().split(/\s+/)[0] ?? "";
    const e = await enviar(p.email, `Para cambiar la hora de tu ${cfg.nombre}`, marco(`
      <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">${esc(primer)}, aquí puedes cambiar tu hora</h1>
      <p>Tu sesión está reservada para:</p>
      ${bloqueSesion(p, a, tz)}
      <p>Si quieres moverla, elige la nueva hora con este botón. La anterior queda libre sola.</p>
      <p style="margin:18px 0 10px;">${boton(urlCambiar(p), "Cambiar mi hora")}</p>
      <p>Si prefieres dejarla como está, no tienes que hacer nada.</p>
      <p>Nos vemos pronto,<br/>${firma(p.tipo)}</p>`));
    if (e) console.error("[agenda] enlace de cambio", e);
    return json(req, {
      error: `Ya tienes una ${cfg.nombre} reservada para el ${cuando(p.inicio, zona ?? a.zona)}. ${e
        ? "Para cambiarla, usa el enlace «Cambia la hora aquí» del correo de tu reserva."
        : "Te acabamos de enviar a tu correo un enlace para cambiarla a la hora que quieras."}`,
      previa: true,
    }, 409);
  }

  let referrer: string | null = null;
  if (ref) {
    const { data } = await db.rpc("hgg_resolve_code", { p_code: ref });
    referrer = (data as string | null) ?? null;
  }

  const nueva: Record<string, unknown> = {
    tipo,
    inicio: new Date(inicioMs).toISOString(),
    fin: new Date(inicioMs + cfg.duracion * MIN).toISOString(),
    bloque_fin: new Date(inicioMs + Math.max(cfg.bloque, cfg.duracion) * MIN).toISOString(),
    nombre, email, whatsapp, motivo, zona_cliente: zona, ref_code: ref, referrer,
    ...(acompanante ? { acompanante } : {}),
  };
  // La campaña por la que llegó (tablero de /torre). Si la columna aún no
  // existe, la cita se guarda igual sin ese dato.
  const campana = limpiarCampana(cuerpo.campana);
  const insertar = async (quien: string) => {
    // Sin la migración del equipo no existe la columna: solo Holman, como antes.
    const conQuien = quien === "holman" && quienes.length === 1 && !acompanante ? nueva : { ...nueva, anfitrion: quien };
    let r = await db.from("hgg_citas").insert(campana ? { ...conQuien, campana } : conQuien).select("*").single();
    if (r.error && campana && faltaColumnaCampana(r.error)) {
      r = await db.from("hgg_citas").insert(conQuien).select("*").single();
    }
    return r;
  };
  let fila: unknown = null;
  let error: { code?: string } | null = null;
  // 23P01: otra persona tomó la hora en el mismo instante; se prueba con el siguiente libre.
  for (const quien of quienes) {
    ({ data: fila, error } = await insertar(quien));
    if (!error || error.code !== "23P01") break;
  }
  if (error) {
    if (error.code === "23P01") {
      return json(req, { error: "Esa hora acaba de ocuparse. Elige otra, por favor.", ocupada: true }, 409);
    }
    throw error;
  }
  const cita = fila as Cita;
  const anf = await anfitrion(cita.anfitrion ?? "holman", a);

  try {
    const z = await crearZoom(cita, a, anf);
    if (z) {
      cita.zoom_id = z.id;
      cita.zoom_url = z.url;
      await db.from("hgg_citas").update({ zoom_id: z.id, zoom_url: z.url }).eq("id", cita.id);
    }
  } catch (e) {
    console.error("[agenda] zoom", e);
  }

  const acomp = cita.acompanante ? await anfitrion(cita.acompanante, a) : null;
  const fallos = await correosReserva(cita, a, anf, { acomp, directa: !!ref || !!deEse });
  if (fallos.length) console.error("[agenda] correos", fallos);

  return json(req, {
    ok: true,
    cita: { id: cita.id, tipo, inicio: cita.inicio, fin: cita.fin, zoom_url: cita.zoom_url, nombre: cfg.nombre },
  });
}

async function cancelar(req: Request, cuerpo: Record<string, unknown>) {
  let cita: Cita | null = null;
  let porAdmin = false;
  if (typeof cuerpo.token === "string" && cuerpo.token.length >= 16) {
    const { data } = await db.from("hgg_citas").select("*").eq("token", cuerpo.token).maybeSingle();
    cita = data as Cita | null;
  } else if (typeof cuerpo.id === "string") {
    if (!(await esAdmin(req))) return json(req, { error: "No autorizado" }, 401);
    const { data } = await db.from("hgg_citas").select("*").eq("id", cuerpo.id).maybeSingle();
    cita = data as Cita | null;
    porAdmin = true;
  }
  if (!cita) return json(req, { error: "No encontramos esa reserva." }, 404);
  if (cita.estado === "cancelada") return json(req, { ok: true, yaEstaba: true });
  if (!porAdmin && Date.parse(cita.inicio) < Date.now()) {
    return json(req, { error: "Esa sesión ya pasó." }, 400);
  }

  await db.from("hgg_citas").update({ estado: "cancelada" }).eq("id", cita.id);
  try {
    await borrarZoom(cita.zoom_id, cita.anfitrion ?? "holman");
  } catch (e) {
    console.error("[agenda] borrar zoom", e);
  }

  const a = await ajustes();
  const tz = cita.zona_cliente || a.zona;
  const primer = cita.nombre.trim().split(/\s+/)[0] ?? "";
  const otraVez = `${SITE()}${cita.tipo === "sesion" ? "/sesion" : cita.tipo === "reunion" ? "/reunion" : "/agendar"}`;
  if (porAdmin) {
    await enviar(cita.email, `Tu sesión del ${cuando(cita.inicio, tz)} se canceló`, marco(`
      <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">${esc(primer)}, tuvimos que mover tu sesión</h1>
      <p>${cita.tipo === "claridad" ? "Lamentamos" : "Lamento"} el cambio. Elige el horario que mejor te quede y la retomamos:</p>
      <p style="margin:18px 0 10px;">${boton(otraVez, "Elegir otro horario")}</p>
      <p>Gracias por tu comprensión,<br/>${firma(cita.tipo)}</p>`));
  } else {
    const anf = await anfitrion(cita.anfitrion ?? "holman", a);
    const acomp = cita.acompanante ? await anfitrion(cita.acompanante, a) : null;
    for (const para of destinosEquipo(a, anf, acomp)) {
      await enviar(para, `Canceló: ${cita.nombre} · ${cuando(cita.inicio, zonaDe(anf, a))}`, marco(`
        <p><strong>${esc(cita.nombre)}</strong> (${esc(cita.email)}) canceló su ${esc(a.tipos[cita.tipo]?.nombre ?? "sesión")} del ${esc(cuando(cita.inicio, zonaDe(anf, a)))}${acomp || (anf && anf.id !== "holman") ? ` con ${esc(quienesDan(anf, acomp))}` : ""}.</p>
        <p>La hora quedó libre otra vez en la agenda.</p>`), undefined, cita.email);
    }
  }
  return json(req, { ok: true, otraVez });
}

async function citaPorToken(token: unknown): Promise<Cita | null> {
  if (typeof token !== "string" || token.length < 16) return null;
  const { data } = await db.from("hgg_citas").select("*").eq("token", token).maybeSingle();
  return data as Cita | null;
}

/** `/agendar/cambiar?t=`: la reserva y las horas a las que se puede mover. */
async function cambio(req: Request, cuerpo: Record<string, unknown>) {
  const cita = await citaPorToken(cuerpo.token);
  if (!cita) return json(req, { error: "No encontramos esa reserva. Abre de nuevo el enlace desde tu correo." }, 404);
  const a = await ajustes();
  const cfg = a.tipos[cita.tipo];
  const vigente = cita.estado === "agendada" && Date.parse(cita.inicio) > Date.now();
  const actual = Date.parse(cita.inicio);
  const horas = vigente
    ? [...(await huecos(a, cita.tipo, { sinCita: cita.id, ...(await anfitrionDeCita(a, cita)) })).keys()].filter((ms) => ms !== actual).sort((x, y) => x - y)
    : [];
  return json(req, {
    cita: {
      tipo: cita.tipo, nombre: cfg?.nombre ?? "Sesión", duracion: cfg?.duracion ?? 30,
      inicio: cita.inicio, estado: cita.estado, vigente,
      primer: cita.nombre.trim().split(/\s+/)[0] ?? "",
    },
    horas: horas.map((ms) => new Date(ms).toISOString()),
  });
}

/** Mueve la reunión de Zoom a la nueva hora (mismo enlace). false si no se pudo. */
async function moverZoom(id: string | null, anfitrionId: string, inicio: string, tz: string): Promise<boolean> {
  const cred = zoomCred(anfitrionId);
  if (!id || !cred) return false;
  const res = await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${await zoomToken(cred)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ start_time: new Date(inicio).toISOString().replace(/\.\d{3}Z$/, "Z"), timezone: tz }),
  });
  if (!res.ok) {
    console.error("[agenda] mover zoom", res.status, await res.text());
    return false;
  }
  return true;
}

/**
 * La persona cambia su hora desde el enlace del correo: misma reserva (mismo
 * token, mismos datos), nueva hora. Prefiere a quien ya la tenía; si a esa
 * hora no está libre, la toma otro del equipo con su propio Zoom.
 */
async function reagendar(req: Request, cuerpo: Record<string, unknown>) {
  const cita = await citaPorToken(cuerpo.token);
  if (!cita) return json(req, { error: "No encontramos esa reserva. Abre de nuevo el enlace desde tu correo." }, 404);
  if (cita.estado !== "agendada") {
    return json(req, { error: "Esta reserva ya no está activa. Puedes agendar una nueva cuando quieras." }, 400);
  }
  if (Date.parse(cita.inicio) < Date.now()) return json(req, { error: "Esa sesión ya pasó." }, 400);
  const inicioMs = Date.parse(String(cuerpo.inicio ?? ""));
  if (!Number.isFinite(inicioMs)) return json(req, { error: "Elige una hora." }, 400);
  const antes = Date.parse(cita.inicio);
  if (inicioMs === antes) return json(req, { ok: true, igual: true, cita: { inicio: cita.inicio, zoom_url: cita.zoom_url } });

  const a = await ajustes();
  // Conjunta: se mueve solo a una hora en que los dos sigan libres.
  const libresAhi = (await huecos(a, cita.tipo, { sinCita: cita.id, ...(await anfitrionDeCita(a, cita)) })).get(inicioMs) ?? [];
  if (!libresAhi.length) return json(req, { error: "Esa hora acaba de ocuparse. Elige otra, por favor.", ocupada: true }, 409);
  const anfAntes = cita.anfitrion ?? "holman";
  const orden = libresAhi.includes(anfAntes) ? [anfAntes, ...libresAhi.filter((x) => x !== anfAntes)] : libresAhi;

  const tiempos = {
    inicio: new Date(inicioMs).toISOString(),
    fin: new Date(inicioMs + (Date.parse(cita.fin) - antes)).toISOString(),
    bloque_fin: new Date(inicioMs + (Date.parse(cita.bloque_fin) - antes)).toISOString(),
    aviso_24h: false,
    aviso_1h: false,
  };
  let fila: unknown = null;
  let error: { code?: string } | null = null;
  for (const quien of orden) {
    const cambios = quien === anfAntes ? tiempos : { ...tiempos, anfitrion: quien };
    ({ data: fila, error } = await db.from("hgg_citas").update(cambios).eq("id", cita.id).eq("estado", "agendada")
      .select("*").maybeSingle());
    if (!error || error.code !== "23P01") break;
  }
  if (error) {
    if (error.code === "23P01") return json(req, { error: "Esa hora acaba de ocuparse. Elige otra, por favor.", ocupada: true }, 409);
    throw error;
  }
  if (!fila) return json(req, { error: "Esta reserva ya no está activa. Puedes agendar una nueva cuando quieras." }, 400);
  const nueva = fila as Cita;
  const anfNuevoId = nueva.anfitrion ?? "holman";
  const anf = await anfitrion(anfNuevoId, a);
  const cambioAnf = anfNuevoId !== anfAntes;

  // El Zoom: el mismo enlace movido de hora si se puede; si no (otro
  // anfitrión, o Zoom no dejó), uno nuevo y el viejo se borra.
  try {
    const movido = !cambioAnf && await moverZoom(cita.zoom_id, anfNuevoId, nueva.inicio, zonaDe(anf, a));
    if (!movido && (cambioAnf || cita.zoom_id || !cita.zoom_url)) {
      const z = await crearZoom(nueva, a, anf);
      nueva.zoom_id = z?.id ?? null;
      nueva.zoom_url = z?.url ?? null;
      await db.from("hgg_citas").update({ zoom_id: nueva.zoom_id, zoom_url: nueva.zoom_url }).eq("id", nueva.id);
      await borrarZoom(cita.zoom_id, anfAntes);
    }
  } catch (e) {
    console.error("[agenda] zoom al reagendar", e);
  }

  const secuencia = Math.floor(Date.now() / 1000);
  const invitacion = ics(nueva, a, a.correo_avisos, secuencia);
  const acompR = nueva.acompanante ? await anfitrion(nueva.acompanante, a) : null;
  const tz = nueva.zona_cliente || a.zona;
  const primer = nueva.nombre.trim().split(/\s+/)[0] ?? "";
  const nombreTipo = a.tipos[nueva.tipo]?.nombre ?? "sesión";
  const fallos: string[] = [];
  const e1 = await enviar(nueva.email, `Nueva hora: ${nombreTipo} ${conQuien(nueva.tipo)}`, marco(`
    <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#111111;font-weight:normal;">${esc(primer)}, tu sesión cambió de hora</h1>
    ${bloqueSesion(nueva, a, tz)}
    <p style="color:#777777;font-size:14px;">Antes: ${esc(cuando(cita.inicio, tz))}. Esa hora ya quedó libre.</p>
    ${quienAtiende(anf, acompR)}
    ${enlaceZoom(nueva)}
    ${nueva.zoom_url && nueva.zoom_url !== cita.zoom_url && cita.zoom_url ? `<p>El enlace para entrar cambió: usa este (el anterior ya no sirve).</p>` : ""}
    <p>El día de la sesión te llega un recordatorio, y 15 minutos antes otro con el enlace para entrar a la mano.</p>
    <p>Nos vemos pronto,<br/>${firma(nueva.tipo)}</p>
    ${enlaceCancelar(nueva)}`), invitacion);
  if (e1) fallos.push(e1);

  const anfViejo = cambioAnf ? await anfitrion(anfAntes, a) : null;
  const para = new Set([...destinosEquipo(a, anf, acompR), ...(anfViejo ? destinosEquipo(a, anfViejo) : [])]);
  for (const destino of para) {
    const e2 = await enviar(destino, `Cambió de hora: ${nueva.nombre} · ${cuando(nueva.inicio, zonaDe(anf, a))}`, marco(`
      <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">${esc(nueva.nombre)} cambió su hora</h1>
      ${bloqueSesion(nueva, a, zonaDe(anf, a))}
      <p><strong>Antes:</strong> ${esc(cuando(cita.inicio, zonaDe(anfViejo ?? anf, a)))}${cambioAnf ? ` con ${esc(anfViejo?.nombre ?? anfAntes)}` : ""}<br/>
         <strong>${acompR ? "La dan" : "La da"}:</strong> ${esc(quienesDan(anf, acompR))}</p>
      ${nueva.zoom_url ? `<p><a href="${esc(nueva.zoom_url)}" style="color:#b8860b;">Enlace de ${sala(nueva.zoom_url)}</a></p>` : `<p style="color:#b8860b;">Sin Zoom: pégalo en Torre → Agenda.</p>`}
      <p style="margin:22px 0 0;">${boton(`${SITE()}/torre/agenda`, "Abrir la agenda en la Torre")}</p>`), invitacion, nueva.email);
    if (e2) fallos.push(e2);
  }
  if (fallos.length) console.error("[agenda] correos al reagendar", fallos);

  return json(req, { ok: true, cita: { inicio: nueva.inicio, zoom_url: nueva.zoom_url } });
}

async function esAdmin(req: Request): Promise<boolean> {
  const user = await callerFrom(req);
  if (!user) return false;
  const { data } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return ["super", "admin"].includes(String(data?.role ?? ""));
}

async function reintentarZoom(req: Request, cuerpo: Record<string, unknown>) {
  if (!(await esAdmin(req))) return json(req, { error: "No autorizado" }, 401);
  const { data } = await db.from("hgg_citas").select("*").eq("id", String(cuerpo.id ?? "")).maybeSingle();
  const cita = data as Cita | null;
  if (!cita) return json(req, { error: "No encontramos esa cita." }, 404);
  const a = await ajustes();
  const z = await crearZoom(cita, a, await anfitrion(cita.anfitrion ?? "holman", a));
  if (!z) return json(req, { error: "Falta conectar el Zoom de quien da esta sesión (sus secrets ZOOM_… o su sala fija en Torre → Agenda → Equipo)." }, 400);
  await db.from("hgg_citas").update({ zoom_id: z.id, zoom_url: z.url }).eq("id", cita.id);
  return json(req, { ok: true, zoom_url: z.url });
}

/**
 * Pasa una cita a otro anfitrión (Torre → Agenda). Comprueba que esté libre,
 * cambia el Zoom por el suyo y le manda a la persona el enlace nuevo. Al
 * nuevo anfitrión le llega el aviso con la invitación de calendario.
 */
async function asignar(req: Request, cuerpo: Record<string, unknown>) {
  if (!(await esAdmin(req))) return json(req, { error: "No autorizado" }, 401);
  const { data } = await db.from("hgg_citas").select("*").eq("id", String(cuerpo.id ?? "")).maybeSingle();
  const cita = data as Cita | null;
  if (!cita) return json(req, { error: "No encontramos esa cita." }, 404);
  if (cita.estado !== "agendada" || Date.parse(cita.inicio) < Date.now()) {
    return json(req, { error: "Solo se puede pasar una sesión agendada que no haya empezado." }, 400);
  }
  const a = await ajustes();
  const nuevo = await anfitrion(String(cuerpo.anfitrion ?? ""), a);
  if (!nuevo) return json(req, { error: "No encontramos a ese anfitrión." }, 404);
  if (nuevo.id === cita.anfitrion) return json(req, { ok: true, igual: true });

  // Libre = sin otra cita suya ni bloqueo a esa hora. El horario semanal no
  // se exige: si Holman la pasa, es porque ya lo habló con él.
  const { data: choques } = await db.from("hgg_citas").select("id").eq("anfitrion", nuevo.id).neq("estado", "cancelada")
    .neq("id", cita.id).lt("inicio", cita.bloque_fin).gt("bloque_fin", cita.inicio).limit(1);
  const { data: bloqueos } = await db.from("hgg_agenda_bloqueos").select("id, anfitrion")
    .lt("desde", cita.bloque_fin).gt("hasta", cita.inicio);
  if (choques?.length) return json(req, { error: `${nuevo.nombre} ya tiene otra sesión a esa hora.` }, 409);
  if ((bloqueos ?? []).some((b: { anfitrion: string | null }) => !b.anfitrion || b.anfitrion === nuevo.id)) {
    return json(req, { error: `${nuevo.nombre} tiene esa hora bloqueada.` }, 409);
  }

  const zoomViejo = cita.zoom_id;
  let z: { id: string | null; url: string } | null = null;
  try {
    z = await crearZoom({ ...cita, anfitrion: nuevo.id }, a, nuevo);
  } catch (e) {
    console.error("[agenda] zoom al asignar", e);
  }
  const cambios = { anfitrion: nuevo.id, zoom_id: z?.id ?? null, zoom_url: z?.url ?? null, aviso_1h: false };
  const { error } = await db.from("hgg_citas").update(cambios).eq("id", cita.id);
  if (error) {
    if ((error as { code?: string }).code === "23P01") return json(req, { error: `${nuevo.nombre} ya tiene otra sesión a esa hora.` }, 409);
    throw error;
  }
  try {
    await borrarZoom(zoomViejo, cita.anfitrion ?? "holman");
  } catch (e) {
    console.error("[agenda] borrar zoom viejo", e);
  }

  const actual = { ...cita, ...cambios } as Cita;
  const tz = actual.zona_cliente || a.zona;
  const primer = actual.nombre.trim().split(/\s+/)[0] ?? "";
  const fallos: string[] = [];
  if (actual.zoom_url !== cita.zoom_url) {
    const e = await enviar(actual.email, `Tu enlace de Zoom para el ${cuando(actual.inicio, tz)}`, marco(`
      <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">${esc(primer)}, tu sesión sigue en pie</h1>
      ${bloqueSesion(actual, a, tz)}
      ${quienAtiende(nuevo)}
      <p>Cambió el enlace de Zoom. Usa este (el anterior ya no sirve):</p>
      ${enlaceZoom(actual)}
      <p>Nos vemos pronto,<br/>${firma(actual.tipo)}</p>
      ${enlaceCancelar(actual)}`), ics(actual, a, a.correo_avisos));
    if (e) fallos.push(e);
  }
  if (nuevo.correo.trim().toLowerCase() !== a.correo_avisos.trim().toLowerCase()) {
    const e = await enviar(nuevo.correo, `Te asignaron: ${actual.nombre} · ${cuando(actual.inicio, zonaDe(nuevo, a))}`, marco(`
      <h1 style="margin:0 0 18px;font-size:22px;color:#111111;font-weight:normal;">Tienes una ${esc(a.tipos[actual.tipo]?.nombre ?? "sesión")}</h1>
      ${bloqueSesion(actual, a, zonaDe(nuevo, a))}
      <p><strong>Con:</strong> ${esc(actual.nombre)} · ${esc(actual.email)}<br/>
         <strong>WhatsApp:</strong> ${esc(actual.whatsapp || "—")}<br/>
         ${actual.ref_code ? `<strong>La trajo:</strong> código ${esc(actual.ref_code)}<br/>` : ""}
         ${actual.motivo ? `<strong>Qué quiere trabajar:</strong> ${esc(actual.motivo)}` : ""}</p>
      ${actual.zoom_url ? `<p>${boton(actual.zoom_url, "Enlace de Zoom")}</p>` : `<p style="color:#b8860b;">Sin Zoom todavía: Holman lo pega en la Torre.</p>`}`),
      ics(actual, a, a.correo_avisos), actual.email);
    if (e) fallos.push(e);
  }
  if (fallos.length) console.error("[agenda] correos al asignar", fallos);
  return json(req, { ok: true, zoom_url: actual.zoom_url });
}

/** Qué anfitriones tienen su Zoom conectado (para la Torre). Nunca devuelve las claves. */
async function zoomEstado(req: Request) {
  if (!(await esAdmin(req))) return json(req, { error: "No autorizado" }, 401);
  const { data } = await db.from("hgg_agenda_anfitriones").select("id");
  const ids = [...new Set(["holman", ...((data ?? []) as { id: string }[]).map((x) => x.id)])];
  return json(req, { conectado: Object.fromEntries(ids.map((id) => [id, !!zoomCred(id)])) });
}

async function secretoValido(cabecera: string | null): Promise<boolean> {
  const recibido = (cabecera ?? "").trim();
  if (!recibido) return false;
  const deEnv = (Deno.env.get("ECOS_CRON_SECRET") ?? "").trim();
  if (deEnv && recibido === deEnv) return true;
  const { data } = await db.from("ecos_privado").select("value").eq("key", "cron_secret").maybeSingle();
  return !!data?.value && recibido === String(data.value).trim();
}

async function zoomEcos(req: Request, cuerpo: Record<string, unknown>) {
  if (!(await secretoValido(req.headers.get("x-ecos-cron")))) return json(req, { error: "No autorizado" }, 401);
  if (!zoomListo()) return json(req, { error: "Falta conectar Zoom." }, 400);
  const { data: clase } = await db.from("ecos_sessions").select("id, title, starts_at, zoom_url")
    .eq("id", String(cuerpo.session_id ?? "")).maybeSingle();
  if (!clase) return json(req, { error: "No encontramos esa clase." }, 404);
  if (clase.zoom_url) return json(req, { ok: true, ya_tenia: true });
  const res = await fetch("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: { Authorization: `Bearer ${await zoomToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: `ECOS · ${clase.title}`,
      type: 2,
      start_time: new Date(clase.starts_at).toISOString().replace(/\.\d{3}Z$/, "Z"),
      duration: Math.min(Math.max(Number(cuerpo.duracion) || 120, 30), 300),
      timezone: "America/New_York",
      // Muchos invitados a la vez: sin sala de espera, y nadie entra antes que Holman.
      settings: { join_before_host: false, waiting_room: false, mute_upon_entry: true },
    }),
  });
  if (!res.ok) throw new Error(`Zoom ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const m = await res.json();
  await db.from("ecos_sessions").update({ zoom_url: String(m.join_url) }).eq("id", clase.id);
  return json(req, { ok: true });
}

/**
 * La sala fija de las clases de ECOS para el mes: una reunión recurrente sin
 * hora fija en el Zoom de Holman, con código nuevo. Queda como zoom_url y
 * zoom_passcode de ecos_settings, que es lo que abre ecos-entrar. La sala
 * anterior no se borra (por si alguien está dentro); deja de usarse.
 */
async function zoomEcosMes(req: Request, cuerpo: Record<string, unknown>) {
  const autorizado = (await esAdmin(req)) || (await secretoValido(req.headers.get("x-ecos-cron")));
  if (!autorizado) return json(req, { error: "No autorizado" }, 401);
  if (!zoomListo()) return json(req, { error: "Falta conectar Zoom." }, 400);
  const mes = new Date().toLocaleDateString("es", { month: "long", year: "numeric", timeZone: "America/New_York" });
  const nombre = String(cuerpo.nombre ?? "").trim() || `ECOS · Clases de ${mes}`;
  const codigo = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  const res = await fetch("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: { Authorization: `Bearer ${await zoomToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: nombre,
      type: 3,
      password: codigo,
      timezone: "America/New_York",
      settings: { join_before_host: false, waiting_room: false, mute_upon_entry: true, use_pmi: false },
    }),
  });
  if (!res.ok) throw new Error(`Zoom ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const m = await res.json();
  const ahora = new Date().toISOString();
  const { error } = await db.from("ecos_settings").upsert([
    { key: "zoom_url", value: String(m.join_url), updated_at: ahora },
    { key: "zoom_passcode", value: String(m.password ?? codigo), updated_at: ahora },
  ], { onConflict: "key" });
  if (error) throw error;
  return json(req, { ok: true, zoom_url: String(m.join_url), codigo: String(m.password ?? codigo), id: String(m.id), nombre });
}

async function recordatorios(req: Request) {
  if (!(await secretoValido(req.headers.get("x-ecos-cron")))) return json(req, { error: "No autorizado" }, 401);
  const ahora = Date.now();
  const { data, error } = await db.from("hgg_citas").select("*").eq("estado", "agendada")
    .gt("inicio", new Date(ahora).toISOString()).lt("inicio", new Date(ahora + 25 * HORA).toISOString());
  if (error) throw error;
  const a = await ajustes();
  let enviados = 0;
  for (const c of (data ?? []) as Cita[]) {
    const falta = Date.parse(c.inicio) - ahora;
    let cual: Aviso | null = null;
    // La tarea corre cada 5 minutos: sale entre 16 y 11 minutos antes.
    if (!c.aviso_1h && falta <= 16 * MIN) cual = "15min";
    else if (!c.aviso_24h && tocaAvisoDia(c, a, ahora)) cual = "dia";
    if (!cual) continue;
    // Se marca antes de enviar: si la tarea corre dos veces, no se repite.
    const marca = cual === "15min" ? { aviso_1h: true, aviso_24h: true } : { aviso_24h: true };
    const { data: tomada } = await db.from("hgg_citas").update(marca).eq("id", c.id)
      .eq(cual === "15min" ? "aviso_1h" : "aviso_24h", false).select("id");
    if (!tomada?.length) continue;
    const m = correoRecordatorio(c, a, cual, ahora);
    const e = await enviar(c.email, m.asunto, m.html);
    if (e) {
      console.error("[agenda] recordatorio", c.id, e);
      await db.from("hgg_citas").update(cual === "15min" ? { aviso_1h: false } : { aviso_24h: false }).eq("id", c.id);
    } else {
      enviados++;
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  return json(req, { ok: true, enviados });
}

// ---------------------------------------------------------------------------
// Calendario de suscripción («HGG · Citas» en Apple Calendar)
// ---------------------------------------------------------------------------
//
// GET ?calendario=<AGENDA_FEED_TOKEN> → un .ics con las citas (los últimos 30
// días y los próximos 120; las de otro anfitrión llevan su nombre; también los
// bloqueos de Holman o de todo el equipo, como «Bloqueado · motivo», p. ej.
// «Claridad (Zack) · Ana») y las clases de ECOS publicadas, cada una con su
// Zoom. Cada cita dice qué quiere la persona, qué ha comprado y si está en ECOS.
// Apple Calendar lo vuelve a leer solo cada pocos minutos.
// Sin la variable AGENDA_FEED_TOKEN el enlace no existe (404).

const DURACION_CLASE = 60 * MIN; // las clases de ECOS duran 1 hora

async function calendario(token: string): Promise<Response> {
  const secreto = Deno.env.get("AGENDA_FEED_TOKEN") ?? "";
  if (secreto.length < 24 || token !== secreto) return new Response("No encontrado", { status: 404 });

  const ahora = Date.now();
  const desde = new Date(ahora - 30 * DIA).toISOString();
  const hasta = new Date(ahora + 120 * DIA).toISOString();
  const [a, citasR, clasesR, zoomClubR, bloqueosR] = await Promise.all([
    ajustes(),
    db.from("hgg_citas").select("*").neq("estado", "cancelada")
      .gte("inicio", desde).lte("inicio", hasta).order("inicio"),
    db.from("ecos_sessions").select("id, starts_at, title, teacher, zoom_url, kind")
      .eq("published", true).gte("starts_at", desde).lte("starts_at", hasta).order("starts_at"),
    db.from("ecos_settings").select("value").eq("key", "zoom_url").maybeSingle(),
    // Bloqueos de Holman o de toda la casa (anfitrion null), para verlos en el calendario.
    db.from("hgg_agenda_bloqueos").select("id, desde, hasta, motivo, anfitrion")
      .or("anfitrion.is.null,anfitrion.eq.holman").gt("hasta", desde).lte("desde", hasta).order("desde"),
  ]);
  if (citasR.error) throw citasR.error;
  const zoomClub = (zoomClubR.data?.value as string | undefined) || "";

  const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const linea = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  // Las líneas de un .ics no deben pasar de 75 bytes: se doblan con un espacio.
  const doblar = (l: string) => {
    const b = new TextEncoder().encode(l);
    if (b.length <= 75) return l;
    const partes: string[] = [];
    let actual = "";
    for (const ch of l) {
      const max = partes.length ? 74 : 75;
      if (new TextEncoder().encode(actual + ch).length > max) { partes.push(actual); actual = ""; }
      actual += ch;
    }
    partes.push(actual);
    return partes.join("\r\n ");
  };
  const stamp = f(ahora);
  const evento = (uid: string, ini: number, fin: number, titulo: string, desc: string, url: string | null, alarma = true) => [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${f(ini)}`,
    `DTEND:${f(fin)}`,
    `SUMMARY:${linea(titulo)}`,
    `DESCRIPTION:${linea(desc)}`,
    `LOCATION:${linea(url ?? "Zoom")}`,
    ...(url ? [`URL:${url}`] : []),
    "STATUS:CONFIRMED",
    ...(alarma ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${linea(titulo)}`, "TRIGGER:-PT10M", "END:VALARM"] : []),
    "END:VEVENT",
  ];

  const nombreTipo: Record<string, string> = { claridad: "Claridad", sesion: "Sesión", reunion: "Reunión" };
  const lineas: string[] = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Holman Global Group//Citas//ES",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:HGG · Citas", `X-WR-TIMEZONE:${a.zona}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT10M", "X-PUBLISHED-TTL:PT10M",
  ];

  const citas = (citasR.data ?? []) as Cita[];
  const correos = [...new Set(citas.map((c) => c.email.trim().toLowerCase()).filter(Boolean))];
  // Quién da cada cita, qué ha comprado cada persona y si está en ECOS.
  const [anfR, ventasR, miembrosR] = correos.length
    ? await Promise.all([
      db.from("hgg_agenda_anfitriones").select("id, nombre"),
      db.from("manual_sales").select("client_email, service_title, status").in("client_email", correos).neq("status", "Cancelado"),
      db.from("ecos_members").select("email, status").in("email", correos),
    ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const anfitriones = new Map(((anfR.data ?? []) as { id: string; nombre: string }[]).map((x) => [x.id, x.nombre]));
  const compras = new Map<string, string[]>();
  for (const v of (ventasR.data ?? []) as { client_email: string; service_title: string; status: string }[]) {
    const k = v.client_email.trim().toLowerCase();
    const t = v.status === "Pendiente" ? `${v.service_title} (pendiente de pago)` : v.service_title;
    if (!compras.get(k)?.includes(t)) compras.set(k, [...(compras.get(k) ?? []), t]);
  }
  const ecosEstado: Record<string, string> = { activo: "activo", pendiente: "en prueba", pausado: "pausado", cancelado: "canceló" };
  const ecos = new Map(((miembrosR.data ?? []) as { email: string; status: string }[])
    .map((m) => [m.email.trim().toLowerCase(), ecosEstado[m.status] ?? m.status]));
  const torre = `${SITE()}/torre/agenda`;
  const corto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

  for (const c of citas) {
    const correo = c.email.trim().toLowerCase();
    const tipo = nombreTipo[c.tipo] ?? a.tipos[c.tipo]?.nombre ?? "Cita";
    const acompana = (c as Cita).acompanante;
    const quien = acompana
      ? ` (con ${(anfitriones.get(acompana) ?? acompana).split(" ")[0]})`
      : c.anfitrion && c.anfitrion !== "holman"
        ? ` (${(anfitriones.get(c.anfitrion) ?? c.anfitrion).split(" ")[0]})` : "";
    const motivo = (c.motivo ?? "").replace(/\s+/g, " ").trim();
    const titulo = `${tipo}${quien} · ${c.nombre}${motivo ? ` · ${corto(motivo, 40)}` : ""}`;
    const wa = (c.whatsapp ?? "").replace(/\D/g, "");
    const compro = compras.get(correo);
    const desc = [
      motivo ? `Quiere: ${motivo}` : "",
      compro?.length ? `Ya compró: ${compro.join(", ")}` : "Todavía no ha comprado.",
      ecos.has(correo) ? `ECOS: ${ecos.get(correo)}` : "",
      c.ref_code ? `La trajo: código ${c.ref_code}` : "",
      c.estado === "asistio" ? "Asistió." : c.estado === "no_asistio" ? "No asistió." : "",
    ].filter(Boolean).join("\n") + "\n\n" + [
      c.zoom_url ? `Zoom: ${c.zoom_url}` : "Sin Zoom todavía: pégalo en la Torre.",
      wa ? `WhatsApp: https://wa.me/${wa}` : "",
      `Correo: ${c.email}`,
      `Torre: ${torre}`,
    ].filter(Boolean).join("\n");
    lineas.push(...evento(`${c.id}@citas.holmanglobalgroup.com`, Date.parse(c.inicio), Date.parse(c.fin),
      titulo, desc, c.zoom_url, !quien)); // a Holman no le suenan las citas de Zack
  }
  for (const s of (clasesR.data ?? []) as { id: string; starts_at: string; title: string; teacher: string | null; zoom_url: string | null }[]) {
    const url = s.zoom_url || zoomClub || null;
    const ini = Date.parse(s.starts_at);
    lineas.push(...evento(`${s.id}@clases.holmanglobalgroup.com`, ini, ini + DURACION_CLASE,
      `ECOS · ${s.title}`, [s.teacher ? `Da la clase: ${s.teacher}` : "", url ? `Zoom: ${url}` : ""].filter(Boolean).join("\n"), url));
  }
  for (const bq of (bloqueosR.data ?? []) as { id: string; desde: string; hasta: string; motivo: string | null; anfitrion: string | null }[]) {
    const motivo = (bq.motivo ?? "").trim();
    lineas.push(...evento(`${bq.id}@bloqueos.holmanglobalgroup.com`, Date.parse(bq.desde), Date.parse(bq.hasta),
      `Bloqueado${motivo ? ` · ${corto(motivo, 40)}` : ""}`,
      `Nadie puede reservar en estas horas${bq.anfitrion ? "" : " (bloqueo de todo el equipo)"}. Se quita en Torre → Agenda → Bloqueos.`,
      null, false));
  }
  lineas.push("END:VCALENDAR");

  return new Response(lineas.map(doblar).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="hgg-citas.ics"',
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method === "GET") {
    const token = new URL(req.url).searchParams.get("calendario");
    if (token) {
      try {
        return await calendario(token);
      } catch (e) {
        console.error("[agenda] calendario", e);
        return new Response("Error", { status: 500 });
      }
    }
  }
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    switch (cuerpo.accion) {
      case "horarios": return await horarios(req, cuerpo);
      case "reservar": return await reservar(req, cuerpo);
      case "cancelar": return await cancelar(req, cuerpo);
      case "cambio": return await cambio(req, cuerpo);
      case "reagendar": return await reagendar(req, cuerpo);
      case "zoom": return await reintentarZoom(req, cuerpo);
      case "asignar": return await asignar(req, cuerpo);
      case "zoom_estado": return await zoomEstado(req);
      case "recordatorios": return await recordatorios(req);
      case "zoom_ecos": return await zoomEcos(req, cuerpo);
      case "zoom_ecos_mes": return await zoomEcosMes(req, cuerpo);
      default: return json(req, { error: "Acción no válida." }, 400);
    }
  } catch (e) {
    console.error("[agenda]", e);
    return json(req, { error: "Algo falló de nuestro lado. Intenta de nuevo en un momento." }, 500);
  }
});
