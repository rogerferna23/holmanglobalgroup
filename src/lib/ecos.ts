/**
 * ECOS Business Club — configuración de negocio y tipos.
 *
 * Todo lo que es una DECISIÓN (precio, plazas, cupo fundador, fecha de la
 * prueba, puntos de XP, insignias) vive aquí para que cambiarlo sea tocar una
 * constante. Los importes que Stripe cobra de verdad salen del Price
 * configurado en Stripe y llegan por webhook — este archivo pinta y calcula;
 * no cobra. Los puntos de XP los aplica el servidor (funciones SQL); aquí solo
 * se muestran.
 *
 * Documento maestro: https://claude.ai/code/artifact/bafa0f68-ee42-4b42-ba9d-5d6a28259ae1
 * Especificación:    https://claude.ai/code/artifact/1aff63f2-ac86-48e0-82f1-4ddf6f14aa6e
 */

export const ECOS = {
  brand: "ECOS",
  category: "Business Club",
  descriptor: "Escuela de Comunicación, Oratoria y Sentido",
  claim: "Las habilidades necesarias para un negocio: vender, comunicar y hablar en público.",

  /**
   * Clases en vivo en pausa (27 dic 2026). Con `true` el sitio y el panel no
   * ofrecen el VIP ni su prueba, no muestran el precio y dicen que las clases
   * vuelven pronto; el Básico sigue abierto. Para reabrir: `false`, clases
   * publicadas en la Torre y los avisos (crons) encendidos otra vez.
   */
  enPausa: true as boolean,

  /** Precio de lista, USD al mes. Se fijó con tres plazas de profesor → $47. */
  priceUsd: 47,
  /** Plan anual: dos meses gratis. */
  priceAnualUsd: 470,
  /** Lo que cobra cada plaza de profesor por miembro activo al mes. */
  plazaUsd: 4,

  /**
   * Miembros fundadores: octubre de regalo con tarjeta. El cupo arranca en 20
   * para que haya urgencia de verdad, y se sube desde Ajustes cuando se llene.
   *
   * Precio congelado (decidido 2026-10-07): el fundador que activa su
   * membresía conserva sus $47 mientras siga activo, aunque el precio de lista
   * suba. En Stripe es natural: si el precio sube se crea un Price nuevo y
   * quien ya está sigue en el suyo. Si cancela y vuelve, entra al precio vigente.
   */
  founderCap: 50,
  /**
   * Fin del mes gratis. Al mediodía, para que Stripe y el sitio digan el mismo
   * día. Era el 1 de noviembre; pasó al jueves 5 (decidido 2026-10-07) para que
   * los fundadores vivan la masterclass del lunes 2 con acceso completo y el
   * cobro no caiga en el fin de semana de Halloween. La que manda es
   * ecos_settings.trial_end (migración 20261020_ecos_cobro_5_noviembre.sql).
   */
  trialEndsAt: "2026-11-05T12:00:00-05:00",
  /** Cómo se nombra esa fecha en los textos de venta. */
  primerCobroTexto: "5 de noviembre",
  /**
   * Prueba gratis para todos los demás (sin cupo de fundador o pasado el mes
   * gratis): días desde que crea su cuenta, sin tarjeta. Espejo de
   * ecos_prueba_dias() en la base, que es la que manda.
   */
  pruebaDias: 7, // 2 dic 2026: vuelve a 7 (del 27 al 30 nov fueron 14 por Black Friday)
  launchDate: "2026-10-01",
  /** Días para recuperar el avance tras dejar de estar activo. */
  graceDays: 14,
  /** Beneficios del miembro sobre los productos de HGG. Nov 2026 (Holman): sin
   *  descuento (precios de lanzamiento); el beneficio es la comisión. Tiene que
   *  coincidir con DESCUENTO_MIEMBRO_PCT de create-payment-intent. */
  descuentoMiembroPct: 0,
  comisionReferidoPct: 10,

  plazas: [
    { id: "ventas", label: "Ventas", teacher: "Zack", day: "Clase con práctica" },
    { id: "marketing", label: "Marketing", teacher: "Ingrid", day: "Clase con preguntas" },
    { id: "oratoria", label: "Oratoria", teacher: "Holman", day: "Clase con práctica" },
    /* Desde el 17 dic 2026 Julio ya no da clases (por ahora): Holman da las
       dos oratorias. En enero se decide el horario. */
  ] as const,

  /**
   * Reparto de lo que queda tras pagos y profesores.
   *
   * Lo que queda es de Holman. Roger cobra su 20% solo sobre los miembros que
   * llegan por sus campañas (pauta), no sobre todos (decidido 2026-10-03).
   * Son valores por defecto: lo que mande es lo guardado en el panel.
   */
  duenio: "Holman",
  campanas: { nombre: "Roger", pct: 20 },

  stripePct: 0.029,
  stripeFixed: 0.3,
  embajadoresPct: 0.04,

  /** Modo RPG — espejo de ecos_xp_for() y de las funciones SQL. */
  xp: {
    clase: 20,
    practica: 30,
    masterclass: 10,
    invitado: 20,
    reto: 50,
    visto: 5,
    referido: 30,
    porNivel: 100,
  },
} as const;

