import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth, ROLES_ADMIN } from "@/contexts/AuthContext";
import { CLARIDAD_WA_URL } from "@/lib/config";
import { ACADEMY, ADMIN, CLUB } from "@/lib/routes";
import { ArrowRightIcon } from "./icons";

/**
 * Menú (24 dic 2026). Cuatro entradas en el orden en que alguien nos conoce:
 * quiénes somos, qué ofrecemos, el mundo ECOS (club, podcast y Academy) y el blog.
 * Lo que está dentro de cada una se abre al pasar el cursor o al tocarla. A la
 * derecha, el botón de ECOS Club, que al pasar el cursor cambia a «Ingresar» (o
 * «Mi panel» con la sesión abierta), y la Sesión de Claridad en dorado.
 */
type Enlace = { href: string; label: string; nota: string };
type Entrada = { label: string; href?: string; hijos?: Enlace[] };

const MENU: Entrada[] = [
  {
    label: "Nosotros",
    hijos: [
      { href: "/historia", label: "Historia", nota: "El camino que nos trajo aquí" },
      { href: "/experiencias", label: "Experiencias", nota: "Lo que cuentan nuestros clientes" },
    ],
  },
  {
    label: "Tienda",
    hijos: [
      { href: "/tienda?para=emprendedor", label: "Para ti", nota: "Claridad, marca y ventas" },
      { href: "/tienda?para=empresa", label: "Para tu empresa", nota: "Sistemas e inteligencia artificial" },
      { href: "/cursos", label: "Cursos", nota: "Aprende a tu ritmo" },
    ],
  },
  {
    label: "ECOS",
    hijos: [
      { href: CLUB.landing, label: "Club", nota: "Clases en vivo y comunidad" },
      { href: "/podcast", label: "Podcast", nota: "Conversaciones cada semana" },
      { href: ACADEMY, label: "Academy", nota: "Próximamente" },
    ],
  },
  { label: "Blog", href: "/blog" },
];

const rutaDe = (href: string) => href.split("?")[0];

