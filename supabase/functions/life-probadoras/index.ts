// life-probadoras — pasar a la app ECOS a quien usaba la app vieja de ECOS Life.
//
// Solo super/admin (Torre → ECOS → ECOS Life). Lee directo el Supabase viejo
// (holman-rpg) con su service_role, así nadie tiene que copiar ni pegar datos.
//
// POST { paso: "ver" }
//   → lista de personas con perfil de ECOS Life en la app vieja y cómo va cada una.
// POST { paso: "pasar", emails: string[] }
//   → por cada correo: guarda sus datos en life_migracion (si aún no los reclamó),
//     le crea la cuenta en el plan Básico si no tiene (sin contraseña) y le manda
//     un correo con el botón de acceso de un toque. Al abrir su panel, ECOS Life
//     llama a life_reclamar() y sus datos pasan a su cuenta.
//
// Variables: LIFE_VIEJA_URL, LIFE_VIEJA_SERVICE_KEY (del proyecto holman-rpg),
// RESEND_API_KEY, SITE_URL, ALLOWED_ORIGINS (+ las de Supabase).
// Verify JWT: sí (supabase functions deploy life-probadoras).

// @ts-expect-error npm specifier resuelto en Deno runtime
import { createClient } from "npm:@supabase/supabase-js@2.105.4";
import { adminClient, callerFrom, env, json, preflight } from "../_shared/ecos.ts";

const db = adminClient();
const ROLES_ADMIN = ["super", "admin"];
const TABLAS = ["habits", "habit_logs", "goals", "journal_entries", "movements", "bible_readings", "achievements", "study_entries"] as const;

type Persona = { id: string; email: string; nombre: string; habitos: number };