// ---------------------------------------------------------------------------
// Reparto mensual
// ---------------------------------------------------------------------------

export type Reparto = {
  miembros: number; bruto: number; stripe: number; embajadores: number;
  profesores: number; porPlaza: number; sociedad: number;
  /** Qué parte del ingreso vino de miembros de campaña (0 a 1). */
  fraccionCampana: number;
  /** El socio de campañas: su % sobre la parte de la sociedad que trajo la pauta. */
  campanas: { nombre: string; pct: number; monto: number };
  /** El dueño: todo lo demás de la sociedad. */
  duenio: { nombre: string; monto: number };
};

/**
 * Cómo se reparte el dinero del club. Vive en ecos_settings (clave «reparto»)
 * para que Holman lo edite desde el panel: quién ocupa cada plaza, cuánto paga
 * cada una y el porcentaje de cada socio. Si no hay nada guardado, se usan los
 * valores de ECOS.
 *
 * Ojo: esto es la calculadora del reparto, no un sistema de pagos. Cambiar
 * estos números no cobra ni transfiere nada — dice cuánto le toca a cada quien.
 */
export type ConfigReparto = {
  plazaUsd: number;
  /**
   * Qué fracción del ingreso bruto se va en comisiones de embajador.
   *
   * No es la comisión (esa es del 10%): es el promedio sobre TODO el ingreso.
   * Si la mitad de los miembros llega por referido, se paga 10% sobre esa
   * mitad, o sea un 5% del total. Se estima porque hasta que no cierra el mes
   * no se sabe cuántos vinieron referidos.
   */
  embajadoresPct: number;
  plazas: { label: string; teacher: string }[];
  /** A quién va lo que queda de la sociedad. */
  duenio: string;
  /** Quién cobra por las campañas y qué % de lo que dejan sus miembros. */
  campanas: { nombre: string; pct: number };
};

export const REPARTO_POR_DEFECTO: ConfigReparto = {
  plazaUsd: ECOS.plazaUsd,
  embajadoresPct: ECOS.embajadoresPct,
  plazas: ECOS.plazas.map((p) => ({ label: p.label, teacher: p.teacher })),
  duenio: ECOS.duenio,
  campanas: { ...ECOS.campanas },
};

/** Lee la configuración guardada; si está vacía o rota, devuelve la de siempre. */
export function leerReparto(json: string | undefined | null): ConfigReparto {
  if (!json?.trim()) return REPARTO_POR_DEFECTO;
  try {
    // `socios` es el formato de antes (Holman 80 / Roger 20 sobre todo): se
    // toman los nombres, y el % de campañas arranca en el de por defecto.
    const c = JSON.parse(json) as Partial<ConfigReparto> & { socios?: { nombre: string; pct: number }[] };
    const viejos = Array.isArray(c.socios) ? c.socios : [];
    return {
      plazaUsd: Number(c.plazaUsd) > 0 ? Number(c.plazaUsd) : REPARTO_POR_DEFECTO.plazaUsd,
      embajadoresPct: Number.isFinite(Number(c.embajadoresPct)) && Number(c.embajadoresPct) >= 0
        ? Number(c.embajadoresPct)
        : REPARTO_POR_DEFECTO.embajadoresPct,
      plazas: Array.isArray(c.plazas) && c.plazas.length ? c.plazas : REPARTO_POR_DEFECTO.plazas,
      duenio: typeof c.duenio === "string" && c.duenio.trim() ? c.duenio : viejos[0]?.nombre || REPARTO_POR_DEFECTO.duenio,
      campanas: c.campanas && typeof c.campanas.nombre === "string" && Number.isFinite(Number(c.campanas.pct))
        ? { nombre: c.campanas.nombre, pct: Math.max(0, Math.min(100, Number(c.campanas.pct))) }
        : { nombre: viejos[1]?.nombre || REPARTO_POR_DEFECTO.campanas.nombre, pct: REPARTO_POR_DEFECTO.campanas.pct },
    };
  } catch {
    return REPARTO_POR_DEFECTO;
  }
}

