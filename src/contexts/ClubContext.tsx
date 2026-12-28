import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase";
import { SITE } from "@/lib/config";
import { useAuth } from "@/contexts/AuthContext";
import { tieneAcceso, EMPTY_PROGRESS, type EcosMember, type MemberProfile, type Plan, type Progress } from "@/lib/ecos";
import { CLUB } from "@/lib/routes";
import type { Campana } from "@/lib/campana";

/**
 * Estado del miembro de ECOS. Se apoya en AuthContext para la sesión (es el
 * mismo Supabase Auth) y añade lo propio del club: la ficha en `ecos_members`,
 * su progreso (XP, racha, insignias), el alta con Stripe y el portal.
 *
 * Quién puede entrar lo decide `member.status`, que solo escribe el webhook de
 * Stripe. El XP solo lo escriben funciones del servidor: el navegador pide
 * («asistí», «visto», «presenté mi reto») y el servidor decide y suma.
 */

export type SignUpProfile = MemberProfile & {
  email: string;
  password: string;
  /** Se registró por el enlace de profesor. Queda en la cuenta para que el
   *  admin lo vea al nombrarlo; no da ningún acceso por sí solo. */
  profesor?: boolean;
  /** Código de quien lo trajo. El servidor lo usa al abrir su mes gratis. */
  ref?: string | null;
  /** Si llegó por una campaña pagada (ver lib/campana). La base marca la ficha. */
  campana?: Campana | null;
  /** Qué versión de los términos de ECOS aceptó, y cuándo. */
  terminos_ecos?: string;
  terminos_aceptados_at?: string;
};

export type ClubContextValue = {
  member: EcosMember | null;
  progress: Progress;
  loading: boolean;
  /** No se pudo leer la ficha (mala señal) y no hay una anterior que mostrar. */
  sinConexion?: boolean;
  isActive: boolean;
  /** Afiliado aprobado en la Torre (no paga el club): ve Negocio con su código y sus números. */
  afiliado?: boolean;
  /** Afiliado que cobra el 10% de todas las compras de su gente, no solo la primera. */
  afiliadoTodas?: boolean;
  refresh: () => Promise<void>;
  signUp: (p: SignUpProfile) => Promise<{ error: string | null; needsConfirm: boolean }>;
  startCheckout: (ref?: string, plan?: Plan) => Promise<{ error: string | null; clientSecret: string | null }>;
  openPortal: () => Promise<{ error: string | null }>;
  updateProfile: (patch: Partial<MemberProfile>) => Promise<{ error: string | null }>;
  markAttendance: (sessionId: string) => Promise<{ error: string | null; points?: number }>;
  markViewed: (libraryId: string) => Promise<{ error: string | null; points?: number }>;
  markReto: (retoId: string) => Promise<{ error: string | null; points?: number }>;
};

export const ClubContext = createContext<ClubContextValue | null>(null);

async function callFunction<T>(name: string, body: unknown): Promise<{ data: T | null; error: string | null }> {
  const sb = getSupabase();
  const { data: sess } = await sb.auth.getSession();
  const jwt = sess.session?.access_token;
  if (!jwt) return { data: null, error: "Inicia sesión para continuar." };
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string },
      body: JSON.stringify(body ?? {}),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) return { data: null, error: json.error || "No se pudo completar la operación." };
    return { data: json as T, error: null };
  } catch {
    // Aquí caen dos cosas que el navegador no distingue: que de verdad no haya
    // red, y que la función no responda (sin desplegar, o caída) — en ese caso
    // la respuesta llega sin cabeceras CORS y el fetch falla igual. El mensaje
    // sirve para ambas y le dice a la persona qué hacer.
    return {
      data: null,
      error: `No pudimos conectar con el sistema de pagos. Revisa tu conexión, o escríbenos por WhatsApp al ${SITE.phone.display} y te ayudamos a entrar.`,
    };
  }
}

type RpcResult = { ok?: boolean; already?: boolean; points?: number };

