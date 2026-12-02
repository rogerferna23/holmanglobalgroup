import { useContext, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useClub } from "@/contexts/ClubContext";
import { ClubMockContext, useClubSessions, useClubSettings } from "@/lib/club-store";
import { getSupabase } from "@/lib/supabase";
import { ECOS, fmtDate, icsFor, SESSION_KIND_LABEL, SUBJECT_LABEL, zonaHoraria, type EcosSession } from "@/lib/ecos";
import { CLUB } from "@/lib/routes";
import { Cover, toneFor } from "@/club/Cover";

const MIN = 60_000;

/** Las clases abiertas que vienen (o que siguen en curso). */
function abiertas(sessions: EcosSession[], ahora: number) {
  return sessions
    .filter((s) => s.published && s.open_to_guests && new Date(s.starts_at).getTime() + 180 * MIN > ahora)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

const nombreDe = (s: EcosSession) =>
  s.kind === "masterclass" ? "Masterclass del mes" : `${SESSION_KIND_LABEL[s.kind]}${s.subject !== "abierta" ? ` de ${SUBJECT_LABEL[s.subject]}` : ""}`;

/** El botón de entrar: se abre 15 min antes y sirve hasta 3 h después. */
function Entrar({ s, ahora }: { s: EcosSession; ahora: number }) {
  const mock = useContext(ClubMockContext);
  const [msg, setMsg] = useState<string | null>(null);
  const [yendo, setYendo] = useState(false);
  const inicio = new Date(s.starts_at).getTime();
  const abierta = ahora >= inicio - 15 * MIN && ahora <= inicio + 180 * MIN;

  async function entrar() {
    setYendo(true);
    setMsg(null);
    // La pestaña se abre ya, con el clic, para que el navegador no la bloquee.
    const pestana = window.open("", "_blank");
    let zoom: string | null = null;
    let motivo = "";
    if (mock) {
      zoom = s.zoom_url || "https://zoom.us/";
    } else {
      const { data, error } = await getSupabase().rpc("ecos_entrar_abierta", { p_session: s.id });
      const r = (data ?? {}) as { ok?: boolean; zoom?: string; motivo?: string };
      if (error) motivo = error.message;
      else if (r.ok && r.zoom) zoom = r.zoom;
      else motivo = r.motivo ?? "";
    }
    setYendo(false);
    if (zoom) {
      if (pestana) pestana.location.href = zoom;
      else window.location.assign(zoom);
      return;
    }
    pestana?.close();
    setMsg(
      motivo === "temprano" ? "La sala se abre 15 minutos antes de la clase."
      : motivo === "termino" ? "Esta clase ya terminó. Te esperamos en la próxima."
      : motivo === "sin_zoom" ? "El enlace de esta clase aún no está listo. Escríbenos por el grupo y te ayudamos."
      : motivo || "No pudimos abrir la clase. Intenta de nuevo en un momento.",
    );
  }

  return (
    <>
      {abierta ? (
        <button type="button" className="club-btn" disabled={yendo} onClick={entrar}>{yendo ? "Abriendo…" : "Entrar a la clase"}</button>
      ) : (
        <span className="club-muted">La sala se abre 15 minutos antes.</span>
      )}
      {!abierta && (
        <a className="club-link" href={icsFor({ ...s, description: `${s.description ?? ""} Entra desde tu panel: ${window.location.origin}${CLUB.clases}`.trim() })} download={`ecos-${s.id}.ics`}>
          Al calendario
        </a>
      )}
      {msg && <p className="club-muted gratis-msg">{msg}</p>}
    </>
  );
}

/**
 * Básico desde la masterclass (dic 2026): la prueba VIP está guardada. Este
 * botón la abre (rpc ecos_activar_prueba) y el panel completo aparece al
 * instante. Una sola vez por cuenta: lo decide la base.
 */
function ActivarPrueba() {
  const { member, refresh } = useClub();
  const mock = useContext(ClubMockContext);
  const [yendo, setYendo] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!member?.prueba_guardada) return null;

  async function activar() {
    setYendo(true);
    setMsg(null);
    if (mock) { setYendo(false); setMsg("Vista previa: aquí se abrirían tus 7 días VIP."); return; }
    const { data, error } = await getSupabase().rpc("ecos_activar_prueba");
    const r = (data ?? {}) as { ok?: boolean };
    if (error || !r.ok) {
      setYendo(false);
      setMsg("No pudimos abrir tu prueba. Intenta de nuevo en un momento o escríbenos por el grupo.");
      return;
    }
    await refresh();
    setYendo(false);
  }

  return (
    <section className="club-card gratis-prueba">
      <div>
        <p className="club-eyebrow">Tu regalo está guardado</p>
        <h2>Tienes {ECOS.pruebaDias} días VIP gratis</h2>
        <p>
          Todas las clases de la semana en vivo, las grabaciones, los cursos y la comunidad completa.
          Sin tarjeta: los activas cuando quieras y empiezan a contar desde ese momento.
        </p>
      </div>
      <div className="gratis-mas-cta">
        <button type="button" className="club-btn" disabled={yendo} onClick={activar}>
          {yendo ? "Activando…" : `Activar mis ${ECOS.pruebaDias} días VIP`}
        </button>
        {msg && <small className="club-muted">{msg}</small>}
      </div>
    </section>
  );
}