/** Parte el dinero de la sociedad: el % de campañas solo sobre lo que trajo la pauta. */
function partirSociedad(sociedad: number, fraccionCampana: number, config: ConfigReparto) {
  const f = Math.max(0, Math.min(1, fraccionCampana || 0));
  const monto = sociedad * f * (config.campanas.pct / 100);
  return {
    fraccionCampana: f,
    campanas: { nombre: config.campanas.nombre, pct: config.campanas.pct, monto },
    duenio: { nombre: config.duenio, monto: sociedad - monto },
  };
}

export function repartoMensual(
  miembrosActivos: number,
  plazasOcupadas?: number,
  precio = ECOS.priceUsd,
  config: ConfigReparto = REPARTO_POR_DEFECTO,
  /** Qué parte de los miembros llegó por campaña (0 a 1). */
  fraccionCampana = 0
): Reparto {
  const nPlazas = plazasOcupadas ?? config.plazas.length;
  const bruto = miembrosActivos * precio;
  const stripe = miembrosActivos * (precio * ECOS.stripePct + ECOS.stripeFixed);
  const embajadores = bruto * config.embajadoresPct;
  const porPlaza = miembrosActivos * config.plazaUsd;
  const profesores = porPlaza * nPlazas;
  const sociedad = Math.max(0, bruto - stripe - embajadores - profesores);
  return {
    miembros: miembrosActivos, bruto, stripe, embajadores, profesores, porPlaza, sociedad,
    ...partirSociedad(sociedad, fraccionCampana, config),
  };
}

/**
 * El reparto de verdad: sobre el dinero que entró, no sobre cuántos miembros hay.
 *
 * Es la diferencia que importa a la hora de pagar. Quien entra con el mes gratis
 * no deja nada ese mes, así que al profesor no le corresponde nada por él; quien
 * usa un cupón deja menos, y el profesor cobra en la misma proporción. Cada plaza
 * vale su parte de cada dólar cobrado (con $4 sobre $47, el 8,5%), venga de donde
 * venga ese dólar.
 *
 * @param cobrado  Suma de las facturas pagadas, en dólares (lo que Stripe cobró de verdad).
 * @param facturas Cuántas facturas fueron, para la comisión fija de $0.30 de cada una.
 * @param comisionesReales Lo que se causó en comisiones del club ese mes (hgg_commissions).
 */
export function repartoSobreIngreso(
  cobrado: number,
  facturas: number,
  plazasOcupadas: number,
  config: ConfigReparto = REPARTO_POR_DEFECTO,
  precio = ECOS.priceUsd,
  /** Comisiones de verdad de ese mes. Sin el dato, se usa el estimado del Reparto. */
  comisionesReales?: number,
  /** Lo cobrado a miembros de campaña ese mes; el % de campañas sale de ahí. */
  cobradoCampana = 0
): Reparto {
  const fraccionCampana = cobrado > 0 ? cobradoCampana / cobrado : 0;
  const bruto = Math.max(0, cobrado);
  const stripe = bruto > 0 ? bruto * ECOS.stripePct + facturas * ECOS.stripeFixed : 0;
  const embajadores = comisionesReales ?? bruto * config.embajadoresPct;
  // La parte de cada plaza es una fracción de lo cobrado, no un fijo por cabeza.
  const porPlaza = bruto * (config.plazaUsd / precio);
  const profesores = porPlaza * plazasOcupadas;
  const sociedad = Math.max(0, bruto - stripe - embajadores - profesores);
  return {
    miembros: precio > 0 ? bruto / precio : 0, bruto, stripe, embajadores, profesores, porPlaza, sociedad,
    ...partirSociedad(sociedad, fraccionCampana, config),
  };
}

/**
 * Dinero en dólares.
 *
 * Por defecto redondea a dólares enteros, que es lo que se quiere en cifras de
 * panel. Con `centavos` muestra los dos decimales: hace falta donde el número
 * es una cantidad que alguien va a pagar de verdad —una comisión de $4.70 no
 * puede verse como «$5», porque entonces la suma de las filas no cuadra con el
 * total y quien la lee deja de confiar en la pantalla.
 */
