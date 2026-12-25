import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, CheckIcon } from "./icons";
import { Reveal } from "./reveal";

type Service = {
  id: string;
  /** Muestra de lo que recibe (las mismas imágenes de la Tienda). */
  img: string;
  imgAlt: string;
  brand: "hgg";
  titlePre: string;
  titleAccent: string;
  titleSuffix?: string;
  body: string;
  features: string[];
  /** Categoría de la Tienda a la que lleva «Más información» (`/tienda?cat=…`). */
  cat: "sentido" | "marca" | "empresa";
};

// Home más corta (oct 2026): una tarjeta por etapa del camino (Sentido · Marca ·
// Sistema). LLC, webs, campañas y redes viven en la Tienda; aquí solo se nombran
// en la línea de abajo.
// Cuando un `feature` nombra un producto o un tier, debe coincidir literalmente
// con el catálogo de components/tienda.tsx (esta sección enlaza a la tienda).
const SERVICES: Service[] = [
  {
    id: "sesiones",
    cat: "sentido",
    img: "/tienda/sentido-hero.webp",
    imgAlt: "Informe, Rueda de la Vida y seguimiento del programa Sentido",
    brand: "hgg",
    // Brief 13-ago-2026: cambia SOLO el título de esta tarjeta; la descripción,
    // los bullets y el botón se quedan exactamente igual.
    titlePre: "Programa ",
    titleAccent: "Sentido",
    titleSuffix: ".",
    body:
      "Espacios uno-a-uno para encontrar claridad, propósito y dirección creativa. Donde la mente y el corazón se alinean. Con herramientas de coaching musical y técnicas basadas en neurociencia aplicada.",
    features: ["Coaching expansivo", "Coaching musical", "Claridad de propósito"],
  },
  {
    id: "marca",
    cat: "marca",
    img: "/tienda/marca-hero.webp",
    imgAlt: "Ejemplo de logo, sitio web y redes de una marca",
    brand: "hgg",
    titlePre: "Creación de ",
    titleAccent: "marca",
    titleSuffix: ".",
    body:
      "Tres niveles para construir una identidad que te represente: desde la huella esencial hasta un universo de marca completo.",
    features: [
      "Marca con Huella Starter",
      "Marca con Huella Pro",
      "Marca con Huella Elite",
    ],
  },
  {
    id: "sistema",
    // Abre la tienda de empresas completa (DelegaWork + servicios).
    cat: "empresa",
    img: "/tienda/delegawork-hero.webp",
    imgAlt: "Panel de un CRM en computador y celular",
    brand: "hgg",
    titlePre: "Software ",
    titleAccent: "a medida",
    titleSuffix: ".",
    body:
      "La tecnología que tu negocio necesita para vender y organizarse: tu sitio web, un CRM para darle seguimiento a cada cliente y herramientas hechas a la medida de cómo trabajas.",
    features: ["Sitios web", "CRM", "Software a medida"],
  },
];

function onMouseMove(e: MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  const mx = ((e.clientX - r.left) / r.width) * 100;
  const my = ((e.clientY - r.top) / r.height) * 100;
  e.currentTarget.style.setProperty("--mx", `${mx}%`);
  e.currentTarget.style.setProperty("--my", `${my}%`);
}

export function Services() {
  return (
    <section id="servicios" className="services">
      <div className="shell">
        <div className="section-head">
          <div className="meta">
            <div className="eyebrow-row">
              <span className="num">03</span>
              <span className="bar" />
              <span className="eyebrow eyebrow-w">Soluciones</span>
            </div>
            <h2 className="display">
              Nuestras
              <br />
              soluciones.
            </h2>
          </div>
        </div>

        <Reveal stagger className="services-grid">
          {SERVICES.map((s) => (
            <article
              key={s.id}
              className="service"
              data-svc={s.id}
              data-brand={s.brand}
              onMouseMove={onMouseMove}
            >
              <div className="service-foto">
                <img src={s.img} alt={s.imgAlt} width={1600} height={1034} loading="lazy" />
              </div>
              <h3>
                {s.titlePre}
                <span className="accent">{s.titleAccent}</span>
                {s.titleSuffix}
              </h3>
              <p>{s.body}</p>
              <ul>
                {s.features.map((f) => (
                  <li key={f}>
                    <CheckIcon />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to={`/tienda?cat=${s.cat}`} className="service-cta">
                Más información
                <ArrowRightIcon width={14} height={14} />
              </Link>
            </article>
          ))}
        </Reveal>

        <p className="services-mas">
          También creamos tu LLC y, con nuestras marcas aliadas, lanzamos tus
          campañas y manejamos tus redes sociales.{" "}
          <Link to="/tienda">
            Ver todas las soluciones
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </p>
      </div>
    </section>
  );
}
