import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "./icons";
import { Reveal } from "./reveal";

// Vitrina de marcas (nov 2026): después de la historia destacada, los sitios de marcas
// que acompañamos, con su captura en un marco de navegador. La gente mira
// imágenes antes que texto. Para sumar una: captura de la portada a 1440×900 en
// public/experiencias/sitios/<id>.jpg y una fila aquí.
// Desde dic 2026 va en una sola línea que corre sola (carrusel continuo); se
// detiene al pasar el cursor y, con «menos movimiento», queda como fila deslizable.
type Proyecto = {
  id: string;
  nombre: string;
  rubro: string;
  /** Quién está detrás (la misma persona de su reseña). Las marcas aliadas no lo llevan. */
  persona?: string;
  url: string;
  /** Color de acento de la marca (borde y nombre). */
  color: string;
};

const PROYECTOS: Proyecto[] = [
  {
    id: "mediavolt",
    nombre: "MediaVolt Solutions",
    rubro: "Comunicación estratégica",
    persona: "Dayana Luna",
    url: "https://mediavolt-solutions.com",
    color: "#7B6CFF",
  },
  {
    id: "nexco",
    nombre: "Nexco",
    rubro: "Agencia de marketing digital",
    persona: "Natalia Sánchez",
    url: "https://nexco-nine.vercel.app",
    color: "var(--nexco)",
  },
  // Marcas aliadas que ayudamos a crear y a las que damos publicidad.
  {
    id: "delegaweb",
    nombre: "DelegaWeb",
    rubro: "Desarrollo web y marketing",
    url: "https://delegaweb.com",
    color: "#4F7BFF",
  },
  {
    id: "delegawork",
    nombre: "DelegaWork",
    rubro: "CRM con IA para agencias",
    url: "https://delegawork.com",
    color: "#9B6BFF",
  },
  {
    id: "mariadelcarmen",
    nombre: "María del Carmen Correa",
    rubro: "Life & Executive Coach",
    url: "https://mariadelcarmencoach.com",
    color: "#C9A45A",
  },
];

