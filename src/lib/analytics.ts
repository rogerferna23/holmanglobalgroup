// Analítica vía Google Tag Manager con Consent Mode v2.
//
// El código SOLO carga GTM; GA4 y Meta Pixel se configuran como tags DENTRO de
// GTM (en su interfaz). No hay scripts inline → compatible con la CSP estricta
// del .htaccess. Nada de tracking se activa hasta que el usuario da su
// consentimiento (opt-in RGPD); GTM se carga con todo en "denied" por defecto.

import { ADMIN } from "@/lib/routes";

const GTM_ID = (import.meta.env.VITE_GTM_ID as string | undefined)?.trim();
/** La propiedad de Google Analytics que carga GTM (es pública: va en la página). */
const GA4_ID = "G-15FCJEDP0E";
/** Los eventos que GTM ya reenvía con su propia etiqueta. Los demás van directo a GA4. */
const EN_GTM = new Set(["whatsapp_click", "begin_checkout", "purchase"]);
const CONSENT_KEY = "hgg-consent-v2";

export type Consent = { analytics: boolean; marketing: boolean };

declare global {
  interface Window {
    dataLayer: unknown[];
  }
}

function dataLayer(): unknown[] {
  window.dataLayer = window.dataLayer || [];
  return window.dataLayer;
}

// gtag estándar de Google: empuja el objeto `arguments` al dataLayer (es lo que
// espera el Consent Mode; NO es equivalente a empujar un array normal).
const gtag: (...args: unknown[]) => void = function () {
  dataLayer().push(arguments);
};

let gtmLoaded = false;

/**
 * Páginas que se abren con un código personal en la dirección (cancelar una
 * cita, entrar sin contraseña…). Google recibe la dirección completa, así que
 * ahí no se carga la medición; empieza en la siguiente página.
 */
function conCodigo(): boolean {
  const { pathname, search } = window.location;
  return pathname.startsWith(ADMIN.home) || /^\/agendar\/(cancelar|cambiar)|^\/ecos\/clave/.test(pathname) || /[?&](acceso|token|token_hash|code|t|k)=/.test(search);
}

function loadGtm() {
  if (gtmLoaded || !GTM_ID || typeof document === "undefined" || conCodigo()) return;
  gtmLoaded = true;
  dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(s);
}

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Consent>;
    return { analytics: !!v.analytics, marketing: !!v.marketing };
  } catch {
    return null;
  }
}

function saveConsent(c: Consent) {
  try {
    localStorage.setItem(
      CONSENT_KEY,
      JSON.stringify({ ...c, at: new Date().toISOString() })
    );
  } catch {
    /* localStorage no disponible */
  }
}

function applyConsent(c: Consent) {
  gtag("consent", "update", {
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: c.marketing ? "granted" : "denied",
    ad_user_data: c.marketing ? "granted" : "denied",
    ad_personalization: c.marketing ? "granted" : "denied",
  });
  // Evento para que los triggers de GTM (p. ej. Meta Pixel) puedan engancharse.
  dataLayer().push({
    event: "consent_update",
    analytics_consent: c.analytics ? "granted" : "denied",
    marketing_consent: c.marketing ? "granted" : "denied",
  });
}

/**
 * Llamar UNA vez al arrancar la app (antes de render). Fija los valores por
 * defecto de Consent Mode en `denied` y, si el visitante ya consintió en una
 * visita previa, carga GTM y aplica su elección.
 */
export function initConsent() {
  if (typeof window === "undefined") return;
  gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    wait_for_update: 500,
  });
  gtag("set", "ads_data_redaction", true);

  const stored = readConsent();
  if (stored && (stored.analytics || stored.marketing)) {
    loadGtm();
    applyConsent(stored);
  }
}

/** ¿Ya hay una decisión guardada? (para decidir si mostrar el banner) */
export function hasConsentDecision(): boolean {
  return readConsent() !== null;
}

/** El usuario acepta. Carga GTM si hace falta y concede el consentimiento. */
export function grantConsent(
  consent: Consent = { analytics: true, marketing: true }
) {
  saveConsent(consent);
  loadGtm();
  applyConsent(consent);
}

/** El usuario rechaza. Guarda la decisión y mantiene todo en denied. */
export function denyConsent() {
  const consent: Consent = { analytics: false, marketing: false };
  saveConsent(consent);
  applyConsent(consent);
}

/**
 * Se llama en cada cambio de ruta. La visita la cuenta sola la etiqueta de
 * Google (al cargar y en cada cambio de dirección); hasta dic 2026 además se
 * empujaba un `page_view` propio y cada visita se contaba dos veces. Aquí solo
 * se carga la medición si quedó pendiente por haber entrado a una página privada.
 * Al cambiar de página la etiqueta «page_view» de GTM todavía repite la visita:
 * eso se quita en GTM (pausar esa etiqueta), no aquí.
 */
export function medirRuta() {
  const c = readConsent();
  if (gtmLoaded || !c || !(c.analytics || c.marketing)) return;
  loadGtm();
  if (gtmLoaded) applyConsent(c);
}

/**
 * Evento genérico (conversiones, clics…). No-op sin consentimiento.
 *
 * Desde dic 2026 lo que GTM no reenvía (cita agendada, registro a la
 * masterclass, cuenta nueva, clics de enlaces y tarjeta…) va directo a GA4 con
 * `gtag("event")`. Antes se quedaba en el dataLayer y no llegaba a ninguna
 * parte. Si algún día se crea su etiqueta en GTM, se suma a EN_GTM para no
 * contarlo doble. Nunca mandar nombres, correos ni teléfonos.
 */
export function trackEvent(event: string, params: Record<string, unknown> = {}) {
  if (!gtmLoaded) return;
  if (EN_GTM.has(event)) dataLayer().push({ event, ...params });
  else gtag("event", event, { ...params, send_to: GA4_ID });
}
