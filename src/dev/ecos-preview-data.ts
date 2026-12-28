// Datos de ejemplo para ver el panel de ECOS sin Supabase. Solo en desarrollo.
import type { Apunte, Linea } from "@/lib/apuntes";
import type { EcosLibraryItem, EcosMember, EcosReto, EcosSession, Progress } from "@/lib/ecos";
import type { CatalogItem, ClubMockData, DirectoryEntry } from "@/lib/club-store";
import type { ClubContextValue } from "@/contexts/ClubContext";
import type { Compromiso, Programa, ProcesoData, SesionPrograma } from "@/lib/proceso";
import type { Contacto } from "@/lib/contactos";
import type { RedesMock } from "@/lib/redes-cliente";
import type { ContactoEmbajador } from "@/lib/embajador-contactos";
import type { Entregable, EntregablesMock, NotaEntregable } from "@/lib/entregables";
import muestraPdf from "./muestra-entregable.pdf?url";

const at = (d: string, h = 19) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00-05:00`).toISOString();

export const SESSIONS: EcosSession[] = [
  { id: "s9", starts_at: at("2026-09-08"), kind: "clase", subject: "ventas", title: "Sesión piloto: ¿qué es vender?", teacher: "Zack", teacher_id: "m-zack", description: null, zoom_url: null, recording_id: "g1", open_to_guests: false, published: true },
  { id: "s0", starts_at: at("2026-09-15"), kind: "masterclass", subject: "abierta", title: "Bienvenida a la comunidad", teacher: "Holman", teacher_id: "m-holman", description: "Cómo funciona ECOS, cómo sube tu nivel y por qué las tres materias son una sola: comunicación.", zoom_url: null, recording_id: null, open_to_guests: true, published: true },
  { id: "s1", starts_at: at("2026-10-06"), kind: "clase", subject: "ventas", title: "La oferta que se entiende a la primera", teacher: "Zack", teacher_id: "m-zack", description: "Qué vendes realmente por debajo de lo que crees que vendes, a quién le sirve, y cómo se dice el precio con seguridad.", zoom_url: null, recording_id: null, open_to_guests: false, published: true },
  { id: "s2", starts_at: at("2026-10-09"), kind: "practica", subject: "ventas", title: "Práctica de ventas: rol play", teacher: null, teacher_id: null, description: "Uno vende, otro hace de cliente con objeciones reales, la sala observa y devuelve.", zoom_url: null, recording_id: null, open_to_guests: false, published: true },
  { id: "s3", starts_at: at("2026-10-13"), kind: "clase", subject: "marketing", title: "Taller: tu oferta hecha pieza", teacher: "Ingrid", teacher_id: null, description: "Se diseña en vivo. Sales del martes con tu flyer o tu post terminado y publicado.", zoom_url: null, recording_id: null, open_to_guests: false, published: true },
  { id: "s5", starts_at: at("2026-10-20"), kind: "clase", subject: "oratoria", title: "Decirlo en voz alta", teacher: "Holman", teacher_id: "m-holman", description: "Respiración, ritmo y mirada. Primer contacto con el poder de la música aplicado a la voz propia.", zoom_url: null, recording_id: null, open_to_guests: false, published: true },
  { id: "s6", starts_at: at("2026-10-23"), kind: "practica", subject: "oratoria", title: "Práctica de oratoria: tablero", teacher: null, teacher_id: null, description: "Cinco minutos por persona, de pie, con devolución de la sala.", zoom_url: null, recording_id: null, open_to_guests: false, published: true },
  { id: "s7", starts_at: at("2026-10-27"), kind: "masterclass", subject: "abierta", title: "Lo que la gente decide antes de comprarte", teacher: "Holman", teacher_id: "m-holman", description: null, zoom_url: null, recording_id: null, open_to_guests: true, published: true },
];

export const LIBRARY: EcosLibraryItem[] = [
  { id: "c1", title: "Corazón de Elefante — el método", description: "Los cinco valores, las tres fuerzas y el camino Sentido → Marca → Sistema.", kind: "curso", url: null, cover_url: null, unlock_month: 0, published: true, sort_order: 0, parent_id: null, bunny_video_id: null, skill: null, abierto_hasta: "2099-01-01T00:00:00Z" },
  { id: "c1l1", title: "Lección 1 · Por qué un elefante", description: null, kind: "curso", url: "https://example.com/c1l1", cover_url: null, unlock_month: 0, published: true, sort_order: 1, parent_id: "c1", bunny_video_id: null, skill: "oratoria" },
  { id: "c1l2", title: "Lección 2 · Las tres fuerzas", description: null, kind: "curso", url: "https://example.com/c1l2", cover_url: null, unlock_month: 0, published: true, sort_order: 2, parent_id: "c1", bunny_video_id: null, skill: "ventas" },
  { id: "c2", title: "Coaching Musical: tu voz", description: "Respiración, ritmo y presencia. El poder de la música aplicado a hablar.", kind: "curso", url: "https://example.com/c2", cover_url: null, unlock_month: 3, published: true, sort_order: 3, parent_id: null, bunny_video_id: null, skill: "oratoria" },
  { id: "c3", title: "Marca con Huella — taller completo", description: "Naming, posicionamiento y storytelling: el taller de marca de HGG grabado.", kind: "curso", url: null, cover_url: null, unlock_month: 6, published: true, sort_order: 4, parent_id: null, bunny_video_id: null, skill: "marketing" },
  { id: "g1", title: "Sesión piloto: ¿qué es vender? (8 sep)", description: "Con Zack. 58 min.", kind: "grabacion", url: "https://example.com/g1", cover_url: null, unlock_month: 0, published: true, sort_order: 5, parent_id: null, bunny_video_id: null, skill: "ventas" },
];

const PRICES: Record<string, number | null> = { c1: null, c2: 197, c3: 497 };
const ACCESS = new Set(["c1", "c2"]);
export const CATALOG: CatalogItem[] = LIBRARY.map(({ id, title, description, kind, cover_url, unlock_month, sort_order, parent_id, skill }) => ({
  id, title, description, kind, cover_url, unlock_month, sort_order, parent_id, skill,
  price_usd: PRICES[id] ?? null, has_access: kind !== "curso" || ACCESS.has(parent_id ?? id),
}));

export const RETOS: EcosReto[] = [
  { id: "r1", month: "2026-10-01", skill: "ventas", title: "Tu oferta en 90 segundos", description: "Dicha frente a la sala, sin leer, en cualquiera de las dos prácticas de octubre.", active: true },
  { id: "r0", month: "2026-09-01", skill: "oratoria", title: "Preséntate en 30 segundos", description: null, active: true },
];

export const DIRECTORY: DirectoryEntry[] = [
  { id: "m2", name: "Laura Pineda", city: "Houston", country: "Estados Unidos", business: "Diseñadora de interiores", level_ventas: 2, level_marketing: 3, level_oratoria: 1, badges: ["primera_clase", "racha_4"], since: "2026-09-02T00:00:00Z" },
  { id: "m3", name: "Andrés Cifuentes", city: "Miami", country: "Estados Unidos", business: "Contador para pequeños negocios", level_ventas: 3, level_marketing: 1, level_oratoria: 2, badges: ["primera_clase", "fundador"], since: "2026-09-03T00:00:00Z" },
  { id: "m4", name: "Mariana Torres", city: "Los Ángeles", country: "Estados Unidos", business: "Coach de bienestar", level_ventas: 1, level_marketing: 2, level_oratoria: 4, badges: ["primera_clase", "nivel_5"], since: "2026-09-05T00:00:00Z" },
  { id: "m-holman", name: "Holman Orjuela", city: "Nueva York", country: "Estados Unidos", business: "Coach expansivo y estratega de marca", level_ventas: 4, level_marketing: 3, level_oratoria: 6, badges: ["primera_clase", "racha_4", "racha_12", "nivel_5", "fundador"], since: "2026-06-10T00:00:00Z" },
];

export const CLUB_MOCK: ClubMockData = {
  sessions: SESSIONS,
  material: [
    { id: "m1", teacher_id: "t-zack", teacher_name: "Zack", subject: "ventas", title: "Guía: tu oferta en 90 segundos", description: "La estructura que usamos en clase, para practicarla en casa.", file_path: "t-zack/guia.pdf", file_name: "guia-oferta.pdf", url: null, created_at: "2026-10-09T23:00:00Z" },
    { id: "m2", teacher_id: "t-ingrid", teacher_name: "Ingrid", subject: "marketing", title: "Plantillas de contenido", description: null, file_path: null, file_name: null, url: "https://www.canva.com/", created_at: "2026-10-16T23:00:00Z" },
    { id: "m3", teacher_id: "holman", teacher_name: "Holman", subject: "oratoria", title: "Ejercicios de respiración", description: "Cinco minutos antes de hablar en público.", file_path: "holman/respiracion.pptx", file_name: "respiracion.pptx", url: null, created_at: "2026-10-06T23:00:00Z" },
  ],
  reconocimientos: { meses: 2, dos_meses: "2026-12-01T17:00:00Z" },
  settings: {
    zoom_url: "https://zoom.us/j/82419277301",
    zoom_passcode: "ECOS10",
    horario: "Martes y viernes · 7:00 pm (hora del Este)",
    whatsapp_group_url: "https://chat.whatsapp.com/ejemplo",
    network_url: "https://app.delegawork.com/network",
    bunny_library_id: "",
    founder_cap: "20",
    trial_end: "2026-10-31T23:59:59-05:00",
  },
  library: LIBRARY.filter((i) => i.kind !== "curso" || ["c1", "c1l1", "c1l2", "c2"].includes(i.id)),
  catalog: CATALOG,
  retos: RETOS,
  directory: DIRECTORY,
  aperturasAgenda: { mes: 3, total: 7 },
  referidos: [
    { nombre: "Laura G.", estado: "prueba", desde: "2026-10-02T15:00:00Z" },
    { nombre: "Andrés M.", estado: "activo", desde: "2026-09-21T15:00:00Z" },
    { nombre: "Sofía R.", estado: "activo", desde: "2026-09-12T15:00:00Z" },
    { nombre: "Camilo P.", estado: "cancelado", desde: "2026-08-30T15:00:00Z" },
  ],
  personas: [
    { nombre: "Cristian Echeverría", whatsapp: "+57 310 555 0101", masterclass: { fecha: "2026-10-27T15:00:00Z", asistio: false }, claridad: null, club: null, compra: null, ultima: "2026-10-27T15:00:00Z" },
    { nombre: "Paula Restrepo", whatsapp: "+57 300 555 0199", masterclass: { fecha: "2026-10-20T15:00:00Z", asistio: true }, claridad: { fecha: "2026-10-30T19:00:00Z", estado: "agendada" }, club: null, compra: null, ultima: "2026-10-24T15:00:00Z" },
    { nombre: "Laura G.", whatsapp: null, masterclass: null, claridad: null, club: { fecha: "2026-10-02T15:00:00Z", estado: "prueba" }, compra: null, ultima: "2026-10-02T15:00:00Z" },
    { nombre: "Andrés Morales", whatsapp: "+1 305 555 0144", masterclass: null, claridad: { fecha: "2026-09-18T19:00:00Z", estado: "asistio" }, club: { fecha: "2026-09-21T15:00:00Z", estado: "activo" }, compra: { fecha: "2026-09-25T15:00:00Z", total: 300 }, ultima: "2026-09-25T15:00:00Z" },
    { nombre: "Sofía R.", whatsapp: null, masterclass: null, claridad: null, club: { fecha: "2026-09-12T15:00:00Z", estado: "activo" }, compra: null, ultima: "2026-09-12T15:00:00Z" },
    { nombre: "Camilo P.", whatsapp: null, masterclass: null, claridad: null, club: { fecha: "2026-08-30T15:00:00Z", estado: "cancelado" }, compra: null, ultima: "2026-08-30T15:00:00Z" },
  ],
  datosPago: null,
};

export const MEMBER: EcosMember = {
  id: "m-holman", email: "holman@ejemplo.com", name: "Holman Orjuela", status: "activo",
  // En la vista previa Holman es profesor para poder ver «Mis clases». Los
  // miembros de ejemplo se generan a partir de esta ficha, y `m()` lo apaga.
  teacher: true,
  cortesia: false, price_usd: 47, founder: true, plan: "mensual",
  started_at: "2026-06-10T00:00:00Z", current_period_end: "2026-11-01T05:00:00Z", cancelled_at: null, inactive_since: null,
  stripe_customer_id: "cus_demo", stripe_subscription_id: "sub_demo", referred_by: null, referral_code: "K7MPQ2XA",
  free_months_earned: 1, free_months_used: 0, whatsapp: "+1 917 555 0100", city: "Nueva York", country: "Estados Unidos",
  business: "Coach expansivo y estratega de marca", goal: "Vivir de lo que amo y que la comunidad crezca", show_in_directory: true, created_at: "2026-06-10T00:00:00Z",
};

export const PROGRESS: Progress = {
  xp: { ventas: 340, marketing: 215, oratoria: 560 },
  streak: 13,
  badges: [
    { badge: "primera_clase", at: "2026-06-16T00:00:00Z" }, { badge: "fundador", at: "2026-06-10T00:00:00Z" },
    { badge: "racha_4", at: "2026-07-10T00:00:00Z" }, { badge: "racha_12", at: "2026-09-04T00:00:00Z" }, { badge: "nivel_5", at: "2026-09-01T00:00:00Z" },
  ],
  attended: ["s9"], retos_done: ["r0"], viewed: ["g1"], months_active: 3, referrals_total: 4, referrals_active: 3,
};

const ok = async () => ({ error: null as string | null });
export const CLUB_CTX: ClubContextValue = {
  member: MEMBER, progress: PROGRESS, loading: false, isActive: true,
  refresh: async () => {}, signUp: async () => ({ error: null, needsConfirm: false }),
  startCheckout: async () => ({ error: null as string | null, clientSecret: null }),
  openPortal: ok, updateProfile: ok,
  markAttendance: async () => ({ error: null, points: 30 }), markViewed: async () => ({ error: null, points: 5 }), markReto: async () => ({ error: null, points: 50 }),
};

// ---- Admin ----
const m = (id: string, name: string, email: string, status: EcosMember["status"], founder: boolean, started: string | null, referred_by: string | null, code: string, extra: Partial<EcosMember> = {}): EcosMember => ({
  ...MEMBER, teacher: false, cortesia: false, id, name, email, status, founder, started_at: started, current_period_end: started ? "2026-11-01T05:00:00Z" : null,
  cancelled_at: status === "cancelado" ? "2026-09-10T00:00:00Z" : null, inactive_since: status === "activo" || status === "pendiente" ? null : "2026-09-10T00:00:00Z",
  stripe_customer_id: null, stripe_subscription_id: status === "pendiente" ? null : `sub_${id}`, referred_by, referral_code: code,
  free_months_earned: 0, free_months_used: 0, created_at: started ?? "2026-09-12T00:00:00Z", ...extra,
});

/** Fecha ISO de hace n días (negativo = en n días). */
const hace = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

export const ADMIN_MOCK: Record<string, unknown[]> = {
  cuentas_sin_membresia: [
    { id: "u-ingrid", email: "ingrid@ejemplo.com", name: "Ingrid", created_at: "2026-09-22T15:00:00Z" },
    { id: "u-invitado", email: "amigo@ejemplo.com", name: "Juan Pérez", created_at: "2026-09-21T18:30:00Z" },
  ],
  hgg_referrers: [
    { id: "m-holman", code: "K7MPQ2XA", approved: true,  created_at: "2026-06-10T00:00:00Z" },
    { id: "m2",       code: "PQ2XK7MA", approved: true,  created_at: "2026-09-02T00:00:00Z" },
    { id: "m-ext",    code: "TRB9WD",   approved: true,  created_at: "2026-09-20T00:00:00Z" },
  ],
  hgg_commissions: [
    { id: 1, referrer_id: "m-holman", source: "club",     source_id: "in_2", buyer_id: "m2", buyer_email: "laura@ejemplo.com",   buyer_name: "Laura Pineda",     concept: "Membresia de ECOS", base_amount: 47,  pct: 10, amount: 4.70,  referrer_kind: "embajador", status: "pendiente", paid_at: null, created_at: "2026-09-10T00:00:00Z" },
    { id: 2, referrer_id: "m-holman", source: "club",     source_id: "in_3", buyer_id: "m3", buyer_email: "andres@ejemplo.com",  buyer_name: "Andrés Cifuentes", concept: "Membresia de ECOS", base_amount: 470, pct: 10, amount: 47.00, referrer_kind: "embajador", status: "pendiente", paid_at: null, created_at: "2026-09-03T00:00:00Z" },
    { id: 3, referrer_id: "m2",       source: "producto", source_id: "stripe_pi_9", buyer_id: null, buyer_email: "sofia@ejemplo.com", buyer_name: "Sofía Mejía", concept: "Marca con Huella",  base_amount: 890, pct: 10, amount: 89.00, referrer_kind: "embajador", status: "pagada",    paid_at: "2026-09-15T00:00:00Z", created_at: "2026-09-12T00:00:00Z" },
    { id: 4, referrer_id: "m-ext",    source: "producto", source_id: "stripe_pi_7", buyer_id: null, buyer_email: "diego@ejemplo.com", buyer_name: "Diego Ramírez", concept: "Sesión de Claridad", base_amount: 120, pct: 10, amount: 12.00, referrer_kind: "afiliado",  status: "pendiente", paid_at: null, created_at: "2026-09-18T00:00:00Z" },
  ],
  ecos_members: [
    { id: "m-zack", email: "zack@ejemplo.com", name: "Zack", status: "pendiente", teacher: true, cortesia: false, price_usd: 0, founder: false, plan: "mensual", started_at: null, current_period_end: null, cancelled_at: null, inactive_since: null, stripe_customer_id: null, stripe_subscription_id: null, referred_by: null, referral_code: null, free_months_earned: 0, free_months_used: 0, whatsapp: null, city: "Houston", country: "Estados Unidos", business: "Cierre de ventas", goal: null, show_in_directory: true, created_at: "2026-09-18T00:00:00Z" },
    MEMBER,
    m("m2", "Laura Pineda", "laura@ejemplo.com", "activo", true, "2026-09-02T00:00:00Z", "m-holman", "PQ2XK7MA", { city: "Houston", business: "Diseñadora de interiores", whatsapp: "+1 713 555 0101" }),
    m("m3", "Andrés Cifuentes", "andres@ejemplo.com", "activo", true, "2026-09-03T00:00:00Z", "m-holman", "XA7KQ2MP", { city: "Miami", business: "Contador", plan: "anual", price_usd: 470 }),
    m("m4", "Mariana Torres", "mariana@ejemplo.com", "activo", true, "2026-09-05T00:00:00Z", null, "MPXAK72Q", { city: "Los Ángeles", business: "Coach de bienestar", de_campana: true, campana: { utm_source: "instagram", utm_medium: "paid", utm_campaign: "ecos-octubre" } }),
    m("m5", "Carlos Restrepo", "carlos@ejemplo.com", "pausado", true, "2026-09-06T00:00:00Z", "m2", "2QXAMPK7", { city: "Houston", business: "Contratista" }),
    m("m6", "Sofía Mejía", "sofia@ejemplo.com", "pendiente", true, null, null, "K72QMPXA", { city: "Orlando", business: "Fotógrafa" }),
    m("m8", "Valentina Cruz", "valentina@ejemplo.com", "pendiente", false, null, "m-holman", "Q2MPXAK7", { city: "Dallas", business: "Nutricionista", prueba_hasta: new Date(Date.now() + 9 * 86400000).toISOString(), created_at: new Date(Date.now() - 5 * 86400000).toISOString() }),
    m("m7", "Diego Ramírez", "diego@ejemplo.com", "cancelado", false, "2026-08-01T00:00:00Z", null, "AQ7XKMP2", { city: "Chicago", business: "Barbero" }),
  ],
  ecos_sessions: SESSIONS,
  ecos_library: LIBRARY,
  ecos_retos: RETOS,
  ecos_settings: Object.entries(CLUB_MOCK.settings).map(([key, value]) => ({ id: key, key, value, updated_at: "2026-09-14T00:00:00Z" })),
  hgg_academy_lista: [
    { id: "aca-1", nombre: "Lucía Herrera", email: "lucia@ejemplo.com", whatsapp: "+57 300 555 0110", ref: null, campana: null, notas: null, created_at: hace(1) },
    { id: "aca-2", nombre: "Andrés Molina", email: "andres@ejemplo.com", whatsapp: "+1 305 555 0111", ref: "K7MPQ2XA", campana: null, notas: "Le interesa oratoria", created_at: hace(3) },
    { id: "aca-3", nombre: "Paula Cárdenas", email: "paula@ejemplo.com", whatsapp: "+34 600 555 012", ref: null, campana: { utm_source: "instagram" }, notas: null, created_at: hace(5) },
  ],
  ecos_guests: [
    { id: 1, session_id: "s0", name: "Paola Ruiz", email: "paola@ejemplo.com", phone: null, whatsapp: "+1 305 555 0102", invited_by: "m2", attended: true, converted_id: null, created_at: "2026-09-13T00:00:00Z" },
    { id: 2, session_id: "s0", name: "Julián Ospina", email: "julian@ejemplo.com", phone: null, whatsapp: null, invited_by: "m3", attended: false, converted_id: null, created_at: "2026-09-13T00:00:00Z" },
    { id: 3, session_id: "s7", name: "Natalia Gómez", email: "natalia@ejemplo.com", phone: null, whatsapp: "+1 786 555 0103", invited_by: "m4", attended: false, converted_id: null, created_at: "2026-09-14T00:00:00Z" },
    { id: 4, session_id: "s7", name: "Natalia Gómez", email: "natalia@ejemplo.com", phone: null, whatsapp: "+1 786 555 0103", invited_by: null, attended: false, converted_id: null, created_at: hace(10), campana: { utm_source: "instagram", utm_medium: "paid", utm_campaign: "masterclass-nov" } },
    { id: 5, session_id: "s7", name: "Camila Ríos", email: "camila@ejemplo.com", phone: null, whatsapp: "+57 300 555 0104", invited_by: null, attended: false, converted_id: null, created_at: hace(6), campana: { utm_source: "tiktok", utm_medium: "paid" } },
    { id: 6, session_id: "s7", name: "Pedro León", email: "pedro@ejemplo.com", phone: null, whatsapp: "+57 310 555 0105", invited_by: null, attended: false, converted_id: null, created_at: hace(7) },
  ],
  ecos_payments: [
    { id: "in_1", stripe_invoice_id: "in_1", member_id: "m-holman", amount_usd: 47, plan: "mensual", paid_at: "2026-08-10T00:00:00Z" },
    { id: "in_2", stripe_invoice_id: "in_2", member_id: "m-holman", amount_usd: 47, plan: "mensual", paid_at: "2026-09-10T00:00:00Z" },
    { id: "in_3", stripe_invoice_id: "in_3", member_id: "m3", amount_usd: 470, plan: "anual", paid_at: "2026-09-03T00:00:00Z" },
    { id: "in_4", stripe_invoice_id: "in_4", member_id: "m7", amount_usd: 47, plan: "mensual", paid_at: "2026-08-01T00:00:00Z" },
    // Los dos casos que cambian el reparto: el mes gratis del fundador no deja
    // nada, y el cupón deja la mitad. Así se ve en la vista previa qué pasa.
    { id: "in_5", stripe_invoice_id: "in_5", member_id: "m4", amount_usd: 0, plan: "mensual", paid_at: "2026-09-05T00:00:00Z" },
    { id: "in_6", stripe_invoice_id: "in_6", member_id: "m2", amount_usd: 23.5, plan: "mensual", paid_at: "2026-09-12T00:00:00Z" },
  ],
  // Tablero de números: ventas de la tienda y citas, con fechas recientes
  // para que se vean en «30 días».
  manual_sales: [
    { id: "stripe_pi_a", date: hace(3).slice(0, 10), created_at: hace(3), amount: 997, status: "Aprobado", service_id: "sentido-elite", client_email: "camila@ejemplo.com", ref_code: null },
    { id: "stripe_pi_b", date: hace(9).slice(0, 10), created_at: hace(9), amount: 697, status: "Aprobado", service_id: "sentido-pro", client_email: "paola@ejemplo.com", ref_code: "PQ2XK7MA" },
    { id: "stripe_pi_c", date: hace(12).slice(0, 10), created_at: hace(12), amount: 1, status: "Aprobado", service_id: "test-1usd", client_email: "holman@ejemplo.com", ref_code: null },
  ],
  // Una venta registrada en Torre → Finanzas (pago por transferencia).
  hgg_fin_filas: [
    { id: "ff_demo", periodo_id: "fin_demo", datos: { tipo: "real", fecha: hace(1).slice(0, 10), cliente: "Elizabeth", servicio: "Marca con Huella", usd: 100, tasa: 4000, cop_directo: null, anticipo: 400000, fecha_anticipo: hace(1).slice(0, 10), vendedor: "Holman", por_tienda: false } },
  ],
  hgg_citas: [
    { email: "natalia@ejemplo.com", created_at: hace(8), inicio: hace(6), tipo: "claridad", estado: "asistio", etapa: "cliente", ref_code: null, campana: { utm_source: "instagram", utm_medium: "paid", utm_campaign: "masterclass-nov" } },
    { email: "paola@ejemplo.com", created_at: hace(14), inicio: hace(12), tipo: "claridad", estado: "asistio", etapa: "cliente", ref_code: "PQ2XK7MA" },
    { email: "julian@ejemplo.com", created_at: hace(5), inicio: hace(2), tipo: "claridad", estado: "asistio", etapa: "propuesta", ref_code: null },
    { email: "camila@ejemplo.com", created_at: hace(2), inicio: hace(-3), tipo: "claridad", estado: "agendada", etapa: "nuevo", ref_code: null, campana: { utm_source: "tiktok", utm_medium: "paid" } },
    { email: "pedro@ejemplo.com", created_at: hace(4), inicio: hace(1), tipo: "claridad", estado: "no_asistio", etapa: "nuevo", ref_code: null },
  ],
  ecos_ranking: [
    { id: "m-holman", name: "Holman Orjuela", xp_ventas: 340, xp_marketing: 215, xp_oratoria: 560, streak: 13, badges: 5 },
    { id: "m4", name: "Mariana Torres", xp_ventas: 60, xp_marketing: 120, xp_oratoria: 330, streak: 2, badges: 2 },
    { id: "m3", name: "Andrés Cifuentes", xp_ventas: 210, xp_marketing: 40, xp_oratoria: 110, streak: 1, badges: 2 },
    { id: "m2", name: "Laura Pineda", xp_ventas: 110, xp_marketing: 230, xp_oratoria: 50, streak: 4, badges: 2 },
  ],
  ecos_attendance_counts: [{ session_id: "s9", n: 4 }, { session_id: "s0", n: 3 }],
  ecos_course_access: [{ id: "m-holman-c2", member_id: "m-holman", library_id: "c2", granted_by: "admin", created_at: "2026-09-01T00:00:00Z" }],
};

// ---- Mi progreso (clientes de HGG) ----
const PROG: Programa = {
  id: "prog-1", user_id: "m-holman", email: "laura@ejemplo.com", nombre: "Laura Pineda",
  producto: "sentido-elite", titulo: "Programa Sentido Elite", etapas: ["Metas", "Mentalidad", "Habilidades", "Hábitos"],
  etapa_actual: 1, meta: "Lanzar mi oferta de acompañamiento para mamás emprendedoras y cerrar mis primeros 3 clientes.",
  meta_fecha: "2026-12-14", sesiones_total: 10, inicio: "2026-09-15", estado: "activo",
  pausado_at: null, terminado_at: null, created_at: "2026-09-15T15:00:00Z",
  sentido: "Acompañar a mamás emprendedoras a vivir de lo que saben, sin dejar de estar con sus hijos.",
  metas: [
    { texto: "Tener mi oferta escrita en una frase", fecha: "2026-10-15", hecha: true },
    { texto: "Cerrar mi primera clienta", fecha: "2026-11-15", hecha: false },
    { texto: "Tres clientas acompañándose conmigo", fecha: "2026-12-14", hecha: false },
  ],
  tarjeta: "Es 14 de diciembre de 2026. Acompaño a mis tres primeras clientas y cada una me paga con gusto, porque les ayudo a ganar con lo que ya saben.",
  creencias: [
    { antes: "Vender es molestar a la gente", ahora: "Vender es ofrecer ayuda a quien la necesita" },
    { antes: "Todavía no sé lo suficiente", ahora: "Ya sé más de lo que mi clienta sabe hoy" },
  ],
  habilidades: [{ nombre: "Ventas", nivel: 3 }, { nombre: "Hablar en público", nivel: 5 }, { nombre: "Contenido en redes", nivel: 4 }],
};
const PROG_2: Programa = {
  ...PROG, id: "prog-2", user_id: "m2", email: "andres@ejemplo.com", nombre: "Andrés Cifuentes",
  producto: "sentido-pro", titulo: "Programa Sentido Pro", sesiones_total: 6, etapa_actual: 0,
  meta: null, meta_fecha: "2027-01-05", inicio: "2026-10-06", estado: "pausado", pausado_at: "2026-10-06T15:00:00Z",
  sentido: null, metas: [], tarjeta: null, creencias: [], habilidades: [],
};
const ses = (id: string, fecha: string, titulo: string, resumen: string, programa_id = "prog-1"): SesionPrograma =>
  ({ id, programa_id, fecha, titulo, resumen, acta_path: `${programa_id}/${id}.pdf`, created_at: `${fecha}T15:00:00Z` });
const comp = (id: string, texto: string, fecha_limite: string, hecho: boolean, sesion_id: string): Compromiso =>
  ({ id, programa_id: "prog-1", sesion_id, texto, fecha_limite, hecho, hecho_at: hecho ? `${fecha_limite}T12:00:00Z` : null, created_at: "2026-09-15T15:00:00Z" });

export const PROCESO_MOCK: ProcesoData = {
  programas: [PROG, PROG_2],
  sesiones: [
    ses("s4", "2026-10-06", "Sesión 4 · Tu historia como marca", "Convertimos tu historia personal en el mensaje central de tu oferta."),
    ses("s3", "2026-09-29", "Sesión 3 · Tus valores en acción", "Elegimos los tres valores que van a guiar cada decisión del negocio."),
    ses("s2", "2026-09-22", "Sesión 2 · Lo que te mueve", "Con la música encontramos el patrón que se repite cuando te frenas."),
    ses("s1", "2026-09-15", "Sesión 1 · Tu punto de partida", "Rueda de la Vida, test de autodescubrimiento y tu meta a 90 días."),
  ],
  compromisos: [
    comp("c5", "Escribir mi oferta en una sola frase y leerla en voz alta cada mañana", "2026-10-13", false, "s4"),
    comp("c4", "Contarle mi historia a dos personas de confianza y anotar qué les llegó", "2026-10-13", false, "s4"),
    comp("c3", "Escribir mis tres valores y un ejemplo de cada uno", "2026-10-06", true, "s3"),
    comp("c2", "Escuchar la canción de la sesión y escribir lo que sentí", "2026-09-29", true, "s2"),
    comp("c1", "Bloquear 30 minutos al día para mi proyecto", "2026-09-22", true, "s1"),
  ],
  mediciones: [
    { id: "md1", programa_id: "prog-1", tipo: "rueda", fecha: "2026-09-15", nota: null, created_at: "2026-09-15T15:00:00Z",
      valores: { salud: 5, amorPropio: 4, pareja: 6, familia: 7, amigos: 5, finanzas: 3, carrera: 4, crecimiento: 6, diversion: 3, espiritualidad: 5 } },
    { id: "md2", programa_id: "prog-1", tipo: "rueda", fecha: "2026-10-06", nota: "Más claridad en propósito", created_at: "2026-10-06T15:00:00Z",
      valores: { salud: 6, amorPropio: 6, pareja: 6, familia: 7, amigos: 6, finanzas: 4, carrera: 7, crecimiento: 8, diversion: 5, espiritualidad: 6 } },
  ],
};

export const PROCESO_VACIO: ProcesoData = { programas: [], sesiones: [], compromisos: [], mediciones: [] };

// ---- Marca con Huella + redes que lleva Sol (nov 2026) ----
const PROG_3: Programa = {
  ...PROG, id: "prog-3", user_id: "m3", email: "valentina@ejemplo.com", nombre: "Valentina Ruiz",
  producto: "marca-pro", titulo: "Marca con Huella Pro", etapas: ["Brief", "Identidad", "Web", "Lanzamiento"],
  etapa_actual: 2, sesiones_total: 12, inicio: "2026-10-20", estado: "activo",
  meta: "Lanzar mi marca de nutrición consciente con landing y primeras 10 consultas agendadas.", meta_fecha: "2027-01-18",
  sentido: null, metas: [], tarjeta: null, creencias: [], habilidades: [],
};
const PROG_4: Programa = {
  ...PROG_3, id: "prog-4", user_id: "m4", email: "mariana@ejemplo.com", nombre: "Mariana Torres",
  producto: "marca-starter", titulo: "Marca con Huella Starter", etapa_actual: 0, sesiones_total: 6, inicio: "2026-11-16",
  meta: null,
};
const SES_MARCA: SesionPrograma[] = [
  ses("sm3", "2026-11-17", "Sesión 3 · Estructura de la landing", "Definimos las secciones de la web y el llamado a la acción.", "prog-3"),
  ses("sm2", "2026-11-03", "Sesión 2 · Identidad visual", "Paleta, tipografías y logo: la marca ya tiene cara.", "prog-3"),
  ses("sm1", "2026-10-20", "Sesión 1 · Brief de marca", "Quién es tu cliente ideal y qué te hace distinta.", "prog-3"),
];

/** Torre → Clientes: los de Sentido y los de Marca. */
export const PROCESO_ADMIN_MOCK: ProcesoData = {
  ...PROCESO_MOCK,
  programas: [PROG_4, PROG_3, ...PROCESO_MOCK.programas],
  sesiones: [...SES_MARCA, ...PROCESO_MOCK.sesiones],
};

/** «Mi progreso» de una clienta de Marca con Huella (con sus redes). */
export const PROCESO_MARCA_MOCK: ProcesoData = {
  programas: [PROG_3],
  sesiones: SES_MARCA,
  compromisos: [
    { id: "cm1", programa_id: "prog-3", sesion_id: "sm3", texto: "Mandar 5 fotos tuyas trabajando para la web y las redes", fecha_limite: "2026-11-24", hecho: false, hecho_at: null, created_at: "2026-11-17T15:00:00Z" },
  ],
  mediciones: [],
};

const sol = "Sol";
export const REDES_MOCK: RedesMock = {
  equipo: [
    { id: "eq1", programa_id: "prog-3", email: "sol@ejemplo.com", nombre: "Sol", rol: "redes", created_at: "2026-11-16T12:00:00Z" },
    { id: "eq2", programa_id: "prog-4", email: "sol@ejemplo.com", nombre: "Sol", rol: "redes", created_at: "2026-11-16T12:00:00Z" },
  ],
  notas: [
    { id: "n2", programa_id: "prog-3", fecha: "2026-11-21", texto: "Esta semana: 3 reels publicados y el calendario de diciembre listo. El reel de la receta tuvo el mejor alcance del mes.", necesita: "Aprobar el carrusel de los 5 mitos y mandar fotos del consultorio.", autor: sol, created_at: "2026-11-21T18:00:00Z" },
    { id: "n1", programa_id: "prog-3", fecha: "2026-11-14", texto: "Perfil optimizado: bio nueva, destacados con la identidad de marca y enlace a la landing.", necesita: null, autor: sol, created_at: "2026-11-14T18:00:00Z" },
  ],
  publicaciones: [
    { id: "p5", programa_id: "prog-3", fecha: "2026-11-26", red: "instagram", tipo: "carrusel", titulo: "Carrusel: 5 mitos de la alimentación consciente", enlace: "https://www.canva.com/", estado: "aprobar", autor: sol, created_at: "2026-11-21T18:00:00Z" },
    { id: "p4", programa_id: "prog-3", fecha: "2026-11-28", red: "tiktok", tipo: "reel", titulo: "Reel: un día comiendo con calma", enlace: null, estado: "diseno", autor: sol, created_at: "2026-11-21T18:00:00Z" },
    { id: "p3", programa_id: "prog-3", fecha: "2026-11-20", red: "instagram", tipo: "reel", titulo: "Reel: la receta de 10 minutos", enlace: "https://www.instagram.com/", estado: "publicada", autor: sol, created_at: "2026-11-20T18:00:00Z" },
    { id: "p2", programa_id: "prog-3", fecha: "2026-11-17", red: "instagram", tipo: "post", titulo: "Post: quién soy y a quién acompaño", enlace: "https://www.instagram.com/", estado: "publicada", autor: sol, created_at: "2026-11-17T18:00:00Z" },
    { id: "p1", programa_id: "prog-3", fecha: "2026-11-14", red: "instagram", tipo: "historia", titulo: "Historias: presentación de la marca nueva", enlace: null, estado: "publicada", autor: sol, created_at: "2026-11-14T18:00:00Z" },
  ],
  numeros: [
    { id: "x2", programa_id: "prog-3", mes: "2026-11-01", red: "instagram", seguidores: 1384, alcance: 9420, mensajes: 23, autor: sol, created_at: "2026-11-21T18:00:00Z" },
    { id: "x1", programa_id: "prog-3", mes: "2026-10-01", red: "instagram", seguidores: 1210, alcance: 4100, mensajes: 9, autor: sol, created_at: "2026-10-31T18:00:00Z" },
    { id: "x3", programa_id: "prog-3", mes: "2026-11-01", red: "tiktok", seguidores: 312, alcance: 5200, mensajes: 4, autor: sol, created_at: "2026-11-21T18:00:00Z" },
  ],
  misClientes: [
    { id: "prog-3", nombre: "Valentina Ruiz", email: "valentina@ejemplo.com", titulo: "Marca con Huella Pro", producto: "marca-pro", etapas: ["Brief", "Identidad", "Web", "Lanzamiento"], etapa_actual: 2, estado: "activo", inicio: "2026-10-20", sesiones_total: 12, sesiones_hechas: 3, rol: "redes" },
    { id: "prog-4", nombre: "Mariana Torres", email: "mariana@ejemplo.com", titulo: "Marca con Huella Starter", producto: "marca-starter", etapas: ["Brief", "Identidad", "Web", "Lanzamiento"], etapa_actual: 0, estado: "activo", inicio: "2026-11-16", sesiones_total: 6, sesiones_hechas: 0, rol: "redes" },
  ],
};

// ---- Contactos (Torre → Clientes) ----
const cto = (id: string, nombre: string, grupo: Contacto["grupo"], etapa: Contacto["etapa"] = "por_contactar", extra: Partial<Contacto> = {}): Contacto =>
  ({ id, nombre, telefono: null, grupo, etapa, proximo: null, notas: null, ultimo_contacto: null, etiquetas: [], origen: "manual", created_at: `2026-10-19T12:00:${id.slice(-2)}Z`, ...extra });

export const CONTACTOS_MOCK: Contacto[] = [
  cto("cto01", "Marta Simbaqueba", "fundador", "contactado", { ultimo_contacto: "2026-10-17T15:00:00Z", proximo: "2026-10-19" }),
  cto("cto02", "Angie Ecuador", "fundador", "conversando", { notas: "Le interesa, pregunta si puede pagar a fin de mes.", proximo: "2026-10-21" }),
  cto("cto03", "Genaro México", "fundador"),
  cto("cto04", "Dennise", "fundador"),
  cto("cto05", "Evelyn", "fundador", "cerrado"),
  cto("cto06", "Diana Fusa", "general", "claridad", { proximo: "2026-10-22" }),
  cto("cto07", "Ingrid", "general"),
  cto("cto08", "Adriana MB", "general", "no_ahora", { notas: "Volver a escribirle en diciembre." }),
  cto("cto09", "Bryan Anaya", "general", "por_contactar", { telefono: "+57 300 000 0000", etiquetas: ["Emprendedor"] }),
  cto("cto10", "Tía Gloria", "general", "base", { telefono: "+573101112233", etiquetas: ["Familia"], origen: "agenda" }),
  cto("cto11", "Andrés Gimnasio", "general", "base", { telefono: "+573204445566", etiquetas: ["Amigo"], origen: "agenda" }),
  cto("cto12", "Paola Contadora", "general", "base", { telefono: "+573157778899", etiquetas: ["Colega", "Emprendedor"], origen: "agenda" }),
  cto("cto13", "Luis Fer", "general", "base", { telefono: "+525512345678", origen: "agenda" }),
];

/** «Mis contactos» del embajador de ejemplo (/ecos/preview/negocio/contactos). */
const ce = (id: string, nombre: string, telefono: string | null, extra: Partial<ContactoEmbajador> = {}): ContactoEmbajador => ({
  id, nombre, telefono, tipo: null, beneficio: null, estado: "sin_contactar", activo: true, notas: null,
  ultimo_contacto: null, origen: "agenda", created_at: `2026-11-0${id.length % 5 + 1}T12:00:00Z`, ...extra,
});
export const CONTACTOS_EMBAJADOR_MOCK: ContactoEmbajador[] = [
  ce("e1", "Marta Simbaqueba", "+573001112233", { tipo: "persona", beneficio: "Sesión de Claridad", estado: "interesado", ultimo_contacto: "2026-11-04T15:00:00Z", notas: "Quiere ordenar su emprendimiento de repostería." }),
  ce("e2", "Panadería La Espiga", "+573104445566", { tipo: "empresa", beneficio: "Una semana en el club", estado: "dudas", ultimo_contacto: "2026-11-03T15:00:00Z", notas: "Preguntó si sirve para su equipo de ventas." }),
  ce("e3", "Genaro México", "+5215512345678", { tipo: "persona", beneficio: "Episodio del podcast", estado: "escrito", ultimo_contacto: "2026-11-05T15:00:00Z" }),
  ce("e4", "Ceci Baltier", "+573209998877", { tipo: "persona", beneficio: "Masterclass", estado: "compro" }),
  ce("e5", "Dani Domínguez", "+573151234567", { tipo: "persona", estado: "no_entendio" }),
  ce("e6", "Ferretería Central", "+573012223344", { tipo: "empresa" }),
  ce("e7", "Sabine", "+34612345678"),
  ce("e8", "Tío Jorge", "+573005556677", { tipo: "persona", estado: "no_ahora" }),
  ce("e9", "Valeria Aponte", "+573118887766"),
  ce("e10", "Carlos (número viejo)", "+573001231231", { activo: false, notas: "Cambió de número, pedirle el nuevo a Marta." }),
  ce("e11", "Diana Fusa", null, { origen: "manual" }),
];

// ---- Entregables con notas por página (dic 2026) ----
const ent = (id: string, version: string, created_at: string, estado: Entregable["estado"] = "revision"): Entregable =>
  ({ id, programa_id: "prog-3", titulo: "Manual de marca", version, archivo_path: `prog-3/${id}.pdf`, paginas: 5, estado, aprobado_at: null, created_at });
const nota = (id: string, entregable_id: string, pagina: number, texto: string, autor: NotaEntregable["autor"] = "cliente", resuelta = false): NotaEntregable =>
  ({ id, entregable_id, programa_id: "prog-3", pagina, texto, autor, autor_nombre: autor === "equipo" ? "Holman" : null, resuelta, created_at: "2026-12-16T18:00:00Z" });

/** Valentina (Marca con Huella) con el manual en dos versiones y algunas notas. */
export function entregablesMock(): EntregablesMock {
  return {
    entregables: [ent("ent-claro", "Versión clara", "2026-12-16T15:00:00Z"), ent("ent-oscuro", "Versión oscura", "2026-12-16T15:01:00Z")],
    notas: [
      nota("en1", "ent-claro", 3, "Me encanta el logo B. ¿Se puede ver con el verde un poco más oscuro?"),
      nota("en2", "ent-claro", 3, "Sí, te lo mostramos en la versión 2 con dos tonos.", "equipo"),
      nota("en3", "ent-claro", 4, "El carbón lo siento muy fuerte para mi marca."),
    ],
    archivos: { "prog-3/ent-claro.pdf": muestraPdf, "prog-3/ent-oscuro.pdf": muestraPdf },
  };
}

// ---- Cuaderno de sesiones (Torre → Sesiones) ----
const lin = (id: string, texto: string, marca: Linea["marca"] = null): Linea => ({ id, texto, marca });
export const APUNTES_MOCK: Apunte[] = [
  { id: "ap1", programa_id: null, persona: null, resumen: null, fecha: "2026-12-27", titulo: "Sesión", estado: "abierto",
    contenido: { plantilla: "primera", vistas: [], preguntas: [], secciones: { llegada: [lin("a1", "Llegó por recomendación de Laura")] } } },
  { id: "ap2", programa_id: null, persona: "Carolina Méndez", fecha: "2026-12-20", titulo: "Sesión 1", estado: "terminado",
    resumen: "Carolina quiere dejar su empleo y vivir de su taller de cerámica. Vimos que ya tiene clientas que le compran cada mes y que le da pena cobrar.",
    contenido: { plantilla: "primera", vistas: [], preguntas: [], secciones: {
      tema: [lin("b1", "Vivir del taller en 90 días", "clave")],
      exploracion: [lin("b2", "«Si cobro más, se van»", "volver")],
      compromisos: [lin("b3", "Escribirles a 5 clientas antes del viernes", "compromiso")],
    } } },
  { id: "ap3", programa_id: "prog-1", persona: null, resumen: null, fecha: "2026-10-06", titulo: "Sesión 4", estado: "terminado",
    contenido: { plantilla: "seguimiento", vistas: [], preguntas: [], secciones: {
      hallazgos: [lin("c1", "«Mi historia es lo que me hace distinta»", "clave")],
      exploracion: [lin("c2", "La relación con su mamá y el dinero", "volver")],
    } } },
];
