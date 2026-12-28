/**
 * Rutas de las dos zonas privadas del sitio. Viven aquí, y solo aquí, para que
 * cambiar la dirección del panel de administración sea tocar UNA línea.
 *
 * Administración: ruta propia, sin enlace en ninguna parte del sitio público.
 * Reduce accidentes — que nadie llegue por casualidad — pero la cerradura
 * real es el rol + RLS. (Brief ECOS, sep 2026.)
 *
 * PROVISIONAL: "torre" es un nombre de trabajo hasta que Holman elija el suyo.
 * Al cambiarlo hay que avisar a Roger y actualizar el marcador en el sitemap
 * si algún día se añade uno (hoy no se lista, y va con noindex).
 */
export const ADMIN_BASE = "/torre";

export const ADMIN = {
  base: ADMIN_BASE,
  login: `${ADMIN_BASE}/entrar`,
  home: ADMIN_BASE,
  transacciones: `${ADMIN_BASE}/transacciones`,
  productos: `${ADMIN_BASE}/productos`,
  vendedores: `${ADMIN_BASE}/vendedores`,
  reportes: `${ADMIN_BASE}/reportes`,
  solicitudes: `${ADMIN_BASE}/solicitudes`,
  resenas: `${ADMIN_BASE}/resenas`,
  instagram: `${ADMIN_BASE}/instagram`,
  auditoria: `${ADMIN_BASE}/auditoria`,
  configuracion: `${ADMIN_BASE}/configuracion`,
  ecos: `${ADMIN_BASE}/ecos`,
  /** Clientes con programa: su proceso (meta, sesiones, actas, compromisos, rueda). */
  clientes: `${ADMIN_BASE}/clientes`,
  /** Cuaderno de sesiones: escribir, elegir la persona y ver su historial. Privado. */
  sesiones: `${ADMIN_BASE}/sesiones`,
  /** Pendientes del equipo: tablero de tareas por cliente (Holman y Sol). */
  tareas: `${ADMIN_BASE}/tareas`,
  /** Email marketing con Resend: redactar, contactos, historial, bloqueados. */
  correos: `${ADMIN_BASE}/correos`,
  /** Agenda propia: citas (mini-CRM), horario semanal y bloqueos. */
  agenda: `${ADMIN_BASE}/agenda`,
  /** Finanzas: proyección y ejecución real del mes (ventas, costos, deudas, flujo). Solo super/admin, cada quien las suyas. */
  finanzas: `${ADMIN_BASE}/finanzas`,
  /** Tests de coach: página que elige cuál abrir (dentro del panel). */
  test: `${ADMIN_BASE}/test`,
  /** Test de autodescubrimiento (Rueda de la Vida + 5 heridas). Pantalla completa. */
  testAutodescubrimiento: `${ADMIN_BASE}/test/autodescubrimiento`,
  /** Test del patrón del dinero (raíz + patrón + mentalidad). Pantalla completa. */
  testDinero: `${ADMIN_BASE}/test/dinero`,
} as const;

/** ECOS Business Club — zona de miembros. Se entra por "Ingreso al club". */
export const CLUB = {
  landing: "/ecos",
  entrar: "/ecos/entrar",
  invitado: "/ecos/invitado",
  panel: "/ecos/panel",
  clases: "/ecos/panel/clases",
  grabaciones: "/ecos/panel/grabaciones",
  cursos: "/ecos/panel/cursos",
  comunidad: "/ecos/panel/comunidad",
  /**
   * «Negocio»: todo lo del embajador en una sola sección, con tres pestañas.
   * Cómo recomendar (guía y diálogos) · Catálogo (sin precios, PDF) · Comisiones.
   */
  negocio: "/ecos/panel/negocio",
  material: "/ecos/panel/negocio/material",
  catalogo: "/ecos/panel/negocio/material/catalogo",
  recomendar: "/ecos/panel/negocio/recomendar",
  /** Mis contactos: el CRM del embajador (su agenda del celular). */
  contactos: "/ecos/panel/negocio/contactos",
  /** El plan del embajador, paso a paso. */
  referidos: "/ecos/panel/negocio",
  misclases: "/ecos/panel/mis-clases",
  cuenta: "/ecos/panel/cuenta",
  /** Mi progreso: el avance del cliente de HGG (meta, sesiones, compromisos, rueda). */
  proceso: "/ecos/panel/proceso",
  /** ECOS Life dentro del club (hábitos, racha, metas, diario, Biblia): abierto para toda cuenta. */
  vida: "/ecos/panel/vida",
  /** Mis clientes: para quien lleva las redes de clientes de HGG (Sol). Anota avances, piezas y números. */
  equipo: "/ecos/panel/equipo",
  /** Pendientes del equipo: el mismo tablero de tareas de la Torre (Sol). */
  tareas: "/ecos/panel/tareas",
  /** Mi agenda: solo para quien da Sesiones de Claridad del equipo (Zack). */
  agenda: "/ecos/panel/agenda",
  /** Condiciones de la membresía: se aceptan al crear la cuenta. */
  terminos: "/ecos/terminos",
  /** Ayuda pública: cómo entrar, instalar la app, clases, cuenta. */
  ayuda: "/ecos/ayuda",
  /** Activar la membresía (tarjeta) desde el mes gratis. */
  activar: "/ecos/activar",
  /** Pedir el correo para restablecer la contraseña, y ponerla. */
  clave: "/ecos/clave",
  /** Vuelta de Stripe tras el checkout. */
  bienvenida: "/ecos/panel?bienvenida=1",
} as const;

/**
 * Puente público de los embajadores a la agenda: `/agendar?ref=CODIGO` guarda
 * quién trajo a la persona y la lleva a la Sesión de Claridad.
 */
export const AGENDAR = "/agendar";

/**
 * Enlace para quien YA compró sesiones de coaching: lleva a la agenda de
 * sesiones (tipo «cierre»). Distinto de /agendar, que es la Sesión de Claridad
 * gratuita; cada uno tiene su propia tarjeta al compartirlo.
 */
export const SESION = "/sesion";

/** «Reunión con Holman»: reunión general, solo con él (su horario y su Zoom). */
export const REUNION = "/reunion";

/** La oferta que se vende en vivo al final de la masterclass. Sin enlace en el menú. */
export const OFERTA = "/oferta";

/**
 * Página a la que llega la persona DESPUÉS de reservar su Sesión de Claridad:
 * el video de Holman y cómo llegar preparada. Sin enlace en el sitio, fuera del
 * sitemap y con noindex; se comparte solo a quien ya agendó.
 */
export const SESION_RESERVADA = "/sesion-reservada";

/**
 * La masterclass abierta de Holman: el lead magnet del sitio (nombre, correo y
 * WhatsApp a cambio del lugar). Pública e indexable. Los miembros la comparten
 * con su código (?by=CODIGO) y el invitado queda a su nombre. `/ecos/invitado`
 * muestra la misma página.
 */
export const MASTERCLASS = "/masterclass";

/**
 * ECOS Academy, en «Próximamente»: enlazada en el menú (ECOS), fuera del
 * sitemap y con noindex hasta que abra.
 */
export const ACADEMY = "/academy";