function VitrinaCard({ p, copia }: { p: Proyecto; copia?: boolean }) {
  const dominio = p.url.replace(/^https?:\/\//, "");
  return (
    <a
      href={p.url}
      target="_blank"
      rel="noopener noreferrer"
      className="vitrina-card"
      style={{ ["--marca" as string]: p.color }}
      aria-label={`${p.nombre}: abrir su sitio web`}
      // La segunda vuelta del carrusel es solo para que el giro no tenga corte.
      tabIndex={copia ? -1 : undefined}
      aria-hidden={copia || undefined}
    >
      <div className="vitrina-browser">
        <div className="vitrina-bar" aria-hidden="true">
          <span className="vitrina-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="vitrina-url">{dominio}</span>
        </div>
        <div className="vitrina-shot">
          <img
            src={`/experiencias/sitios/${p.id}.jpg`}
            alt={copia ? "" : `Portada del sitio de ${p.nombre}`}
            loading="lazy"
            width={1440}
            height={900}
          />
        </div>
      </div>
      <div className="vitrina-foot">
        <div>
          <div className="vitrina-name">{p.nombre}</div>
          <div className="vitrina-rubro">
            {p.persona ? `${p.persona} · ${p.rubro}` : p.rubro}
          </div>
        </div>
        <span className="vitrina-cta">
          Ver sitio
          <ArrowRightIcon width={13} height={13} />
        </span>
      </div>
    </a>
  );
}

function Vitrina() {
  return (
    <Reveal className="vitrina" role="region" aria-label="Sitios que hemos hecho">
      <div className="vitrina-track">
        {PROYECTOS.map((p) => (
          <VitrinaCard key={p.id} p={p} />
        ))}
        {PROYECTOS.map((p) => (
          <VitrinaCard key={`${p.id}-copia`} p={p} copia />
        ))}
      </div>
    </Reveal>
  );
}

// Las historias, una a la vez, grandes y con su cara (dic 2026). Son textos
// literales (completos o un fragmento) de las reseñas de /experiencias. Para
// sumar a alguien: su foto vertical en public/portada/ y una entrada aquí.
type Historia = { nombre: string; rol: string; foto: string; texto: string };

const HISTORIAS: Historia[] = [
  {
    nombre: "Daniel Domínguez",
    rol: "Asesor Estratégico de Seguros · Estados Unidos",
    foto: "daniel-dominguez",
    texto:
      "Has dedicado mucho tiempo y paciencia y profesionalismo a cada una de nuestras sesiones y gracias a tu guía he podido crecer no solamente profesionalmente sino también en mi desarrollo personal.",
  },
  {
    nombre: "Dayana Luna",
    rol: "MediaVolt Solutions · Colombia",
    foto: "dayana-luna",
    texto:
      "Cuando comenzamos el proceso no tenía una claridad absoluta sobre el rumbo de mi empresa, pero a medida que avanzábamos en las sesiones, fui encontrando poco a poco su verdadero propósito y una visión mucho más clara de hacia dónde quería llevarla.",
  },
  {
    nombre: "Tatiana Acosta",
    rol: "Coach Internacional · España",
    foto: "tatiana-acosta",
    texto:
      "Quiero darle las gracias a Holman por su entrega y su acogida a la hora de acompañarme en mi proceso; tiene una empatía y un mimo en el proceso que me ayudó mucho a dar un paso muy importante para mí.",
  },
  {
    nombre: "Juan David Bernal Niño",
    rol: "Estratega en Mindset · España",
    foto: "juan-david-bernal",
    texto:
      "El trabajar con Holman siempre me da mucha claridad para mis proyectos, su acompañamiento es súper profesional y recomiendo a Holman Global Group LLC con los ojos cerrados.",
  },
  {
    nombre: "Natha Sánchez",
    rol: "Gerente en Marketing Digital · Colombia",
    foto: "natha-sanchez",
    texto:
      "El profesionalismo es increíble, el mejor trato y la mejor estructura. Puedo asegurar que mi visión hacia la vida y el ámbito laboral cambió por completo después de tener el gusto de conocer Holman Global Group LLC.",
  },
  {
    nombre: "Evelyn Rivas",
    rol: "Empresaria Internacional · Brasil",
    foto: "evelyn-rivas",
    texto:
      "Si tengo que resumir mi experiencia con Holman Global Group LLC en una palabra, sería \"maravilloso\" (excelente atención, super certero en cada detalle, de mucha utilidad para mi vida y la de mi hijo); marcó un antes y un después.",
  },
];

const CAMBIO_MS = 7000;
const DESLIZAR_PX = 40;

function Historias() {
  const [index, setIndex] = useState(0);
  const [pausa, setPausa] = useState(false);
  const toqueX = useRef<number | null>(null);
  const total = HISTORIAS.length;
  const mover = (d: number) => setIndex((i) => (i + d + total) % total);

  // Cambia sola; se detiene con el cursor o el foco encima, con la pestaña
  // oculta o si la persona pidió menos movimiento. Cada cambio reinicia la cuenta.
  useEffect(() => {
    if (pausa) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % total);
    }, CAMBIO_MS);
    return () => window.clearInterval(id);
  }, [pausa, index, total]);

  return (
    <div
      className="historias"
      role="group"
      aria-roledescription="carrusel"
      aria-label="Experiencias de clientes"
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) setPausa(true);
      }}
      onBlur={() => setPausa(false)}
    >
      <div
        className="historias-pila"
        onTouchStart={(e) => {
          toqueX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const inicio = toqueX.current;
          toqueX.current = null;
          if (inicio === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? inicio) - inicio;
          if (Math.abs(dx) > DESLIZAR_PX) mover(dx < 0 ? 1 : -1);
        }}
      >
        {HISTORIAS.map((h, i) => (
          <figure
            key={h.foto}
            className={`destacada${i === index ? " activa" : ""}`}
            aria-hidden={i !== index}
            inert={i !== index}
          >
            <img src={`/portada/${h.foto}.webp`} alt={h.nombre} loading="lazy" />
            <div className="destacada-texto">
              <div className="quote-mark" aria-hidden="true">
                &ldquo;
              </div>
              <blockquote>{h.texto}</blockquote>
              <figcaption>
                <div className="destacada-nombre">{h.nombre}</div>
                <div className="destacada-rol">{h.rol}</div>
              </figcaption>
              <Link to="/experiencias" className="btn btn-ghost">
                Ver más experiencias
                <ArrowRightIcon className="arrow" />
              </Link>
            </div>
          </figure>
        ))}
      </div>

      <div className="testimonials-nav">
        <button
          type="button"
          className="testimonials-arrow"
          aria-label="Experiencia anterior"
          onClick={() => mover(-1)}
        >
          <ArrowRightIcon width={14} height={14} />
        </button>
        <div className="testimonials-dots">
          {HISTORIAS.map((h, i) => (
            <button
              key={h.foto}
              type="button"
              className={`testimonials-dot${i === index ? " active" : ""}`}
              aria-label={`Ver la experiencia de ${h.nombre}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className="testimonials-arrow next"
          aria-label="Experiencia siguiente"
          onClick={() => mover(1)}
        >
          <ArrowRightIcon width={14} height={14} />
        </button>
      </div>
    </div>
  );
}

export function Testimonials() {
  return (
    <section id="experiencias" className="testimonials">
      <div className="shell">
        <div className="section-head">
          <div className="meta">
            <div className="eyebrow-row">
              <span className="num">04</span>
              <span className="bar" />
              <span className="eyebrow eyebrow-w">Experiencias</span>
            </div>
            <h2 className="display">
              Personas que decidieron
              <br />
              recorrer el camino.
            </h2>
          </div>
        </div>

        <Reveal>
          <Historias />
        </Reveal>

        <div className="testimonials-sub">Marcas y sitios que acompañamos</div>
        <Vitrina />
      </div>
    </section>
  );
}
