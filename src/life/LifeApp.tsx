import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSupabase } from './lib/supabaseClient';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import type { AuthUser } from './lib/auth/AuthService';
import { AppDataProvider, useAppData } from './lib/AppData';
import { setLifeModo } from './lib/backend';
import { ruta, setLifeBase } from './lib/ruta';
import { Button } from './components/ui';
import { LogoIcon } from './components/Logo';
import Hoy from './screens/Hoy';
import Areas, { AreaDetalle } from './screens/Areas';
import Metas from './screens/Metas';
import Diario from './screens/Diario';
import Perfil from './screens/Perfil';
import Onboarding from './screens/Onboarding';
import { ThemeProvider, useTheme } from './features/core/theme';
import { SessionContext, type SessionActions } from './features/core/session';
import { useAchievementSync } from './features/core/useAchievementSync';
import { LevelUpWatcher } from './features/core/celebrations';
import { ESLOGAN } from './data/marca';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/premium.css';

/**
 * ECOS Life dentro del sitio (app ECOS). Se monta bajo una ruta con «/*»:
 * en el panel del club (CLUB.vida) con la sesión del sitio y la base del club,
 * o en la vista previa de desarrollo con datos en el navegador.
 * Todo queda dentro de .life-root (estilos con @scope), sin tocar el resto del sitio.
 */
export interface LifeAppProps {
  user: AuthUser;
  /** Ruta donde está montada, p. ej. /ecos/panel/vida. */
  base: string;
  /** Dónde vive «Hoy» (el botón Hoy del panel). Por defecto, la base. */
  hoy?: string;
  /**
   * Solo la pantalla Hoy, para la portada del panel. Si la persona aún no hizo la
   * bienvenida de ECOS Life, muestra una invitación en vez de la bienvenida completa.
   */
  soloHoy?: boolean;
  modo?: 'supabase' | 'local';
  /** Cerrar sesión: lo maneja el club. */
  onSignOut?: () => Promise<void>;
}

export default function LifeApp({ user, base, hoy, soloHoy = false, modo = 'supabase', onSignOut }: LifeAppProps) {
  // Se fijan antes de pintar a los hijos: las pantallas y el store los leen al crearse.
  setLifeBase(base, hoy);
  setLifeModo(modo);

  const session = useMemo<SessionActions>(
    () => ({
      signOut: async () => {
        await onSignOut?.();
      },
      // Borrar la cuenta va en «Mi cuenta» del club (cancela antes la suscripción de Stripe).
      deleteAccount: async () => {
        throw new Error('Borra tu cuenta desde Mi cuenta.');
      },
    }),
    [onSignOut],
  );

  return (
    <ThemeProvider>
      <SessionContext.Provider value={session}>
        <TraerDeLaAppVieja activo={modo === 'supabase'} userId={user.id}>
          <AppDataProvider key={`${modo}:${user.id}`} user={user}>
            <Shell soloHoy={soloHoy} />
          </AppDataProvider>
        </TraerDeLaAppVieja>
      </SessionContext.Provider>
    </ThemeProvider>
  );
}

function Splash() {
  const { aplicado } = useTheme();
  return (
    <div className="app-splash" role="status" aria-label="Cargando">
      <div className="app-splash-logo">
        <LogoIcon size={88} variant={aplicado} />
      </div>
      <p className="app-splash-eslogan">{ESLOGAN}</p>
    </div>
  );
}

