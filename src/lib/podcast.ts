// ECOS Podcast · Vive de aquello que amas.
//
// Es el primer escalón de la escalera de valor de HGG: Podcast (gratis) →
// Club ECOS → Sentido → Marca → Sistema. Aquí vive todo lo que el sitio dice
// del podcast (la sección de la home y la página /podcast leen lo mismo).
//
// Para publicar un episodio nuevo: añadirlo arriba de EPISODIOS con su fecha.
// Mientras la fecha no llegue, la web lo muestra como «Llega el…» con su fecha.
// Cuando el video esté en YouTube, poner su id en `youtube` y se reproduce aquí
// mismo (con youtube-nocookie, permitido en la CSP de vercel.json).

export type Episodio = {
  slug: string;
  titulo: string;
  /** Fecha de estreno (YYYY-MM-DD). Antes de esta fecha sale como «próximo». */
  fecha: string;
  minutos: number;
  resumen: string;
  /** Id del video de YouTube (lo que va después de «v=»). */
  youtube?: string;
  /** Enlace del episodio en Spotify. */
  spotify?: string;
  /** Miniatura propia en /public; si no hay, se usa la portada del show. */
  imagen?: string;
};

/**
 * Enlaces del show. Los que estén vacíos no se pintan: así se pueden ir
 * llenando a medida que cada plataforma lo apruebe (Apple tarda unos días).
 */
export const PODCAST_LINKS = {
  youtube: "https://www.youtube.com/@holmanglobalgroup",
  spotify: "https://open.spotify.com/show/3mqFWecXnMMvqYjkpFZ4ZZ",
  apple: "https://podcasts.apple.com/us/podcast/ecos-podcast-vive-de-aquello-que-amas/id1749792451",
  amazon: "https://music.amazon.com/podcasts/de927182-31ad-4039-a2f4-36eff3e1aa46/ecos-podcast-vive-de-aquello-que-amas",
  // RSS del show (Spotify for Creators), por si hay que darlo de alta en otra
  // plataforma: https://anchor.fm/s/117eaef80/podcast/rss
} as const;

export const PODCAST_PORTADA = "/podcast/portada.jpg";

