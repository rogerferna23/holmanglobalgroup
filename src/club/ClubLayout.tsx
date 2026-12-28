import { AudioPodcast } from "@/club/AudioPodcast";
import { useEffect, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ROLES_ADMIN, useAuth } from "@/contexts/AuthContext";
import { useClub } from "@/contexts/ClubContext";
import { ECOS, diasDePrueba, enPrueba, esMesGratis, finDePrueba, fmtDate, nivelEcos, nombrePrueba, tieneAcceso } from "@/lib/ecos";
import { Candado, PanelBloqueado } from "@/club/PanelBloqueado";
import { PlanGratis } from "@/club/PlanGratis";
import { ADMIN, CLUB } from "@/lib/routes";
import { ICONOS } from "@/club/iconos";

const I = ICONOS;

// App ECOS (dic 2026): cinco botones, abajo en el celular y al lado en el computador.
// Life (clase + ECOS Life), Aprender (clases en vivo, grabaciones, cursos, material),
// Negocio (embajador), Mi progreso (el avance del cliente de HGG) y Perfil (metas,
// diario, comunidad, cuenta y lo del equipo; la ruta sigue siendo /yo).
// Las direcciones de siempre siguen iguales: cada botón solo agrupa las suyas.
type Boton = { key: "hoy" | "aprender" | "negocio" | "progreso" | "yo"; path: string; label: string; icon: ReactNode };
const BOTONES: Boton[] = [
  { key: "hoy", path: "", label: "Life", icon: I.sol },
  { key: "aprender", path: "/clases", label: "Aprender", icon: I.book },
  { key: "negocio", path: "/negocio", label: "Negocio", icon: I.gift },
  { key: "progreso", path: "/proceso", label: "Mi progreso", icon: I.proceso },
  { key: "yo", path: "/yo", label: "Perfil", icon: I.user },
];

/** Qué botón se ilumina según la sección en la que está la persona. */
export function botonDe(seccion: string): Boton["key"] {
  if (seccion === "") return "hoy";
  if (["clases", "grabaciones", "cursos", "material", "podcast"].includes(seccion)) return "aprender";
  if (seccion === "negocio" || seccion === "referidos") return "negocio";
  if (seccion === "proceso") return "progreso";
  return "yo";
}

/** Se abren sin membresía: Life (con el plan Básico adentro), ECOS Life, Mi progreso, Perfil y lo del equipo. */
const ABIERTAS_SIN_ACCESO = ["", "vida", "yo", "proceso", "agenda", "equipo", "tareas", "podcast"];

