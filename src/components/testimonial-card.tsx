import { useEffect, useId, useRef, useState } from "react";
import type { Testimonial } from "@/lib/testimonials";

/** Estrellas de la reseña, tal y como las marcó Holman al subirla (1–5). */
export function Stars({ rating = 5 }: { rating?: number }) {
  const n = Math.min(5, Math.max(1, Math.round(rating)));
  return (
    <div className="stars" aria-label={`${n} de 5 estrellas`}>
      <span aria-hidden="true">{"★".repeat(n)}</span>
      {n < 5 && (
        <span className="stars-off" aria-hidden="true">
          {"★".repeat(5 - n)}
        </span>
      )}
    </div>
  );
}

/**
 * Avatar de la persona: la foto que se subió con la reseña (Supabase Storage) y,
 * si falta o falla la carga, las iniciales sobre el fondo de marca — igual que
 * en Equipo.
 */
export function PersonAvatar({
  t,
  className,
}: {
  t: Testimonial;
  className: string;
}) {
  const [photoOk, setPhotoOk] = useState(true);
  const showPhoto = Boolean(t.photo) && photoOk;
  return (
    <div className={`${className} swatch-${t.swatch}`}>
      {showPhoto ? (
        <img
          src={t.photo}
          alt={t.role ? `${t.name} — ${t.role}` : t.name}
          loading="lazy"
          onError={() => setPhotoOk(false)}
        />
      ) : (
        <span aria-hidden="true">{t.initials}</span>
      )}
    </div>
  );
}

/**
 * Tarjeta de /experiencias: primero la persona (foto grande, nombre y rol) y
 * luego sus palabras. Las reseñas largas muestran las primeras líneas y un
 * «Leer más». Si apenas pasa de ahí se muestra entera: no vale la pena un botón
 * para esconder una o dos líneas.
 */
const LINEAS_SIN_CORTAR = 8;

export function ExperienciaCard({ t }: { t: Testimonial }) {
  const [abierta, setAbierta] = useState(false);
  const [larga, setLarga] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const textoRef = useRef<HTMLParagraphElement>(null);
  const id = useId();

  // Depende del ancho de la tarjeta, así que se mide de nuevo si cambia.
  // Abierta no hay nada escondido que medir: se queda como estaba.
  useEffect(() => {
    const el = textoRef.current;
    if (!el || abierta) return;
    const medir = () => {
      const linea = parseFloat(getComputedStyle(el).lineHeight);
      setLarga(el.scrollHeight > linea * (LINEAS_SIN_CORTAR + 0.5));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [abierta, t.quote]);

  const alternar = () => {
    // Al cerrar una reseña larga, la persona vuelve al comienzo de esa tarjeta.
    if (abierta && cardRef.current && cardRef.current.getBoundingClientRect().top < 90) {
      cardRef.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
    setAbierta(!abierta);
  };

  return (
    <article ref={cardRef} className={`experiencia${larga ? " larga" : ""}${abierta ? " abierta" : ""}`}>
      <header className="experiencia-persona">
        <PersonAvatar t={t} className="experiencia-avatar" />
        <div className="who">
          <h3 className="name">{t.name}</h3>
          {/* Unas llegan con «-» y otras con «·»: se ven iguales, y el punto no empieza línea. */}
          {t.role && <p className="role">{t.role.replace(/\s+[·-]\s+/g, "\u00a0· ")}</p>}
          <Stars rating={t.rating} />
        </div>
      </header>
      <p ref={textoRef} id={id} className="experiencia-quote">
        {t.quote}
      </p>
      {larga && (
        <button
          type="button"
          className="experiencia-mas"
          aria-expanded={abierta}
          aria-controls={id}
          aria-label={`${abierta ? "Leer menos" : "Leer más"} de la reseña de ${t.name}`}
          onClick={alternar}
        >
          {abierta ? "Leer menos" : "Leer más"}
        </button>
      )}
    </article>
  );
}