export function usd(n: number, centavos = false): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    ...(centavos
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumFractionDigits: 0 }),
  });
}

// ---------------------------------------------------------------------------
// Filas de Supabase
// ---------------------------------------------------------------------------

export type MemberStatus = "pendiente" | "activo" | "pausado" | "cancelado";
export type Plan = "mensual" | "anual";
export type Skill = "ventas" | "marketing" | "oratoria";

export const SKILLS: Skill[] = ["ventas", "marketing", "oratoria"];
export const SKILL_LABEL: Record<Skill, string> = { ventas: "Ventas", marketing: "Marketing", oratoria: "Oratoria" };

export type EcosMember = {
  id: string;
  email: string;
  name: string | null;
  status: MemberStatus;
  /** Da una materia: entra sin pagar y edita sus propias clases. */
  teacher: boolean;
  /** Invitado por Holman: entra sin pagar. No es profesor ni cuenta en ingresos. */
  cortesia: boolean;
  price_usd: number;
  founder: boolean;
  plan: Plan;
  started_at: string | null;
  current_period_end: string | null;
  cancelled_at: string | null;
  inactive_since: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  referred_by: string | null;
  referral_code: string | null;
  free_months_earned: number;
  free_months_used: number;
  whatsapp: string | null;
  city: string | null;
  country: string | null;
  business: string | null;
  goal: string | null;
  show_in_directory: boolean;
  /** Fin de su prueba de días gratis (los fundadores usan ECOS.trialEndsAt). */
  prueba_hasta?: string | null;
  /** Plan Básico desde la masterclass (dic 2026): la prueba VIP está guardada y
   *  se empieza CON tarjeta desde /ecos/activar (ecos-checkout da los 7 días). */
  prueba_guardada?: boolean;
  /** Llegó por una campaña pagada: el socio de campañas cobra su % sobre él. */
  de_campana?: boolean;
  campana?: { utm_source?: string; utm_medium?: string; utm_campaign?: string; clic?: string } | null;
  created_at: string;
};

/** Material de estudio que sube un profesor: un archivo (Storage) o un enlace. */
export type EcosMaterial = {
  id: string;
  teacher_id: string;
  teacher_name: string | null;
  subject: SessionSubject;
  title: string;
  description: string | null;
  file_path: string | null;
  file_name: string | null;
  url: string | null;
  created_at: string;
};

/** Pieza de promoción para los embajadores (flyer, video u otra). */
export type EcosPromo = {
  id: string;
  tipo: "flyer" | "video" | "otro";
  titulo: string;
  texto: string | null;
  file_path: string | null;
  file_name: string | null;
  url: string | null;
  orden: number;
  created_at: string;
  /** Hasta cuándo se muestra (piezas de una fecha, como la masterclass). Sin fecha, siempre. */
  hasta?: string | null;
};

/** Reconocimientos: meses en el club y la fecha en que cumplió dos. */
export type MisReconocimientos = { meses: number; dos_meses: string | null };

/** Lo que el miembro puede editar de sí mismo. */
export type MemberProfile = Pick<EcosMember, "name" | "whatsapp" | "city" | "country" | "business" | "goal" | "show_in_directory">;

export type LibraryKind = "curso" | "grabacion" | "recurso";

export type EcosLibraryItem = {
  id: string;
  title: string;
  description: string | null;
  kind: LibraryKind;
  url?: string | null;
  cover_url: string | null;
  unlock_month: number;
  published: boolean;
  sort_order: number;
  /** Lección dentro de un curso. */
  parent_id: string | null;
  /** Video en Bunny Stream (se incrusta dentro del panel). */
  bunny_video_id: string | null;
  skill: Skill | null;
  /** Cursos: precio de venta. Sin precio = incluido para todos los miembros. */
  price_usd?: number | null;
  /** Curso abierto también al plan Básico hasta esta fecha (dic 2026: Música que sana). */
  abierto_hasta?: string | null;
};

export type SessionKind = "clase" | "practica" | "masterclass";
export type SessionSubject = Skill | "abierta";

export type EcosSession = {
  id: string;
  starts_at: string;
  kind: SessionKind;
  subject: SessionSubject;
  title: string;
  /** Nombre a mostrar. */
  teacher: string | null;
  /** De quién es la sesión: quien puede prepararla desde su panel. */
  teacher_id: string | null;
  description: string | null;
  zoom_url: string | null;
  recording_id: string | null;
  open_to_guests: boolean;
  published: boolean;
};