/** Lo que se abre al activar. Se muestra para que se antoje, en positivo. */
function LoQueSeAbre() {
  return (
    <section className="club-card gratis-mas">
      <div>
        <p className="club-eyebrow">Cuando quieras ir por todo</p>
        <h2>La membresía completa de ECOS</h2>
        <ul className="gratis-lista">
          <li>Las <strong>4 clases de cada semana</strong> en vivo: ventas, oratoria y marketing.</li>
          <li>Cada clase <strong>grabada</strong>, más la biblioteca y los cursos completos.</li>
          <li>El <strong>directorio de la comunidad</strong>: quién es quién y a qué se dedica.</li>
          <li>Tu <strong>comisión de embajador del {ECOS.comisionReferidoPct}%</strong> por cada persona que traigas.</li>
          <li>Tu avance, tus insignias y los retos del mes.</li>
        </ul>
      </div>
      <div className="gratis-mas-cta">
        <Link to={CLUB.activar} className="club-btn">Desbloquear todo el club</Link>
        <small className="club-muted">${ECOS.priceUsd} al mes o ${ECOS.priceAnualUsd} al año · cancelas cuando quieras</small>
      </div>
    </section>
  );
}

/**
 * El panel de quien está en el plan gratis (nov 2026): toda cuenta sin acceso
 * al club. Ve las clases abiertas —la masterclass del mes y la clase de regalo
 * del mes— y el grupo de WhatsApp. Lo demás sigue con candado.
 */
export function PlanGratis({ vista }: { vista: "inicio" | "clases" }) {
  const { member } = useClub();
  const { sessions, loading } = useClubSessions();
  const { settings } = useClubSettings();
  const ahora = Date.now();
  const lista = useMemo(() => abiertas(sessions, ahora), [sessions, ahora]);
  const proxima = lista[0];
  const primer = (member?.name || "").split(" ")[0];
  const grupo = (settings.grupo_gratis_url || "").trim();

  const tarjetaGrupo = grupo ? (
    <section className="club-reto">
      <div>
        <p className="club-eyebrow">Tu grupo</p>
        <h2>El grupo de WhatsApp de la comunidad</h2>
        <p>Cada semana compartimos ahí el podcast e ideas para crecer, y te avisamos de tus clases de regalo.</p>
      </div>
      <div className="club-reto-action">
        <a className="club-btn small" href={grupo} target="_blank" rel="noopener noreferrer">Entrar al grupo</a>
      </div>
    </section>
  ) : null;

  if (vista === "clases") {
    return (
      <div className="club-page">
        <header className="club-page-head">
          <p className="club-eyebrow">Tu plan Básico</p>
          <h1>Tus clases de regalo</h1>
          <p className="club-page-sub">Cada mes tienes la masterclass y una clase en vivo de regalo con uno de los profesores.</p>
          <p className="club-page-sub club-tz">Las horas están en la tuya: <strong>{zonaHoraria()}</strong>.</p>
        </header>
        <ActivarPrueba />
        {loading ? <p className="club-muted">Cargando…</p> : lista.length === 0 ? (
          <p className="club-muted">Tu próxima clase de regalo se publica pronto.</p>
        ) : (
          <ul className="club-sessions">
            {lista.map((s) => (
              <li key={s.id} className="club-session">
                <Cover tone={toneFor(s.subject, s.kind)} size="sm" tag={s.kind === "masterclass" ? "Masterclass" : "De regalo"} />
                <div className="club-session-body">
                  <span className="club-session-when">{fmtDate(s.starts_at, true)}{s.teacher ? ` · ${s.teacher}` : ""}</span>
                  <h3>{s.title}</h3>
                  {s.description && <p className="club-session-desc">{s.description}</p>}
                </div>
                <div className="club-session-action gratis-accion"><Entrar s={s} ahora={ahora} /></div>
              </li>
            ))}
          </ul>
        )}
        <p className="club-muted gratis-nota">Las demás clases de la semana, con su grabación, son de la membresía completa.</p>
        <LoQueSeAbre />
      </div>
    );
  }

  return (
    <div className="club-page">
      <section className="club-hero solo">
        <div className="club-hero-body">
          <img className="club-hero-bg" src="/hero-elefante-bg.jpg" alt="" />
          <span className="club-hero-veil" />
          <div className="club-hero-text">
            {loading ? <p className="club-muted">Cargando…</p> : proxima ? (
              <>
                <p className="club-eyebrow">{primer ? `${primer}, tu` : "Tu"} clase de regalo · {nombreDe(proxima)}</p>
                <h1 className="club-hero-title">{proxima.title}</h1>
                <p className="club-hero-when">{fmtDate(proxima.starts_at, true)}{proxima.teacher ? ` · con ${proxima.teacher}` : ""}</p>
                <div className="club-hero-actions">
                  <Entrar s={proxima} ahora={ahora} />
                  {lista.length > 1 && <Link to="clases" className="club-link">Ver todas →</Link>}
                </div>
              </>
            ) : (
              <><p className="club-eyebrow">Tu plan Básico</p><h1 className="club-hero-title">Tu próxima clase de regalo se publica pronto.</h1></>
            )}
          </div>
        </div>
      </section>

      <header className="club-page-head gratis-head">
        <p className="club-eyebrow">Tu plan Básico</p>
        <h2>Bienvenido a la comunidad de ECOS</h2>
        <p className="club-page-sub">
          Cada mes tienes la masterclass y una clase en vivo de regalo con uno de los profesores.
          Ven, practica y llévate algo para aplicar ese mismo día.
        </p>
      </header>

      <ActivarPrueba />
      {tarjetaGrupo}
      <LoQueSeAbre />
    </div>
  );
}
