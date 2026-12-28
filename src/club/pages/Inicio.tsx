import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useClub } from "@/contexts/ClubContext";
import { useAuth } from "@/contexts/AuthContext";
import { ECOS, fmtDate, SESSION_KIND_LABEL, SUBJECT_LABEL, tieneAcceso } from "@/lib/ecos";
import { canMarkAttendance, currentReto, nextSession, useClubRetos, useClubSessions, useClubSettings } from "@/lib/club-store";
import { AvisoReferidos } from "@/club/AvisoReferidos";
import { InstalarApp } from "@/club/InstalarApp";
import { PlanGratis } from "@/club/PlanGratis";
import { useTienePrograma } from "@/lib/proceso";
import { CLARIDAD_WA_URL } from "@/lib/config";
import { trackEvent } from "@/lib/analytics";
import { CLUB } from "@/lib/routes";
import LifeApp from "@/life/LifeApp";
import { MiRpg, useTieneRpg } from "@/club/MiRpg";

/**
 * «Hoy» (dic 2026, app ECOS): la portada del panel. Lo de todos los días, en este orden:
 * la clase (la próxima, o la de regalo en el plan Básico), los hábitos y la racha de
 * ECOS Life, y el reto del mes. El avance completo vive en «Perfil» → Mi cuenta; las
 * grabaciones y el calendario, en «Aprender».
 */
export default function Inicio() {
  // En la cuenta de Holman, Life es su RPG (ver MiRpg); para los demás, la portada de siempre.
  const rpg = useTieneRpg();
  const { pathname } = useLocation();
  return rpg && !pathname.startsWith("/ecos/preview") ? <MiRpg /> : <InicioClub />;
}