export type EcosReto = {
  id: string;
  month: string;
  skill: Skill;
  title: string;
  description: string | null;
  active: boolean;
};

export type EcosSettings = Record<string, string>;

export const SESSION_KIND_LABEL: Record<SessionKind, string> = {
  clase: "Clase",
  practica: "Práctica",
  masterclass: "Masterclass",
};

export const SUBJECT_LABEL: Record<SessionSubject, string> = {
  ventas: "Ventas", marketing: "Marketing", oratoria: "Oratoria", abierta: "Abierta",
};

// ---------------------------------------------------------------------------
// Modo RPG
// ---------------------------------------------------------------------------

export type Progress = {
  xp: Record<Skill, number>;
  streak: number;
  badges: { badge: string; at: string }[];
  attended: string[];
  retos_done: string[];
  viewed: string[];
  months_active: number;
  referrals_total: number;
  referrals_active: number;
};

export const EMPTY_PROGRESS: Progress = {
  xp: { ventas: 0, marketing: 0, oratoria: 0 },
  streak: 0, badges: [], attended: [], retos_done: [], viewed: [],
  months_active: 0, referrals_total: 0, referrals_active: 0,
};

/** Cada 100 XP un nivel. Espejo de ecos_level(). */
export function levelOf(xp: number): number {
  return Math.max(1, Math.floor(xp / ECOS.xp.porNivel) + 1);
}
/** XP dentro del nivel actual (0–99) para la barra. */
export function levelProgress(xp: number): number {
  return xp % ECOS.xp.porNivel;
}
export function nivelEcos(xp: Record<Skill, number>): number {
  return Math.round((levelOf(xp.ventas) + levelOf(xp.marketing) + levelOf(xp.oratoria)) / 3);
}

export const BADGES: Record<string, { label: string; desc: string; icon: string }> = {
  primera_clase: { label: "Primera clase", desc: "Viniste. Eso ya es más que la mayoría.", icon: "◆" },
  racha_4: { label: "Racha de 4", desc: "Cuatro semanas seguidas.", icon: "🔥" },
  racha_12: { label: "Racha de 12", desc: "Tres meses sin faltar una semana.", icon: "🔥" },
  racha_26: { label: "Racha de 26", desc: "Medio año, semana tras semana.", icon: "🔥" },
  tres_retos: { label: "Tres retos", desc: "Presentaste tres retos frente a la sala.", icon: "★" },
  nivel_5: { label: "Nivel 5", desc: "Nivel 5 en una habilidad.", icon: "▲" },
  nivel_5_x3: { label: "Nivel 5 ×3", desc: "Nivel 5 en las tres habilidades.", icon: "▲" },
  nivel_10: { label: "Nivel 10", desc: "Nivel 10 en una habilidad.", icon: "◈" },
  trajo_3: { label: "Trajo a 3", desc: "Tres personas entraron por ti.", icon: "●" },
  fundador: { label: "Fundador", desc: "Estuviste desde octubre de 2026.", icon: "✦" },
};

// ---------------------------------------------------------------------------
// Bunny Stream
// ---------------------------------------------------------------------------

/**
 * El id de un video de Bunny a partir de lo que se pegue: el id solo o
 * cualquier enlace de Bunny que lo contenga (el de «Embed», el del reproductor
 * o el de la página del video).
 */
export function idVideoBunny(texto: string): string | null {
  const m = texto.trim().match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return m ? m[0].toLowerCase() : null;
}

export function bunnyEmbedUrl(libraryId: string, videoId: string): string {
  return `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}?autoplay=false&preload=true`;
}

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

export function monthsBetween(fromISO: string | null, to = new Date()): number {
  if (!fromISO) return 0;
  const from = new Date(fromISO);
  if (!Number.isFinite(from.getTime())) return 0;
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / (30 * 24 * 3600 * 1000)));
}

/**
 * Fecha en la zona horaria de quien mira, que es la suya, no la nuestra.
 *
 * El navegador ya la convierte solo; lo que se añade es el nombre de la zona
 * (EDT, CDT, PDT…) cuando se muestra la hora. Sin ese dato, alguien en Houston
 * ve «7:00 p.m.» y no sabe si es su hora o la de quien la escribió, y termina
 * preguntando o llegando tarde.
 */
