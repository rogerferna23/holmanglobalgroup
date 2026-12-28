import { useState } from "react";
import { EcosPago } from "@/components/ecos-pago";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ROLES_ADMIN, useAuth } from "@/contexts/AuthContext";
import { useClub } from "@/contexts/ClubContext";
import { ECOS, enPrueba, finDePrueba, fmtDate, graceDaysLeft, isFounderWindowOpen, nombrePrueba, type EcosMember, type Plan } from "@/lib/ecos";
import { ADMIN, CLUB } from "@/lib/routes";
import { useFounderSpots } from "@/lib/club-store";
import { leerReferido } from "@/lib/referido";
import { getSupabase } from "@/lib/supabase";
import { Seo } from "@/components/seo";

/**
 * Lo que ve alguien con sesión pero sin membresía activa: es lo ÚNICO que ve
 * del panel hasta activarla. Quien acaba de crear su cuenta llega aquí (el
 * registro ya no abre el pago), así que esta pantalla tiene que dejar claro,
 * antes de pedir la tarjeta, cuánto se paga hoy: nada, si es fundador.
 *
 * No es un error suyo:
 * o no ha pagado todavía, o un cobro no entró, o canceló. En los tres casos
 * hay un solo botón que resuelve.
 */
export function MembresiaInactiva({ member, volver }: { member: EcosMember | null; volver?: boolean }) {
  const { startCheckout, openPortal, refresh } = useClub();
  const { signOut, session, profile } = useAuth();
  const spots = useFounderSpots();
  const [plan, setPlan] = useState<Plan>(() => ((sessionStorage.getItem("ecos_plan") as Plan) || member?.plan || "mensual") as Plan);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const status = member?.status ?? "pendiente";
  // La prueba: el mes de fundador (con cupo y antes del 1 de noviembre) o
  // los 14 días de todos los demás. Una sola por cuenta. El servidor decide igual.
  const ventana = isFounderWindowOpen();
  const conCupo = ventana && (spots ? spots.left > 0 : true);
  const prueba = enPrueba(member);
  const fin = finDePrueba(member);
  const pruebaTerminada = member?.status === "pendiente" && fin !== null && Date.now() >= fin;
  // Le toca su prueba pero todavía no se abrió (falló la conexión al entrar,
  // por ejemplo). Lo primero que ve es entrar gratis; la tarjeta queda como
  // segunda opción, nunca como el único camino.
  const pruebaPendiente = !member ||
    (member.status === "pendiente" && !member.founder && !member.prueba_hasta && !member.stripe_subscription_id);
  // Hasta cuándo no se cobra si activa hoy el plan mensual (lo mismo que hace ecos-checkout).
  const gratisHasta = status !== "pendiente"
    ? null
    : prueba
    ? fin
    : pruebaPendiente
    ? (conCupo ? new Date(ECOS.trialEndsAt).getTime() : Date.now() + ECOS.pruebaDias * 86400000)
    : null;
  const gratisTexto = gratisHasta ? fmtDate(new Date(gratisHasta).toISOString()) : "";
  const queGratis = prueba ? nombrePrueba(member) : conCupo ? "mes gratis" : `prueba de ${ECOS.pruebaDias} días`;
  // Desde el 2 dic 2026 nadie recibe prueba sin tarjeta: quien no la ha usado
  // (Básico) va directo a los planes y ecos-checkout no cobra hasta el fin de
  // sus días de prueba.
  const vipConTarjeta = pruebaPendiente;
  const [verPlanes, setVerPlanes] = useState(false);

  async function entrarGratis() {
    setBusy(true);
    setError(null);
    const { error: e } = await getSupabase().rpc("ecos_unirse_prueba", { p_ref: leerReferido() })
      .then((r) => r, (x: unknown) => ({ error: x }));
    await refresh();
    setBusy(false);
    if (e) setError("No pudimos abrir tu prueba gratis. Intenta de nuevo en un momento.");
  }
  const esAdmin = !!profile && ROLES_ADMIN.includes(profile.role);
  const md = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const nombre = typeof md.name === "string" ? md.name.trim().split(" ")[0] : "";
  const graceLeft = graceDaysLeft(member?.inactive_since ?? null);
  const graceLine = member?.inactive_since
    ? graceLeft > 0
      ? ` Tienes ${graceLeft} ${graceLeft === 1 ? "día" : "días"} para recuperar tu avance: niveles, racha e insignias te esperan.`
      : " Tu avance anterior ya se borró; al volver empiezas desde cero, con la misma comunidad."
    : "";

  const copy = {
    pendiente: {
      title: prueba
        ? "Activa tu membresía"
        : pruebaTerminada
        ? `Tu ${nombrePrueba(member)} terminó`
        : nombre ? `${nombre}, tu cuenta está lista` : "Tu cuenta está lista",
      body: prueba
        ? `Estás usando tu ${nombrePrueba(member)}. Actívala ahora y el ${gratisTexto} sigues sin cortes. Al activarla se abre también tu ${ECOS.comisionReferidoPct}% de comisión como embajador.`
        : pruebaTerminada
        ? "Tus clases, grabaciones y la comunidad siguen aquí. Activa tu membresía y vuelves a entrar."
        : "Activa tu membresía y se abre tu panel: clases, grabaciones, comunidad y tu enlace de embajador.",
      cta: "Activar mi membresía",
      action: "checkout" as const,
    },
    pausado: {
      title: "Tu último pago no entró",
      body: "Suele ser una tarjeta vencida o un límite del banco. Actualízala y tu acceso vuelve solo." + graceLine,
      cta: "Actualizar mi tarjeta",
      action: "portal" as const,
    },
    cancelado: {
      title: "Tu membresía terminó",
      body: `Tu lugar sigue aquí. Vuelve cuando quieras: tus meses de permanencia${member?.started_at ? ` desde ${fmtDate(member.started_at)}` : ""} y tu código de referido se conservan.` + graceLine,
      cta: "Volver a ECOS",
      action: "checkout" as const,
    },
    activo: { title: "", body: "", cta: "", action: "checkout" as const },
  }[status];
  if (vipConTarjeta) {
    copy.title = `${nombre ? `${nombre}, empieza` : "Empieza"} tus ${ECOS.pruebaDias} días VIP gratis`;
    copy.body = `Todas las clases de la semana, las grabaciones, los cursos y la comunidad completa. Registras tu tarjeta y hoy no pagas nada: el primer cobro es el ${gratisTexto}. Si cancelas antes, no se te cobra.`;
    copy.cta = `Empezar mis ${ECOS.pruebaDias} días VIP`;
  }

  async function go() {
    setBusy(true);
    setError(null);
    const ref = leerReferido() || undefined;
    sessionStorage.setItem("ecos_plan", plan);
    if (copy.action === "portal") {
      const r = await openPortal();
      if (r.error) setError(r.error);
      setBusy(false);
      return;
    }
    const r = await startCheckout(ref, plan);
    if (r.error && /membres[ií]a activa/i.test(r.error)) {
      // El pago ya pasó y esta pantalla se quedó atrás: se vuelve a leer y sale.
      await refresh();
      setBusy(false);
      return;
    }
    if (r.error) setError(r.error);
    else setClientSecret(r.clientSecret);
    setBusy(false);
  }

  async function logout() {
    await signOut();
    navigate(CLUB.entrar, { replace: true });
  }

  return (
    <div className="club-gate">
      <div className="club-gate-card wide">
        <p className="club-gate-brand">
          <span>{ECOS.brand}</span> {ECOS.category}
        </p>
        {ECOS.enPausa && copy.action === "checkout" ? (
        <>
        <h1 className="club-gate-title">El club está en pausa</h1>
        <p className="club-gate-body">
          Estamos preparando el regreso de las clases en vivo y por ahora no se activan membresías nuevas.
          Tu cuenta sigue abierta en el plan Básico y te avisamos por correo cuando vuelvan.
        </p>
        <Link to={CLUB.panel} className="club-btn">Ir a mi panel</Link>
        </>
        ) : clientSecret ? (
          <EcosPago
            clientSecret={clientSecret}
            onCerrar={() => setClientSecret(null)}
            aviso={gratisHasta && plan === "mensual"
              ? `Hoy no se te cobra nada. Tu ${queGratis} sigue y el primer cobro de $${ECOS.priceUsd} es el ${gratisTexto}. Si cancelas antes desde tu cuenta, no se te cobra.`
              : undefined}
          />
        ) : pruebaPendiente && !verPlanes && !vipConTarjeta ? (
        <>
        <h1 className="club-gate-title">{nombre ? `${nombre}, tu ${queGratis} te espera` : `Tu ${queGratis} te espera`}</h1>
        <p className="club-gate-body">
          Tu cuenta está lista. Entra y usa todo el club hasta el {gratisTexto} —clases, grabaciones y
          comunidad— sin tarjeta y sin pagar nada.
        </p>
        {error && <p className="club-error">{error}</p>}
        <button type="button" className="club-btn" onClick={entrarGratis} disabled={busy}>
          {busy ? "Abriendo…" : conCupo ? "Entrar a mi mes gratis" : "Empezar mi prueba gratis"}
        </button>
        <p className="club-form-nota" style={{ marginTop: 12 }}>
          <button type="button" className="club-link-back" onClick={() => setVerPlanes(true)}>
            Prefiero activar mi membresía ya
          </button>
        </p>
        </>
        ) : (
        <>
        <h1 className="club-gate-title">{copy.title}</h1>
        <p className="club-gate-body">{copy.body}</p>
        {copy.action === "checkout" && (
          <>
            <div className="club-plans" role="radiogroup" aria-label="Plan">
              <button type="button" role="radio" aria-checked={plan === "mensual"} className={`club-plan${plan === "mensual" ? " active" : ""}`} onClick={() => setPlan("mensual")}>
                <span className="club-plan-name">Mensual</span>
                <span className="club-plan-price">${ECOS.priceUsd}<small>/mes</small></span>
                <span className="club-plan-note">Cancelas cuando quieras</span>
              </button>
              <button type="button" role="radio" aria-checked={plan === "anual"} className={`club-plan${plan === "anual" ? " active" : ""}`} onClick={() => setPlan("anual")}>
                <span className="club-plan-name">Anual</span>
                <span className="club-plan-price">${ECOS.priceAnualUsd}<small>/año</small></span>
                <span className="club-plan-note">Dos meses gratis · se paga al activar</span>
              </button>
            </div>
            {gratisHasta && plan === "mensual" ? (
              <div className="club-hoy">
                <div className="club-hoy-fila"><span>Hoy pagas</span><strong>$0</strong></div>
                <div className="club-hoy-fila"><span>Tu {queGratis}</span><strong>Gratis</strong></div>
                <div className="club-hoy-fila"><span>Primer cobro · {gratisTexto}</span><strong>${ECOS.priceUsd}</strong></div>
                <p>Registras tu tarjeta y el primer cobro es el {gratisTexto}. Si cancelas antes, no se te cobra nada.</p>
              </div>
            ) : plan === "anual" ? (
              <div className="club-hoy">
                <div className="club-hoy-fila"><span>Hoy pagas</span><strong>${ECOS.priceAnualUsd}</strong></div>
                <p>Doce meses de club por el precio de diez.</p>
              </div>
            ) : (
              <div className="club-hoy">
                <div className="club-hoy-fila"><span>Hoy pagas</span><strong>${ECOS.priceUsd}</strong></div>
                <p>Y lo mismo cada mes. Cancelas cuando quieras desde tu cuenta.</p>
              </div>
            )}
          </>
        )}
        {error && <p className="club-error">{error}</p>}
        <button type="button" className="club-btn" onClick={go} disabled={busy}>
          {busy ? "Abriendo…" : copy.cta}
        </button>
        {copy.action === "checkout" && (
          <p className="club-form-nota" style={{ marginTop: 10 }}>
            Al activar aceptas la renovación automática y los{" "}
            <Link to={CLUB.terminos} target="_blank" rel="noopener">términos de ECOS</Link>. Cancelas cuando quieras desde Mi cuenta.
          </p>
        )}
        </>
        )}
        <div className="club-gate-foot">
          {volver ? <Link to={CLUB.panel}>Volver al panel</Link> : <Link to={CLUB.landing}>Ver qué incluye el club</Link>}
          <span aria-hidden="true">·</span>
          <button type="button" onClick={logout}>Cerrar sesión</button>
          {esAdmin && (
            <>
              <span aria-hidden="true">·</span>
              <Link to={ADMIN.home}>Panel de administración</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * /ecos/activar — la misma pantalla, a pedido: la abre el aviso del mes gratis
 * para quien quiere activar antes de que se le acabe. Quien ya pagó no tiene
 * nada que hacer aquí y vuelve al panel.
 */
export default function ActivarMembresia() {
  const { member } = useClub();
  if (member && (member.status === "activo" || member.teacher || member.cortesia)) {
    return <Navigate to={CLUB.panel} replace />;
  }
  return (
    <>
      <Seo title={`Activar membresía — ${ECOS.brand} ${ECOS.category}`} description="Activa tu membresía de ECOS Business Club." noindex />
      <MembresiaInactiva member={member} volver />
    </>
  );
}