export function ClubProvider({ children }: { children: ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const [member, setMember] = useState<EcosMember | null>(null);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [loading, setLoading] = useState(true);
  const [afiliado, setAfiliado] = useState<{ ok: boolean; todas: boolean }>({ ok: false, todas: false });

  const [sinConexion, setSinConexion] = useState(false);
  // Supabase vuelve a avisar «sesión iniciada» cada vez que la pestaña se ve de
  // nuevo. Todo depende del id de la persona, no del objeto de la sesión: si
  // no, el panel se cerraba y se volvía a abrir y se perdía lo que escribía.
  const userId = session?.user?.id ?? null;
  const actual = useRef<string | null>(null);
  // De quién es la ficha que se está mostrando.
  const cargadoDe = useRef<string | null>(null);

  const loadProgress = useCallback(async () => {
    const { data } = await getSupabase().rpc("ecos_my_progress");
    if (data && typeof data === "object") setProgress({ ...EMPTY_PROGRESS, ...(data as Partial<Progress>) });
  }, []);

  const refresh = useCallback(async () => {
    actual.current = userId;
    if (!userId) {
      cargadoDe.current = null;
      setSinConexion(false);
      setMember(null);
      setProgress(EMPTY_PROGRESS);
      setAfiliado({ ok: false, todas: false });
      setLoading(false);
      return;
    }
    const sb = getSupabase();
    const [{ data, error }, { data: ref, error: refError }] = await Promise.all([
      sb.from("ecos_members").select("*").eq("id", userId).maybeSingle()
        .then((r) => r, (e: unknown) => ({ data: null, error: e })),
      // Su propia fila de afiliado (la policy deja leer solo la suya).
      sb.from("hgg_referrers").select("approved, todas").eq("id", userId).maybeSingle()
        .then((r) => r, (e: unknown) => ({ data: null, error: e })),
    ]);
    // Mientras llegaba la respuesta cambió la cuenta: esta ya no sirve.
    if (actual.current !== userId) return;
    if (error) {
      // Mala señal no es «sin membresía»: se conserva la última ficha.
      console.warn("[ecos] no se pudo leer la ficha", error);
      setSinConexion(cargadoDe.current !== userId);
      setLoading(false);
      return;
    }
    cargadoDe.current = userId;
    setSinConexion(false);
    const r = ref as { approved?: boolean; todas?: boolean } | null;
    if (!refError) setAfiliado({ ok: !!r?.approved, todas: !!r?.approved && !!r?.todas });
    const m = (data as EcosMember | null) ?? null;
    setMember(m);
    // Profesores y cortesías también tienen avance: antes solo se cargaba a quien pagaba.
    if (tieneAcceso(m)) await loadProgress().then(() => undefined, () => undefined);
    else setProgress(EMPTY_PROGRESS);
    setLoading(false);
  }, [userId, loadProgress]);

  useEffect(() => {
    if (authLoading) return;
    // «Abriendo el club…» solo la primera vez de cada cuenta.
    if (cargadoDe.current !== userId) {
      setMember(null);
      setLoading(true);
    }
    void refresh();
  }, [authLoading, userId, refresh]);

  const signUp = useCallback(async (p: SignUpProfile) => {
    let sb: ReturnType<typeof getSupabase>;
    try {
      sb = getSupabase();
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Registro no disponible.", needsConfirm: false };
    }
    const { email, password, ...profile } = p;
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      // Solo el perfil: el rol lo fija el servidor y nunca sale de aquí.
      options: { data: profile, emailRedirectTo: `${window.location.origin}${CLUB.entrar}` },
    });
    if (error) return { error: error.message, needsConfirm: false };
    return { error: null, needsConfirm: !data.session };
  }, []);

  // Devuelve el secreto de la sesión para montar el pago DENTRO del sitio.
  // Antes mandaba a la página de Stripe; ahora nadie sale de aquí.
  const startCheckout = useCallback(async (ref?: string, plan: Plan = "mensual") => {
    const { data, error } = await callFunction<{ clientSecret: string }>("ecos-checkout", { ref: ref || undefined, plan });
    if (error || !data?.clientSecret) return { error: error || "No se pudo abrir el pago.", clientSecret: null };
    return { error: null, clientSecret: data.clientSecret };
  }, []);

  const openPortal = useCallback(async () => {
    const { data, error } = await callFunction<{ url: string }>("ecos-portal", {});
    if (error || !data?.url) return { error: error || "No se pudo abrir el portal." };
    window.location.assign(data.url);
    return { error: null };
  }, []);

  const updateProfile = useCallback(async (patch: Partial<MemberProfile>) => {
    if (!member) return { error: "Sin membresía." };
    const { error } = await getSupabase().from("ecos_members").update(patch).eq("id", member.id);
    if (error) return { error: error.message };
    setMember({ ...member, ...patch });
    return { error: null };
  }, [member]);

  const rpc = useCallback(async (fn: string, args: Record<string, string>) => {
    const { data, error } = await getSupabase().rpc(fn, args);
    if (error) return { error: error.message };
    const r = (data ?? {}) as RpcResult;
    await loadProgress();
    return { error: null, points: r.already ? 0 : r.points };
  }, [loadProgress]);

  const markAttendance = useCallback((sessionId: string) => rpc("ecos_mark_attendance", { p_session: sessionId }), [rpc]);
  const markViewed = useCallback((libraryId: string) => rpc("ecos_mark_viewed", { p_library: libraryId }), [rpc]);
  const markReto = useCallback((retoId: string) => rpc("ecos_mark_reto", { p_reto: retoId }), [rpc]);

  return (
    <ClubContext.Provider
      value={{
        member, progress, loading: authLoading || loading, sinConexion, isActive: tieneAcceso(member),
        afiliado: afiliado.ok, afiliadoTodas: afiliado.todas,
        refresh, signUp, startCheckout, openPortal, updateProfile, markAttendance, markViewed, markReto,
      }}
    >
      {children}
    </ClubContext.Provider>
  );
}

export function useClub() {
  const ctx = useContext(ClubContext);
  if (!ctx) throw new Error("useClub debe usarse dentro de un ClubProvider");
  return ctx;
}