function InicioClub() {
  const { member, progress, markReto, markAttendance } = useClub();
  const { user, signOut } = useAuth();
  const { sessions, loading } = useClubSessions();
  const { settings } = useClubSettings();
  const { retos } = useClubRetos();
  const tienePrograma = useTienePrograma();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [welcome, setWelcome] = useState(params.get("bienvenida") === "1");
  const [retoMsg, setRetoMsg] = useState<string | null>(null);

  // Vista previa de desarrollo: ECOS Life con datos en el navegador.
  const preview = pathname.startsWith("/ecos/preview");
  // Hoy es la portada: la ruta actual es la base del panel (o de la vista previa).
  const base = preview ? pathname.replace(/\/$/, "") : CLUB.panel;
  const acceso = tieneAcceso(member);

  useEffect(() => {
    if (params.get("bienvenida") === "1") {
      // Vuelta de Stripe con la membresía activada: la conversión que importa.
      trackEvent("purchase", {
        item_id: "ecos",
        item_name: "ECOS Business Club",
        value: member?.plan === "anual" ? ECOS.priceAnualUsd : ECOS.priceUsd,
        currency: "USD",
      });
      params.delete("bienvenida");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const salir = useCallback(async () => {
    await signOut();
    navigate(CLUB.entrar, { replace: true });
  }, [signOut, navigate]);

  const next = useMemo(() => nextSession(sessions), [sessions]);
  const reto = useMemo(() => currentReto(retos), [retos]);
  const retoDone = reto ? progress.retos_done.includes(reto.id) : false;
  const zoom = next?.zoom_url || settings.zoom_url || "";
  const firstName = (member?.name || "").split(" ")[0];

  async function doReto() {
    if (!reto) return;
    const r = await markReto(reto.id);
    setRetoMsg(r.error ?? (r.points ? `+${r.points} XP en ${SUBJECT_LABEL[reto.skill]}.` : "Ya estaba marcado."));
  }

  const lifeUser = preview ? { id: "preview", email: "ana@ejemplo.com" } : user ? { id: user.id, email: user.email ?? "" } : null;

  return (
    <div className="club-page panel-hoy">
      {welcome && (
        <div className="club-toast" role="status">
          <strong>Bienvenido a la comunidad{firstName ? `, ${firstName}` : ""}.</strong> Ya estás dentro.{ECOS.enPausa ? "" : " Ven a la próxima clase: tu primera insignia te espera."}
          <button type="button" aria-label="Cerrar" onClick={() => setWelcome(false)}>×</button>
        </div>
      )}

      <AvisoReferidos memberId={member?.id} />
      <InstalarApp />

      {/* LA CLASE: con membresía, la próxima; en el plan Básico, la de regalo. */}
      {acceso ? (
        <section className="club-hero solo">
          <div className="club-hero-body">
            <img className="club-hero-bg" src="/hero-elefante-bg.jpg" alt="" />
            <span className="club-hero-veil" />
            <div className="club-hero-text">
              {loading ? <p className="club-muted">Cargando…</p> : next ? (
                <>
                  <p className="club-eyebrow">Próxima sesión · {SESSION_KIND_LABEL[next.kind]}{next.subject !== "abierta" ? ` de ${SUBJECT_LABEL[next.subject]}` : ""}</p>
                  <h1 className="club-hero-title">{next.title}</h1>
                  <p className="club-hero-when">{fmtDate(next.starts_at, true)}{next.teacher ? ` · con ${next.teacher}` : ""}</p>
                  <div className="club-hero-actions">
                    {zoom ? <a className="club-btn" href={zoom} target="_blank" rel="noopener noreferrer" onClick={() => { if (canMarkAttendance(next)) void markAttendance(next.id); }}>Entrar por Zoom</a> : <span className="club-muted">El enlace se publica el mismo día.</span>}
                    {settings.zoom_passcode && <span className="club-passcode">Código <strong>{settings.zoom_passcode}</strong></span>}
                    <Link to="clases" className="club-link">Ver la semana →</Link>
                  </div>
                </>
              ) : (
                <><p className="club-eyebrow">{ECOS.enPausa ? "Clases en vivo" : "Esta semana"}</p><h1 className="club-hero-title">{ECOS.enPausa ? "Las clases vuelven pronto. Te avisamos por correo." : "El calendario se publica pronto."}</h1></>
              )}
            </div>
          </div>
        </section>
      ) : (
        <PlanGratis vista="inicio" parte="hero" />
      )}

      {/* ECOS LIFE: hábitos, racha, misión del día y lectura. Abierto para toda cuenta. */}
      {lifeUser && (
        <div className="club-hoy-life">
          <LifeApp
            user={lifeUser}
            base={`${base}/vida`}
            hoy={base}
            soloHoy
            modo={preview ? "local" : "supabase"}
            onSignOut={salir}
          />
        </div>
      )}

      {/* RETO DEL MES (con membresía) */}
      {acceso && reto && (
        <section className="club-reto">
          <div>
            <p className="club-eyebrow">Reto del mes · {SUBJECT_LABEL[reto.skill]} · +50 XP</p>
            <h2>{reto.title}</h2>
            {reto.description && <p>{reto.description}</p>}
          </div>
          <div className="club-reto-action">
            {retoDone ? <span className="club-tag">Presentado</span> : <button type="button" className="club-btn small ghost" onClick={doReto}>Lo presenté</button>}
            {retoMsg && <span className="club-muted">{retoMsg}</span>}
          </div>
        </section>
      )}

      {/* Quien no tiene programa: la puerta a su proceso 1 a 1. */}
      {acceso && tienePrograma === false && (
        <section className="club-reto">
          <div>
            <p className="club-eyebrow">Tu proceso 1 a 1</p>
            <h2>¿Quieres llevar tu meta más lejos?</h2>
            <p>
              En una Sesión de Claridad gratis, Holman o alguien de su equipo te ayuda a ver dónde estás y cuál es tu
              siguiente paso.
            </p>
          </div>
          <div className="club-reto-action">
            <a className="club-btn small" href={CLARIDAD_WA_URL} target="_blank" rel="noopener noreferrer">Agendar mi Sesión de Claridad</a>
          </div>
        </section>
      )}

      {/* PLAN BÁSICO: lo demás (probar el VIP, curso de regalo, grupo, lo que se abre). */}
      {!acceso && <PlanGratis vista="inicio" parte="resto" />}
    </div>
  );
}