export const EPISODIOS: Episodio[] = [
  {
    slug: "responsabilidades",
    titulo: "¿Cargas con lo que no te corresponde?",
    fecha: "2027-01-04",
    minutos: 16,
    resumen:
      "Hay personas que llevan años criando a sus hermanos, haciendo el trabajo de otro o manteniendo a toda la familia. Hablamos de dónde vienen esas cargas, cómo se sienten en el cuerpo y cómo ayudar a los demás sin echarte su vida encima. Ingrid cuenta lo que vivió con su pareja anterior y en su casa.",
    imagen: "/podcast/responsabilidades.jpg",
    youtube: "SnrWM6PcT1c",
  },
  {
    slug: "negocios-digitales-2027",
    titulo: "Tu negocio digital en 2027",
    fecha: "2026-12-31",
    minutos: 21,
    resumen:
      "Ingrid cuenta lo que ve venir en redes sociales e inteligencia artificial, y yo te cuento por qué conviene empezar con algo que ya sepas, cómo pasar de un empleo a tu negocio sin pelearte con el trabajo y cómo llevar al mundo digital una profesión presencial.",
    imagen: "/podcast/negocios-digitales-2027.jpg",
    youtube: "a0v536uDVjI",
  },
  {
    slug: "bloopers",
    titulo: "Tenemos más bloopers que podcast",
    fecha: "2026-12-28",
    minutos: 3,
    resumen:
      "Lo que no sale en los episodios: Ingrid y yo nos reímos, nos enredamos con las preguntas, olvidamos quién dice el reto y todavía no logramos decir bien la palabra «podcast».",
    imagen: "/podcast/bloopers.jpg",
    youtube: "A8JTgOzmuKM",
  },
  {
    slug: "especial-graduacion",
    titulo: "Se atrevieron a contar su historia · Especial de graduación",
    fecha: "2026-12-24",
    minutos: 40,
    resumen:
      "Genaro, Ida, José y Evelyn llegaron a ECOS Business Club con ganas de hablar mejor en público, y en su graduación cada uno dio su propio discurso en vivo. Los escuchas completos: la valentía, el cristal con el que miras la vida, la familia y cómo transformar tu historia. Presenta Sol Alarcón y yo hablo del Corazón de Elefante.",
    imagen: "/podcast/especial-graduacion.jpg",
    youtube: "hZTY-d7aMAw",
  },
  {
    slug: "musica-dormir",
    titulo: "¿Cómo usar la música para dormir mejor?",
    fecha: "2026-12-21",
    minutos: 23,
    resumen:
      "Por qué el cerebro sigue prendido cuando te acuestas con el celular, cómo llegué al coaching musical, qué son las ondas theta, delta y binaurales, qué música te activa y cuál te relaja, por qué compongo mi propia música y cómo usar «Sueño Consciente» 30 minutos antes de dormir, sin pantallas.",
    imagen: "/podcast/musica-dormir.jpg",
    youtube: "Bt-fMsLz_ls",
  },
  {
    slug: "enfoque-cierre",
    titulo: "¿Cómo mantener el enfoque al cerrar el año?",
    fecha: "2026-12-17",
    minutos: 16,
    resumen:
      "Cómo cerrar el año sin perder lo que construiste: por qué la disciplina dura cuando nace de quién eres y no de una obligación, disfrutar sin culpa, el dinero en esta época, el círculo en el que te mueves y cuatro tips para llegar a 2027 con enfoque: tu porqué, actuar desde ya como quien quieres ser, preguntarte si lo que haces te acerca o te aleja y seguir tus hábitos con conciencia.",
    imagen: "/podcast/enfoque-cierre.jpg",
    youtube: "WFSKRC-_FlU",
  },
  {
    slug: "alianzas-sol",
    titulo: "¿Cómo crecer con alianzas estratégicas? con Sol Alarcón",
    fecha: "2026-12-14",
    minutos: 36,
    resumen:
      "Con Sol Alarcón, Directora Comercial de HGG: cómo llegó de Venezuela a Colombia y empezó a trabajar en lo digital, qué es una alianza estratégica y en qué se diferencia de referir a alguien, las alianzas que nos han hecho crecer, cómo encontrar socios pensando primero en cómo ayudar y por qué rodearte de una comunidad cambia tu negocio.",
    imagen: "/podcast/alianzas-sol.jpg",
    youtube: "NnAPR_dXIE8",
  },
  {
    slug: "ventas-setter",
    titulo: "¿Por qué todos deberíamos saber vender? con Zack Márquez",
    fecha: "2026-12-10",
    minutos: 24,
    resumen:
      "Con Zack Márquez, el profe de ventas de ECOS Business Club: cómo empezó vendiendo autos y puerta a puerta, qué hace un setter y qué hace un closer, por qué el dueño del negocio también tiene que saber vender, la venta sincera que te trae más clientes y cómo practicar antes de salir a vender de verdad.",
    imagen: "/podcast/ventas-setter.jpg",
    youtube: "Al95dk-hWgA",
  },
  {
    slug: "metas",
    titulo: "¿Cómo ponerte metas que sí cumplas en 2027?",
    fecha: "2026-12-07",
    minutos: 27,
    resumen:
      "Cómo revisar tu año y ponerte metas para 2027 que de verdad puedas cumplir: la cita de claridad contigo misma, empezar por el resultado final y desglosarlo en pasos, por qué una meta tiene que ser medible y posible, lo que puedes lograr en cinco años y cómo manejar la frustración enfocándote en la persona en la que te estás convirtiendo.",
    imagen: "/podcast/metas.jpg",
    youtube: "Ijdd4sSM6k8",
  },
  {
    slug: "autocuidado",
    titulo: "¿Cuidarte también es parte de tu negocio?",
    fecha: "2026-12-03",
    minutos: 22,
    resumen:
      "Por qué el autocuidado también es parte de tu negocio cuando trabajas desde casa: cómo cambia tu energía y tu actitud, la imagen que proyectas a tus clientes, por qué hay personas que se cuidan muchísimo y aun así tienen baja autoestima, y el equilibrio entre cuidarte por fuera y quererte por dentro.",
    imagen: "/podcast/autocuidado.jpg",
    youtube: "J3R74VnUIC8",
  },
  {
    slug: "habitos",
    titulo: "¿Cómo crear un hábito que sí dure?",
    fecha: "2026-11-30",
    minutos: 24,
    resumen:
      "Cómo integrar un hábito nuevo y qué hacer cuando lo sueltas a mitad de camino: la ley de la sustitución, tres claves sencillas (preparar el entorno, ponerle horario y la técnica Pomodoro), cuánto tarda de verdad un hábito, las rachas y las recompensas, y los cuatro hábitos que más le sirven a quien trabaja por su cuenta.",
    imagen: "/podcast/habitos.jpg",
    youtube: "TDFFbI8URjw",
  },
  {
    slug: "dinero-independiente",
    titulo: "¿Qué te enseñaron sobre el dinero?",
    fecha: "2026-11-26",
    minutos: 31,
    resumen:
      "Las dos partes del dinero cuando trabajas por tu cuenta: la lógica (vender todos los días, proyectar y trabajar con porcentajes) y la energética (las creencias que heredamos), con técnicas para reprogramar tu mente, los patrones de familia y los libros que nos ayudaron.",
    imagen: "/podcast/dinero-independiente.jpg",
    youtube: "HWhKQpuU8Lc",
  },
  {
    slug: "como-empezar-podcast",
    titulo: "¿Cómo empezar un podcast?",
    fecha: "2026-11-23",
    minutos: 25,
    resumen:
      "Empezar es más sencillo de lo que parece: romper la barrera mental, estructurar tu podcast como un negocio digital, elegir el formato, no quedarte sin invitados, qué equipo necesitas de verdad y cómo se monetiza con anuncios, patrocinios, membresías y tus propios productos.",
    imagen: "/podcast/como-empezar-podcast.jpg",
    youtube: "MbDfMiNRn3M",
  },
  {
    slug: "experto-para-ensenar",
    titulo: "¿Necesitas ser experto para enseñar?",
    fecha: "2026-11-19",
    minutos: 24,
    resumen:
      "El síndrome del impostor: por qué siempre parece que falta un curso más, monetizar cada curso antes del siguiente, qué pesa más que un título cuando tienes tu propio negocio y cómo ganar confianza con pequeños logros, con el caso de una comunicadora que le temía a la cámara.",
    imagen: "/podcast/experto-para-ensenar.jpg",
    youtube: "n0iV2f4T_Jg",
  },
  {
    slug: "trabajar-solo",
    titulo: "Lo que nadie te cuenta de trabajar solo",
    fecha: "2026-11-16",
    minutos: 23,
    resumen:
      "La parte de ser independiente que casi nadie muestra: por qué no significa estar solo, cómo manejar la soledad, la estructura que nadie te da, reprogramar creencias, por qué la motivación llega después de la acción y cómo decidir sin nadie a quién consultar.",
    imagen: "/podcast/trabajar-solo.jpg",
    youtube: "KORVelbLUCQ",
  },
  {
    slug: "tu-cliente-no-sabe",
    titulo: "Tu cliente no sabe lo que tú sabes",
    fecha: "2026-11-12",
    minutos: 25,
    resumen:
      "Cómo explicar lo que haces para que cualquiera te entienda: el coaching explicado a un niño de 10 años, el marketing explicado con galletas, la pregunta que no conviene hacerle a un cliente, por qué sencillo no es baja calidad y qué te dicen las preguntas y las métricas.",
    imagen: "/podcast/tu-cliente-no-sabe.jpg",
    youtube: "LZRZSD3XvYs",
  },
  {
    slug: "clientes-o-aplausos",
    titulo: "¿Quieres clientes o quieres que te aplaudan?",
    fecha: "2026-11-09",
    minutos: 25,
    resumen:
      "La diferencia entre ser visto y vender: cuándo una publicación viral sirve como anuncio, por qué hablar solo de ti aleja a tus clientes, contar el proceso y no solo el destino, admirar el éxito de otros y encontrar tu propia voz en vez de copiar a otra marca.",
    imagen: "/podcast/clientes-o-aplausos.jpg",
    youtube: "9NFfjJrgdfE",
  },
  {
    slug: "nicho",
    titulo: "¿Cómo encontrar tu nicho?",
    fecha: "2026-11-05",
    minutos: 20,
    resumen:
      "Por qué cuando le vendes a todos terminas no vendiéndole a nadie: cómo definir tu público objetivo, qué hacer si sabes hacer muchas cosas, la diferencia entre industria y nicho, cómo encontré el mío y por qué no cambiar de nicho en cada publicación.",
    imagen: "/podcast/nicho.jpg",
    youtube: "1-SBvYwNaK0",
  },
  {
    slug: "cuanto-cobrar",
    titulo: "¿Cuánto cobrar por lo que sabes?",
    fecha: "2026-11-02",
    minutos: 20,
    resumen:
      "Por qué tantos cobramos menos de lo que vale nuestro trabajo, qué es de verdad un valor agregado, la oferta clara en cuatro partes, la historia de Óscar (un barbero que cobra el doble) y cuándo subir tus precios.",
    imagen: "/podcast/cuanto-cobrar.jpg",
    youtube: "O5rILUzUJj8",
    spotify: "https://open.spotify.com/episode/6awsvjOnqDhySxpmWCN3KX",
  },
  {
    slug: "no-se-que-amo",
    titulo: "¿Y si todavía no sé qué es lo que amo?",
    fecha: "2026-10-29",
    minutos: 13,
    resumen:
      "Cómo encontrar tu vocación cuando ves a otros avanzar: tres pistas para dar con tu área de impacto (en qué te piden ayuda, en qué se te va el tiempo y qué problemas te duele ver en otros), cómo llegué al coaching y la historia de una mamá que creía no saber hacer nada.",
    imagen: "/podcast/no-se-que-amo.jpg",
    youtube: "UruKel_WAlg",
  },
  {
    slug: "vender-sin-sentirte-vendedor",
    titulo: "¿Cómo vender lo que haces sin sentirte vendedor?",
    fecha: "2026-10-26",
    minutos: 23,
    resumen:
      "Por qué nos cuesta tanto vender y cómo hacerlo sin presionar a nadie: tu valía no es tu precio, el embudo de preguntas paso a paso, qué hacer cuando te dicen «lo voy a pensar» y cuando un cliente no te compra.",
    imagen: "/podcast/vender-sin-sentirte-vendedor.jpg",
    youtube: "7347M9YIdtI",
    spotify: "https://open.spotify.com/episode/7g6fXuNdfQiooyjhkhcB82",
  },
  {
    slug: "cancion-cambiar-el-dia",
    titulo: "¿Puede una canción cambiarte el día?",
    fecha: "2026-10-22",
    minutos: 17,
    resumen:
      "Coaching musical: por qué una canción te devuelve en segundos a un recuerdo, qué música escoger según lo que vas a hacer, por qué cuidar lo que escuchas y una pregunta para pensar con calma: si tu vida fuera una canción, ¿qué canción sería?",
    imagen: "/podcast/cancion-cambiar-el-dia.jpg",
    youtube: "RCFZvTgUkKk",
  },
  {
    slug: "miedo-hablar-en-publico",
    titulo: "¿Por qué nos da miedo hablar en público?",
    fecha: "2026-10-19",
    minutos: 18,
    resumen:
      "De dónde viene el miedo a hablar en público y frente a la cámara, cómo se conecta con el juicio y la identidad, para qué sirve un espacio seguro con retroalimentación y tres herramientas para antes de hablar.",
    imagen: "/podcast/miedo-hablar-en-publico.jpg",
    youtube: "wc5_V4yoCq0",
  },
  {
    slug: "vivir-de-lo-que-amas-internet",
    titulo: "¿Se puede vivir de lo que amas desde internet?",
    fecha: "2026-10-15",
    minutos: 13,
    resumen:
      "La diferencia entre trabajar desde casa y tener un negocio digital propio, qué hacer esta semana para empezar, dónde conseguir tus primeros 10 clientes y por qué los clientes son para siempre.",
    imagen: "/podcast/vivir-de-lo-que-amas-internet.jpg",
    youtube: "4z_CYlkgi9E",
  },
  {
    slug: "ia-trabajos",
    titulo: "¿Qué trabajos reemplazará la IA?",
    fecha: "2026-10-12",
    minutos: 21,
    resumen:
      "Desde el papá de Charlie en «Charlie y la fábrica de chocolate» hasta las tiendas sin cajeros y el avión sin piloto: qué trabajos va a transformar la IA y qué se queda en manos humanas.",
    youtube: "o3gGo7la6bY",
  },
  {
    slug: "ia-trampa-o-herramienta",
    titulo: "¿La IA es trampa o herramienta?",
    fecha: "2026-10-08",
    minutos: 15,
    resumen:
      "Ingrid cuenta cómo pasó de sentir que ChatGPT era trampa a usarlo para todo, y Holman pone el foco donde está la diferencia: en cómo la usas.",
    imagen: "/podcast/ia-trampa-o-herramienta.jpg",
    youtube: "IAlc24gIl-Y",
  },
  {
    slug: "que-es-el-coaching",
    titulo: "¿Qué es el coaching?",
    fecha: "2026-10-02",
    minutos: 16,
    resumen:
      "Una herramienta de lenguaje que te lleva a lugares a los que por tu cuenta tardarías años en llegar. Cómo llegó el coaching a nuestras vidas, en qué se diferencia de la terapia y la mentoría, y los saltos cuánticos.",
    imagen: "/podcast/que-es-el-coaching.jpg",
    youtube: "xvtsy785h30",
  },
];

// Fecha local (no UTC): en Colombia, el jueves en la noche ya sería viernes en UTC.
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const yaSalio = (e: Episodio) => e.fecha <= hoy();

export const publicados = () => EPISODIOS.filter(yaSalio);
export const proximos = () => EPISODIOS.filter((e) => !yaSalio(e)).reverse();

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «2 de octubre». */
export function fechaLarga(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]}`;
}

export const enlaceYoutube = (e: Episodio) =>
  e.youtube ? `https://www.youtube.com/watch?v=${e.youtube}` : PODCAST_LINKS.youtube;