/** Cascarón del panel: menú lateral fino con íconos, barra superior con avatar. */
export default function ClubLayout({ base = CLUB.panel }: { base?: string }) {
  const { signOut, profile } = useAuth();
  const { member, progress, afiliado } = useClub();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `${ECOS.brand} · ${ECOS.category}`;
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) { robots = document.createElement("meta"); robots.setAttribute("name", "robots"); document.head.appendChild(robots); }
    robots.setAttribute("content", "noindex, nofollow");
  }, []);

  // Cada sección arranca arriba, como en una app (si no, abre donde quedó la anterior).
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const esAdmin = !!profile && ROLES_ADMIN.includes(profile.role);
  // Sin acceso (después del mes gratis sin activar, pago caído o cancelado):
  // ve el club completo, pero cada sección con candado y el botón para abrirla.
  const acceso = tieneAcceso(member);
  // Plan gratis (nov 2026): sin acceso, Hoy y Clases muestran las clases
  // abiertas (la de regalo de la semana y la masterclass) y el grupo.
  const seccion = pathname.slice(base.length).replace(/^\//, "").split("/")[0] ?? "";
  const activo = botonDe(seccion);
  // El afiliado aprobado (no paga el club) ve Negocio: su código, su gente y sus comisiones.
  const negocioAbierto = acceso || !!afiliado;
  const abierta = acceso || ABIERTAS_SIN_ACCESO.includes(seccion)
    || (negocioAbierto && (seccion === "negocio" || seccion === "referidos"));

  async function logout() { await signOut(); navigate(CLUB.entrar, { replace: true }); }

  const initials = (member?.name || member?.email || "?").split(/[\s@]/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const nivel = nivelEcos(progress.xp);

  return (
    <AudioPodcast><div className="club-shell app-ecos">
      <header className="club-top">
        <Link to={base} className="club-brand">
          <img className="club-brand-mark" src="/ecos-placa.png" alt="" width={38} height={38} />
          <span className="club-brand-text">
            <span className="club-brand-row"><span className="club-brand-name">{ECOS.brand}</span><span className="club-brand-cat">{ECOS.category}</span></span>
            <span className="club-brand-desc">{ECOS.descriptor}</span>
          </span>
        </Link>
        <div className="club-top-right">
          <Link to={`${base}/yo`} className="club-avatar" title={`Nivel ECOS ${nivel}`}>
            <span className="club-avatar-ring" style={{ background: `conic-gradient(var(--gold) ${Math.min(100, (nivel / 10) * 100)}%, rgba(255,255,255,0.08) 0)` }} />
            <span className="club-avatar-in">{initials}</span>
            <span className="club-avatar-lvl">{nivel}</span>
          </Link>
        </div>
      </header>

      <aside className="club-side">
        <nav className="club-nav" aria-label="Secciones del club">
          {BOTONES.map((it) => (
            <Link key={it.key} to={`${base}${it.path}`} title={it.label} aria-current={activo === it.key ? "page" : undefined} className={`club-nav-item${activo === it.key ? " active" : ""}`}>
              <span className="club-nav-icon">{it.icon}</span><span className="club-nav-label">{it.label}</span>
              {it.key === "negocio" && !negocioAbierto && <span className="club-nav-lock" aria-label="Bloqueado"><Candado /></span>}
            </Link>
          ))}
        </nav>
        <div className="club-side-foot">
          {esAdmin && <Link to={ADMIN.home} className="club-side-link club-side-admin" title="Administración"><span className="club-nav-icon">{I.admin}</span><span className="club-nav-label">Administración</span></Link>}
          <Link to="/" className="club-side-link" title="Volver al sitio"><span className="club-nav-icon">{I.sitio}</span><span className="club-nav-label">Volver al sitio</span></Link>
          <button type="button" className="club-side-link" onClick={logout} title="Cerrar sesión"><span className="club-nav-icon">{I.salir}</span><span className="club-nav-label">Cerrar sesión</span></button>
          <span className="club-side-firma">· Holman Global Group</span>
        </div>
      </aside>

      <main className="club-main">
        {/* Quien tiene cortesía (Holman, Fundadores Elite, clientes con
            programa) o da clases no paga: no se le pide activar. Si se le
            quita la cortesía y sigue en prueba, el aviso vuelve solo. */}
        {enPrueba(member) && !member?.cortesia && !member?.teacher && (
          <div className="club-prueba" role="status">
            <p>
              <strong>Estás en tu {nombrePrueba(member)}: {diasDePrueba(member) === 1 ? "te queda 1 día" : `te quedan ${diasDePrueba(member)} días`}.</strong>{" "}
              Activa tu membresía antes del {fmtDate(new Date(finDePrueba(member) ?? 0).toISOString())} para
              seguir sin cortes. Hoy pagas $0, y al activarla se abre tu comisión de embajador.
              {esMesGratis(member) && ` Como fundador, tus $${ECOS.priceUsd} quedan congelados mientras sigas activo.`}
            </p>
            <Link to={CLUB.activar} className="club-prueba-btn">Activar</Link>
          </div>
        )}
        {/* Mi progreso se abre aunque el club esté cerrado: quien terminó su
            programa conserva su historial (la página decide qué mostrar). */}
        {abierta ? <Outlet />
          : seccion === "clases" ? <PlanGratis vista="clases" />
          : <PanelBloqueado member={member} base={base} />}
      </main>
    </div></AudioPodcast>
  );
}