function vieja() {
  return createClient(env("LIFE_VIEJA_URL"), env("LIFE_VIEJA_SERVICE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Personas con perfil de ECOS Life en la app vieja, con su correo. */
async function personasViejas(v: ReturnType<typeof vieja>): Promise<Persona[]> {
  const correos = new Map<string, string>();
  for (let page = 1; page < 50; page++) {
    const { data, error } = await v.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`No se pudo leer la app vieja: ${error.message}`);
    for (const u of data.users) if (u.email) correos.set(u.id, String(u.email).toLowerCase());
    if (data.users.length < 1000) break;
  }
  const { data: perfiles, error } = await v.from("profiles").select("id, nombre");
  if (error) throw new Error(`No se pudieron leer los perfiles: ${error.message}`);
  const { data: habitos } = await v.from("habits").select("user_id");
  const cuenta = new Map<string, number>();
  for (const h of habitos ?? []) cuenta.set(h.user_id, (cuenta.get(h.user_id) ?? 0) + 1);
  return (perfiles ?? [])
    .filter((p: { id: string }) => correos.has(p.id))
    .map((p: { id: string; nombre: string }) => ({ id: p.id, email: correos.get(p.id)!, nombre: p.nombre ?? "", habitos: cuenta.get(p.id) ?? 0 }))
    .sort((a: Persona, b: Persona) => a.nombre.localeCompare(b.nombre));
}

/** Todos los datos de una persona en la app vieja, sin su id (lo pone life_reclamar). */
async function datosDe(v: ReturnType<typeof vieja>, p: Persona) {
  const { data: perfil, error } = await v.from("profiles").select("*").eq("id", p.id).single();
  if (error) throw new Error(error.message);
  const { id: _id, ...profile } = perfil;
  const datos: Record<string, unknown> = { email: p.email, profile };
  for (const t of TABLAS) {
    const { data, error: e } = await v.from(t).select("*").eq("user_id", p.id).limit(20000);
    if (e) throw new Error(`${t}: ${e.message}`);
    datos[t] = (data ?? []).map(({ user_id: _u, ...resto }: Record<string, unknown>) => resto);
  }
  return datos;
}

async function cuentaEnElClub(email: string): Promise<boolean> {
  const { data } = await db.from("profiles").select("id").ilike("email", email.replace(/[\\%_]/g, "\\$&")).limit(1).maybeSingle();
  return !!data;
}

function correo(primer: string, enlace: string, site: string): string {
  return `<div style="margin:0;padding:32px 16px;background:#f4f2ee;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;color:#333333;font-size:15px;line-height:1.7;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;color:#b8860b;text-transform:uppercase;">ECOS Life</p>
    <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#111111;font-weight:normal;">${primer ? `${esc(primer)}, tu` : "Tu"} ECOS Life ya está en la app ECOS</h1>
    <p>ECOS Life ahora vive dentro de la app ECOS, junto al club de Holman Global Group. Ya te creamos la cuenta con este correo, y tus hábitos, tu racha, tus metas y tu diario te están esperando ahí.</p>
    <p>Toca el botón y entras directo, sin contraseña:</p>
    <p style="margin:24px 0 18px;"><a href="${esc(enlace)}" style="display:inline-block;padding:13px 26px;background:#e8b923;color:#111111;text-decoration:none;border-radius:999px;font-weight:bold;">Entrar a mi ECOS</a></p>
    <p style="font-size:13px;color:#777777;">El botón sirve una sola vez y durante la próxima hora. Si vence, entra a ${esc(site.replace(/^https?:\/\//, ""))}/panel, escribe este correo y pide tu acceso sin contraseña.</p>
    <p style="font-size:13px;color:#777777;">Es gratis y no te pide tarjeta. Lo que marques desde hoy, márcalo allá: la app vieja se va a apagar.</p>
    <p style="font-size:13px;color:#777777;"><strong>Tip:</strong> guarda ECOS en la pantalla de inicio de tu celular y entras con un toque siempre. Al abrir tu panel te mostramos cómo.</p>
    <p style="margin:28px 0 0;font-size:14px;color:#333333;">Un abrazo,<br>Holman</p>
  </div>
</div>`;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);

  const user = await callerFrom(req);
  if (!user) return json(req, { error: "Inicia sesión de nuevo." }, 401);
  const { data: perfil } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!perfil || !ROLES_ADMIN.includes(perfil.role)) return json(req, { error: "Solo administración." }, 403);

  const cuerpo = (await req.json().catch(() => ({}))) as { paso?: string; emails?: string[] };

  try {
    const v = vieja();
    const personas = await personasViejas(v);
    const { data: fichas } = await db.from("life_migracion").select("email, reclamado_en, avisado_en");
    const ficha = new Map<string, { reclamado_en: string | null; avisado_en: string | null }>(
      (fichas ?? []).map((f: { email: string; reclamado_en: string | null; avisado_en: string | null }) => [f.email, f]),
    );

    if (cuerpo.paso === "ver") {
      const lista = [];
      for (const p of personas) {
        const f = ficha.get(p.email);
        lista.push({
          nombre: p.nombre, email: p.email, habitos: p.habitos,
          cuenta: await cuentaEnElClub(p.email),
          avisado: f?.avisado_en ?? null,
          paso: f?.reclamado_en ?? null,
        });
      }
      return json(req, { personas: lista });
    }

    if (cuerpo.paso === "pasar") {
      const elegidos = new Set((cuerpo.emails ?? []).map((e) => String(e).toLowerCase()));
      const site = env("SITE_URL", "https://holmanglobalgroup.com");
      const resultado: { email: string; ok: boolean; detalle: string }[] = [];

      for (const p of personas.filter((x) => elegidos.has(x.email))) {
        try {
          const f = ficha.get(p.email);
          if (f?.reclamado_en) { resultado.push({ email: p.email, ok: true, detalle: "Ya había pasado." }); continue; }

          // 1. Sus datos, listos para cuando abra su panel.
          const datos = await datosDe(v, p);
          const { error: eMig } = await db.from("life_migracion")
            .upsert({ email: p.email, datos, cargado_en: new Date().toISOString() }, { onConflict: "email" });
          if (eMig) throw new Error(`Guardar datos: ${eMig.message}`);

          // 2. Su cuenta en el plan Básico, si no tiene.
          let nueva = false;
          if (!(await cuentaEnElClub(p.email))) {
            const { data: creada, error: eCuenta } = await db.auth.admin.createUser({
              email: p.email,
              email_confirm: true,
              user_metadata: { name: p.nombre, plan: "basico", origen: "ecos-life" },
            });
            if (eCuenta) throw new Error(`Crear cuenta: ${eCuenta.message}`);
            nueva = true;
            // Su ficha del club (Básico). El trigger de registro solo inscribe si
            // trae WhatsApp; sin ficha, «Entrar sin contraseña» no le respondería.
            const { error: eFicha } = await db.rpc("ecos_inscribir", { p_uid: creada.user.id, p_ref: null });
            if (eFicha) console.error("[life-probadoras] ficha", p.email, eFicha.message);
          }

          // 3. El correo con el acceso de un toque.
          const { data: link, error: eLink } = await db.auth.admin.generateLink({ type: "magiclink", email: p.email });
          const token = link?.properties?.hashed_token;
          if (eLink || !token) throw new Error(`Enlace de acceso: ${eLink?.message ?? "sin token"}`);
          const primer = p.nombre.trim().split(/\s+/)[0] ?? "";
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: env("ECOS_REMITENTE", "ECOS · Holman Global Group <club@mkt.holmanglobalgroup.com>"),
              reply_to: env("ECOS_RESPONDER_A", "equipo@holmanglobalgroup.com"),
              to: [p.email],
              subject: "Tu ECOS Life ya está en la app ECOS",
              html: correo(primer, `${site}/ecos/entrar?acceso=${encodeURIComponent(token)}`, site),
            }),
          });
          if (!res.ok) throw new Error(`Correo: ${res.status} ${(await res.text()).slice(0, 200)}`);

          await db.from("life_migracion").update({ avisado_en: new Date().toISOString() }).eq("email", p.email);
          resultado.push({ email: p.email, ok: true, detalle: nueva ? "Cuenta creada y correo enviado." : "Ya tenía cuenta: correo enviado." });
        } catch (e) {
          console.error("[life-probadoras]", p.email, e);
          resultado.push({ email: p.email, ok: false, detalle: e instanceof Error ? e.message : String(e) });
        }
      }
      return json(req, { resultado });
    }

    return json(req, { error: "Paso desconocido." }, 400);
  } catch (e) {
    console.error("[life-probadoras]", e);
    return json(req, { error: e instanceof Error ? e.message : "Algo falló." }, 500);
  }
});