type Acceso = Pick<EcosMember, "status" | "teacher" | "cortesia"> & { founder?: boolean; prueba_hasta?: string | null };

/**
 * Hasta cuándo es gratis para esta persona (en ms), o null si nunca tuvo
 * prueba. Fundador: el fin del mes gratis. Los demás: sus 14 días. Misma regla
 * que ecos_en_prueba() en la base.
 */
export function finDePrueba(m: Acceso | null | undefined): number | null {
  if (!m) return null;
  const suya = m.prueba_hasta ? new Date(m.prueba_hasta).getTime() : 0;
  const mes = m.founder ? new Date(ECOS.trialEndsAt).getTime() : 0;
  const fin = Math.max(suya, mes);
  return fin > 0 ? fin : null;
}

/**
 * Si está usando su prueba gratis (el mes de fundador o sus 14 días): todavía
 * no activa su membresía y no ha llegado su fecha. Lo ve todo, pero sin
 * descuento ni comisión (ver tieneBeneficios).
 */
export function enPrueba(m: Acceso | null | undefined, now = new Date()): boolean {
  const fin = finDePrueba(m);
  return !!m && m.status === "pendiente" && fin !== null && now.getTime() < fin;
}

/** Si su prueba es el mes gratis de fundador (para nombrarla bien en los textos). */
export function esMesGratis(m: Acceso | null | undefined): boolean {
  return !!m?.founder && finDePrueba(m) === new Date(ECOS.trialEndsAt).getTime();
}

/** «mes gratis» o «prueba gratis», según la que tenga. */
export function nombrePrueba(m: Acceso | null | undefined): string {
  return esMesGratis(m) ? "mes gratis" : "prueba gratis";
}

/** Días que le quedan de prueba (redondeado hacia arriba), o 0. */
export function diasDePrueba(m: Acceso | null | undefined, now = new Date()): number {
  const fin = finDePrueba(m);
  return fin ? Math.max(0, Math.ceil((fin - now.getTime()) / 86400000)) : 0;
}

/**
 * Si la persona está dentro del club: paga, da clase, tiene cortesía o está en
 * su mes gratis. Es la misma regla que is_ecos_member() en la base.
 */
export function tieneAcceso(m: Acceso | null | undefined): boolean {
  return !!m && (m.status === "activo" || m.teacher === true || m.cortesia === true || enPrueba(m));
}

/**
 * Si tiene los beneficios de dinero (descuento y comisión). Ya no coincide con
 * el acceso: quien está en su mes gratis ve el club, pero el descuento y la
 * comisión se abren al activar la membresía.
 */
export function tieneBeneficios(m: Acceso | null | undefined): boolean {
  return !!m && (m.status === "activo" || m.teacher === true || m.cortesia === true);
}

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleDateString("es-US", {
    weekday: withTime ? "long" : undefined, day: "numeric", month: "long",
    ...(withTime ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" } : {}),
  });
}

/** Cómo se llama la zona horaria de quien mira. Para explicarlo una sola vez. */
export function zonaHoraria(): string {
  try {
    return new Intl.DateTimeFormat("es-US", { timeZoneName: "long" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? "tu zona horaria";
  } catch {
    return "tu zona horaria";
  }
}

export function isFounderWindowOpen(now = new Date()): boolean {
  return now.getTime() < new Date(ECOS.trialEndsAt).getTime();
}

/** Días que le quedan a un miembro inactivo para recuperar su avance. */
export function graceDaysLeft(inactiveSince: string | null, now = new Date()): number {
  if (!inactiveSince) return ECOS.graceDays;
  const elapsed = (now.getTime() - new Date(inactiveSince).getTime()) / 86400000;
  return Math.max(0, Math.ceil(ECOS.graceDays - elapsed));
}

/** Enlace .ics para agregar una sesión al calendario del teléfono. */
export function icsFor(s: EcosSession, zoom?: string): string {
  const start = new Date(s.starts_at);
  const end = new Date(start.getTime() + 90 * 60000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HGG//ECOS//ES", "BEGIN:VEVENT",
    `UID:${s.id}@ecos.holmanglobalgroup.com`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:ECOS · ${s.title}`, `DESCRIPTION:${(s.description ?? "").replace(/\n/g, " ")}${zoom ? ` Zoom: ${zoom}` : ""}`,
    ...(zoom ? [`URL:${zoom}`] : []), "END:VEVENT", "END:VCALENDAR",
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
}
