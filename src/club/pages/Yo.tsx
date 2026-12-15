import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ROLES_ADMIN, useAuth } from "@/contexts/AuthContext";
import { useClub } from "@/contexts/ClubContext";
import { enPrueba, nivelEcos, nombrePrueba, tieneAcceso } from "@/lib/ecos";
import { ADMIN, CLUB } from "@/lib/routes";
import { ICONOS } from "@/club/iconos";
import { Candado } from "@/club/PanelBloqueado";
import { useTienePrograma } from "@/lib/proceso";
import { useMiAnfitrion } from "@/lib/agenda";
import { useMisClientesEquipo } from "@/lib/redes-cliente";
import { CLARIDAD_WA_URL } from "@/lib/config";

const I = ICONOS;

type Fila = { to: string; titulo: string; sub: string; icon: ReactNode; externo?: boolean; candado?: boolean };

/**
 * «Yo» (dic 2026, app ECOS): todo lo personal en una lista. Mi proceso, las metas,
 * el diario y las áreas de ECOS Life, la comunidad y la cuenta. Lo del equipo
 * (profesores, Sesiones de Claridad, redes de clientes) sale solo a quien le toca.
 */
export default function Yo() {
  const { signOut, profile } = useAuth();
  const { member, progress } = useClub();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.startsWith("/ecos/preview") ? pathname.replace(/\/yo\/?$/, "") : CLUB.panel;
  const acceso = tieneAcceso(member);
  const tienePrograma = useTienePrograma();
  const anfitrion = useMiAnfitrion();
  const misClientes = useMisClientesEquipo();
  const esAdmin = !!profile && ROLES_ADMIN.includes(profile.role);

  const nombre = member?.name || member?.email || "";
  const initials = (nombre || "?").split(/[\s@]/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const plan = acceso
    ? enPrueba(member) && !member?.cortesia && !member?.teacher ? `Tu ${nombrePrueba(member)}` : "Plan VIP"
    : "Plan Básico";

  const personales: Fila[] = [
    tienePrograma
      ? { to: `${base}/proceso`, titulo: "Mi proceso", sub: "Tu meta a 90 días, tus sesiones y compromisos", icon: I.proceso }
      : { to: CLARIDAD_WA_URL, titulo: "Mi proceso", sub: "Empieza con una Sesión de Claridad gratis", icon: I.proceso, externo: true },
    { to: `${base}/vida/metas`, titulo: "Metas", sub: "Lo que quieres lograr, paso a paso", icon: I.flecha },
    { to: `${base}/vida/diario`, titulo: "Diario", sub: "Gratitud, lo mejor del día y aprendizajes", icon: I.book },
    { to: `${base}/vida/areas`, titulo: "Áreas de mi vida", sub: "Salud, espiritualidad, finanzas y más", icon: I.sol },
  ];
  const club: Fila[] = [
    { to: `${base}/comunidad`, titulo: "Comunidad", sub: "Las personas de ECOS y el canal de WhatsApp", icon: I.gente, candado: !acceso },
    { to: `${base}/cuenta`, titulo: "Mi cuenta y plan", sub: "Tu avance, tus datos y tu membresía", icon: I.user, candado: !acceso },
    { to: `${base}/vida/perfil`, titulo: "Ajustes de ECOS Life", sub: "Tema, color, plan de lectura y logros", icon: I.sol },
    { to: CLUB.ayuda, titulo: "Ayuda", sub: "Cómo entrar, instalar la app y más", icon: I.sitio },
  ];
  const equipo: Fila[] = [
    ...(member?.teacher ? [{ to: `${base}/mis-clases`, titulo: "Mis clases", sub: "Lo que das como profesor", icon: I.board }] : []),
    ...(anfitrion ? [{ to: `${base}/agenda`, titulo: "Mi agenda", sub: "Tus Sesiones de Claridad", icon: I.reloj }] : []),
    ...(misClientes?.length ? [{ to: `${base}/equipo`, titulo: "Mis clientes", sub: "Las redes de los clientes que llevas", icon: I.maletin }] : []),
    ...(esAdmin ? [{ to: ADMIN.home, titulo: "Administración", sub: "La Torre", icon: I.admin }] : []),
  ];

  async function salir() {
    await signOut();
    navigate(CLUB.entrar, { replace: true });
  }

  return (
    <div className="club-page yo">
      <header className="yo-head">
        <span className="yo-avatar" aria-hidden="true">{initials}</span>
        <div className="yo-head-text">
          <h1>{nombre || "Mi perfil"}</h1>
          <p>{plan} · Nivel ECOS {nivelEcos(progress.xp)}</p>
        </div>
      </header>

      <Lista titulo="Lo mío" filas={personales} />
      <Lista titulo="El club" filas={club} />
      {equipo.length > 0 && <Lista titulo="Tu trabajo en el equipo" filas={equipo} />}

      <div className="yo-pie">
        <Link to="/" className="yo-pie-link">Volver al sitio</Link>
        <button type="button" className="yo-pie-link" onClick={salir}>Cerrar sesión</button>
      </div>
    </div>
  );
}

function Lista({ titulo, filas }: { titulo: string; filas: Fila[] }) {
  return (
    <section className="yo-grupo" aria-label={titulo}>
      <h2 className="yo-grupo-titulo">{titulo}</h2>
      <ul className="yo-lista">
        {filas.map((f) => {
          const cuerpo = (
            <>
              <span className="yo-fila-icon" aria-hidden="true">{f.icon}</span>
              <span className="yo-fila-text">
                <strong>{f.titulo}</strong>
                <span>{f.sub}</span>
              </span>
              {f.candado ? <span className="yo-fila-lock" aria-label="Bloqueado"><Candado /></span> : <span className="yo-fila-flecha" aria-hidden="true">›</span>}
            </>
          );
          return (
            <li key={f.titulo}>
              {f.externo
                ? <a href={f.to} target="_blank" rel="noopener noreferrer" className="yo-fila">{cuerpo}</a>
                : <Link to={f.to} className="yo-fila">{cuerpo}</Link>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