function Shell({ soloHoy }: { soloHoy: boolean }) {
  const { profile, loading, error, refresh } = useAppData();
  const { setPref } = useTheme();
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    // Antes de elegir tema va oscuro, como el panel del club que lo rodea.
    setPref(profile?.onboardingCompleto ? profile.tema : 'oscuro');
  }, [profile?.onboardingCompleto, profile?.tema, setPref]);

  const retry = useCallback(async () => {
    setRetrying(true);
    await refresh();
    setRetrying(false);
  }, [refresh]);

  if (loading) return <Splash />;
  if (error) {
    return (
      <div className="app-center">
        <div className="app-error" role="alert">
          <h1>No pudimos cargar tus datos</h1>
          <p className="ui-muted">Revisa tu conexión a internet y vuelve a intentarlo.</p>
          <p className="app-error-detail">{error}</p>
          <Button onClick={retry} disabled={retrying}>
            {retrying ? 'Cargando…' : 'Reintentar'}
          </Button>
        </div>
      </div>
    );
  }
  if (!profile?.onboardingCompleto) return soloHoy ? <Invitacion /> : <Onboarding />;

  if (soloHoy) {
    return (
      <>
        <Hoy />
        <AchievementToast />
        <LevelUpWatcher />
      </>
    );
  }

  return (
    <>
      <Routes>
        {/* «Hoy» vive en la portada del panel (botón Hoy): aquí solo las demás pantallas. */}
        <Route index element={<Navigate to={ruta('/')} replace />} />
        <Route path="areas" element={<Areas />} />
        <Route path="areas/:areaId" element={<AreaDetalle />} />
        <Route path="metas" element={<Metas />} />
        <Route path="diario" element={<Diario />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="*" element={<Navigate to={ruta('/')} replace />} />
      </Routes>
      <AchievementToast />
      <LevelUpWatcher />
    </>
  );
}

/**
 * Quien usaba la app vieja de ECOS Life: la primera vez que entra con el mismo correo,
 * life_reclamar() pasa sus datos a su cuenta (migración 20261217_life_migracion.sql).
 * Se pregunta una vez por sesión; si falla, se sigue normal.
 */
const reclamado = new Set<string>();
function TraerDeLaAppVieja({ activo, userId, children }: { activo: boolean; userId: string; children: ReactNode }) {
  const [listo, setListo] = useState(!activo || reclamado.has(userId));
  useEffect(() => {
    if (listo) return;
    let vivo = true;
    getSupabase()
      .rpc('life_reclamar')
      .then(
        () => undefined,
        () => undefined,
      )
      .then(() => {
        reclamado.add(userId);
        if (vivo) setListo(true);
      });
    return () => {
      vivo = false;
    };
  }, [listo, userId]);
  return listo ? <>{children}</> : <Splash />;
}

/** En la portada, a quien aún no empieza ECOS Life: una tarjeta corta, no la bienvenida entera. */
function Invitacion() {
  return (
    <div className="life-invita">
      <div className="ui-card">
        <span className="ui-card-title">ECOS Life</span>
        <h2>Tus hábitos, tu racha y tus metas, aquí mismo</h2>
        <p className="ui-muted">
          Elige las áreas de tu vida que quieres trabajar y los hábitos de cada día. Te toma un par de minutos.
        </p>
        <Link to={ruta('/areas')} className="ui-btn ui-btn-primary ui-btn-block">
          Empezar mi ECOS Life
        </Link>
      </div>
    </div>
  );
}

/** Guarda los logros cumplidos y avisa cuando se desbloquea uno nuevo. */
function AchievementToast() {
  const { nuevos, descartar } = useAchievementSync();
  useEffect(() => {
    if (nuevos.length === 0) return;
    const t = window.setTimeout(descartar, 5000);
    return () => window.clearTimeout(t);
  }, [nuevos, descartar]);
  if (nuevos.length === 0) return null;
  const primero = nuevos[0];
  return (
    <div className="app-toast" role="status">
      <span className="app-toast-icon" aria-hidden="true">{primero.icono}</span>
      <span className="app-toast-text">
        <strong>Logro desbloqueado</strong>
        <span>
          {primero.nombre}
          {nuevos.length > 1 ? ` y ${nuevos.length - 1} más` : ''}
        </span>
      </span>
      <button type="button" className="app-toast-close" aria-label="Cerrar aviso" onClick={descartar}>
        ×
      </button>
    </div>
  );
}