function Flecha() {
  return (
    <svg className="nav-flecha" viewBox="0 0 12 12" width="10" height="10" aria-hidden>
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Nav() {
  // Con sesión abierta «Ingresar» deja de ser una puerta y pasa a ser un atajo.
  const { session, profile } = useAuth();
  const esAdmin = !!profile && ROLES_ADMIN.includes(profile.role);
  // Toda cuenta tiene panel, también la del plan Básico.
  const dentro = !!session;
  const destinoClub = dentro ? CLUB.panel : CLUB.entrar;
  const accionClub = dentro ? "Mi panel" : "Ingresar";

  const { pathname, search } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const conMouse = useRef(false);

  useEffect(() => {
    const onScroll = () => setScrolled((window.scrollY || 0) > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Al cambiar de página se cierra todo.
  useEffect(() => {
    setMobileOpen(false);
    setAbierto(null);
  }, [pathname, search]);

  // Menú del celular: Escape lo cierra y la página de atrás no se mueve.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Submenú del computador: Escape o un toque afuera lo cierran.
  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(null);
    };
    const onDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setAbierto(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [abierto]);

  // «Para ti» y «Para tu empresa» son la misma página: si ya está ahí, sube.
  const alElegir = (href: string) => {
    setMobileOpen(false);
    setAbierto(null);
    if (rutaDe(href) === pathname) window.scrollTo({ top: 0, behavior: "instant" });
  };

  const esActual = (href: string) => {
    const ruta = rutaDe(href);
    return pathname === ruta || pathname.startsWith(`${ruta}/`);
  };
  const entradaActual = (e: Entrada) => (e.href ? esActual(e.href) : !!e.hijos?.some((h) => esActual(h.href)));

  return (
    <nav
      id="nav"
      ref={navRef}
      aria-label="Principal"
      className={`nav${scrolled ? " scrolled" : ""}${mobileOpen ? " menu-open" : ""}`}
    >
      <div className="shell nav-row">
        <Link to="/" className="logo" aria-label="Holman Global Group LLC" onClick={() => alElegir("/")}>
          <img src="/logo-h.png" alt="Holman Global Group" width={42} height={42} className="logo-mark" />
          <span className="logo-text">
            <span className="logo-name">Holman Global Group LLC</span>
            <span className="logo-tag">Coaching, marketing y software</span>
          </span>
        </Link>

        <ul className="nav-links">
          {MENU.map((e) =>
            e.href ? (
              <li key={e.label}>
                <Link
                  to={e.href}
                  className={`nav-item${entradaActual(e) ? " es-actual" : ""}`}
                  aria-current={entradaActual(e) ? "page" : undefined}
                  onClick={() => alElegir(e.href!)}
                >
                  {e.label}
                </Link>
              </li>
            ) : (
              <li
                key={e.label}
                className={`nav-grupo${abierto === e.label ? " abierto" : ""}`}
                onPointerEnter={(ev) => {
                  conMouse.current = ev.pointerType === "mouse";
                  if (conMouse.current) setAbierto(e.label);
                }}
                onPointerLeave={(ev) => {
                  if (ev.pointerType === "mouse") setAbierto(null);
                }}
                onBlur={(ev) => {
                  if (!ev.currentTarget.contains(ev.relatedTarget as Node | null) && !conMouse.current) setAbierto(null);
                }}
              >
                <button
                  type="button"
                  className={`nav-item${entradaActual(e) ? " es-actual" : ""}`}
                  aria-expanded={abierto === e.label}
                  // detail 0 = teclado. Con mouse ya lo abrió el cursor: el clic no lo cierra.
                  onClick={(ev) =>
                    setAbierto(conMouse.current && ev.detail > 0 ? e.label : abierto === e.label ? null : e.label)
                  }
                >
                  {e.label}
                  <Flecha />
                </button>
                <div className="nav-panel">
                  <ul>
                    {e.hijos!.map((h) => (
                      <li key={h.href}>
                        <Link to={h.href} onClick={() => alElegir(h.href)}>
                          <strong>{h.label}</strong>
                          <span>{h.nota}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          )}
        </ul>

        <div className="nav-acciones">
          {esAdmin && (
            <Link to={ADMIN.home} className="nav-item nav-torre">
              Torre
            </Link>
          )}
          {/* Un solo botón: al pasar el cursor (o llegar con el teclado) dice a dónde lleva. */}
          <Link
            to={destinoClub}
            className="nav-ecos nav-ecos-doble"
            aria-label={`ECOS Club: ${accionClub.toLowerCase()}`}
            onClick={() => alElegir(destinoClub)}
          >
            <span aria-hidden>ECOS Club</span>
            <span aria-hidden>{accionClub}</span>
          </Link>
          <a href={CLARIDAD_WA_URL} target="_blank" rel="noopener noreferrer" className="nav-cta">
            Sesión de Claridad
          </a>
        </div>

        {/* En el celular no hay cursor: a quien no ha entrado lo lleva a conocer el club. */}
        <Link to={dentro ? CLUB.panel : CLUB.landing} className="nav-ecos nav-ecos-movil" onClick={() => alElegir(CLUB.landing)}>
          ECOS Club
        </Link>

        <button
          type="button"
          className="nav-burger"
          aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={mobileOpen}
          aria-controls="nav-menu"
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {/* Celular: todo a la vista, en los mismos grupos y el mismo orden. */}
      <div className={`nav-movil${mobileOpen ? " open" : ""}`} id="nav-menu">
        <div className="nav-movil-grupos">
          {MENU.map((e) => {
            const hijos = e.hijos ?? [{ href: e.href!, label: "Leer el blog", nota: "" }];
            return (
              <section key={e.label}>
                <h2>{e.label}</h2>
                {hijos.map((h) => (
                  <Link
                    key={h.href}
                    to={h.href}
                    className={esActual(h.href) && rutaDe(h.href) !== "/tienda" ? "es-actual" : undefined}
                    onClick={() => alElegir(h.href)}
                  >
                    {h.label}
                    {h.href === ACADEMY && <small>Próximamente</small>}
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
        <a href={CLARIDAD_WA_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary nav-movil-cta">
          Agenda tu Sesión de Claridad
          <ArrowRightIcon className="arrow" />
        </a>
        <Link to={destinoClub} className="btn btn-ghost nav-movil-cta nav-movil-entrar" onClick={() => alElegir(destinoClub)}>
          {dentro ? "Mi panel" : "Ingresar a mi cuenta"}
        </Link>
        {esAdmin && (
          <Link to={ADMIN.home} className="nav-movil-torre">
            Ir a la Torre
          </Link>
        )}
      </div>
    </nav>
  );
}
