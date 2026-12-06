import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTestimonialsByStage } from "@/lib/reviews";
import type { Testimonial } from "@/lib/testimonials";
import { ArrowRightIcon } from "./icons";
import { Reveal } from "./reveal";
import { PersonAvatar, Stars } from "./testimonial-card";

// Brief "Experiencias por etapa" (ago 2026): la sección 06 pasa de un carrusel
// único a tres carruseles pegados —Sentido, Marca y Sistema—, cada uno corriendo
// por su cuenta. Así la persona encuentra el caso parecido al suyo sin tener que
// pasar por todas las reseñas.
//
// Las reseñas salen de Supabase (las sube Holman en /admin/resenas). Una reseña
// sin etapa no aparece aquí: se ve en /experiencias hasta que se le asigne una.
// Si no hubiera ninguna clasificada todavía, la sección cae a un solo carrusel
// con todo, para no quedarse vacía mientras se etiquetan.

// Vitrina de marcas (nov 2026): antes de las reseñas, los sitios de marcas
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

const AUTOPLAY_MS = 6500;
/** Desfase entre carruseles para que no pasen de reseña a la vez. */
const AUTOPLAY_STAGGER_MS = 1200;
const SWIPE_PX = 40;

// En la home cada carrusel lleva solo el nombre de la etapa; la frase de cada
// etapa (STAGES[].lede) se queda para la página /experiencias.
function StageCarousel({
  label,
  items,
  delay,
}: {
  label: string;
  items: Testimonial[];
  delay: number;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const total = items.length;

  // Si la lista cambia de tamaño (llega una reseña publicada), no dejar el
  // índice apuntando fuera del rango.
  useEffect(() => {
    setIndex((i) => (total === 0 ? 0 : Math.min(i, total - 1)));
  }, [total]);

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => (total === 0 ? 0 : (i + delta + total) % total));
    },
    [total]
  );

  // Avance automático: se detiene al pasar el cursor / enfocar los controles,
  // con la pestaña en segundo plano o si el visitante pidió menos movimiento.
  // El `delay` inicial es lo que evita que los tres salten sincronizados.
  useEffect(() => {
    if (paused || total <= 1) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    let interval = 0;
    const start = window.setTimeout(() => {
      interval = window.setInterval(() => {
        if (!document.hidden) setIndex((i) => (i + 1) % total);
      }, AUTOPLAY_MS);
    }, delay);
    return () => {
      window.clearTimeout(start);
      if (interval) window.clearInterval(interval);
    };
  }, [paused, total, delay]);

  if (total === 0) return null;

  return (
    <div
      className="testimonials-stage"
      role="group"
      aria-roledescription="carrusel"
      aria-label={`Experiencias de ${label}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="testimonials-stage-head">
        <span className="testimonials-stage-name">{label}</span>
        <span className="testimonials-stage-count">
          {total} {total === 1 ? "experiencia" : "experiencias"}
        </span>
      </div>

      <div
        className="testimonials-viewport"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          if (start === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? start) - start;
          if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
        }}
      >
        <div
          className="testimonials-track"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {items.map((t, i) => {
            const current = i === index;
            return (
              <article
                key={`${t.name}-${i}`}
                className={`testimonial feature${current ? " is-current" : ""}`}
                role="group"
                aria-roledescription="reseña"
                aria-label={`${i + 1} de ${total}`}
                aria-hidden={!current}
                inert={!current}
              >
                <div className="quote-mark" aria-hidden="true">
                  &ldquo;
                </div>
                <p className="quote">{t.quote}</p>
                <div className="testimonial-meta">
                  <PersonAvatar t={t} className="avatar" />
                  <div className="who">
                    <div className="name">{t.name}</div>
                    {t.role && <div className="role">{t.role}</div>}
                  </div>
                  <Stars rating={t.rating} />
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {total > 1 && (
        <div className="testimonials-nav">
          <button
            type="button"
            className="testimonials-arrow"
            aria-label={`${label}: reseña anterior`}
            onClick={() => go(-1)}
          >
            <ArrowRightIcon width={14} height={14} />
          </button>
          <div className="testimonials-dots">
            {items.map((t, i) => (
              <button
                key={`dot-${t.name}-${i}`}
                type="button"
                className={`testimonials-dot${i === index ? " active" : ""}`}
                aria-label={`${label}: ir a la reseña ${i + 1} de ${total}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="testimonials-arrow next"
            aria-label={`${label}: reseña siguiente`}
            onClick={() => go(1)}
          >
            <ArrowRightIcon width={14} height={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export function Testimonials() {
  const { groups, sinEtapa } = useTestimonialsByStage();

  const conReseñas = groups.filter((g) => g.items.length > 0);

  // Nada clasificado todavía (o migración sin aplicar): un único carrusel con
  // lo que haya, para que la sección no desaparezca del landing.
  const bloques =
    conReseñas.length > 0
      ? conReseñas
      : sinEtapa.length > 0
        ? [{ id: "todas", label: "Experiencias", items: sinEtapa }]
        : [];

  if (bloques.length === 0) return null;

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

        <Vitrina />

        <div className="testimonials-sub">Lo que dicen</div>

        <Reveal stagger className="testimonials-stages">
          {bloques.map((g, i) => (
            <StageCarousel
              key={g.id}
              label={g.label}
              items={g.items}
              delay={i * AUTOPLAY_STAGGER_MS}
            />
          ))}
        </Reveal>

        <div className="testimonials-more">
          <Link to="/experiencias" className="testimonials-more-link">
            Ver más experiencias
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </div>
      </div>
    </section>
  );
}
